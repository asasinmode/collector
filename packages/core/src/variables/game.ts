import { CONSTS, STAT_ICON } from '@lolcalc/data';
import type { IChampion, IChampionAbilityVariant, IItem, IItemStat, IRune } from '@lolcalc/data/types';
import type { IChampionAbilityKey, IChampionStatName, IDamageSourceKind, INonPassiveAbilityKey, IStatsCalculationResult, IVariableModifyMeta, VariableType } from '@lolcalc/shared';
import { CHAMPION_LEVEL } from '@lolcalc/shared';
import { roundNumber } from '@lolcalc/shared/utils.ts';
import { cooldownReductionPercentageFromHaste } from '../calculate/util.ts';
import type { DamageSource } from '../DamageSource.ts';
import type { ICalculatesFromPart, ISpecificVariables, IVariableCalculateResult, IVariableValueResult } from '../specifics/index';

export interface IReplacedGameVariable {
	baseValue: NonNullable<IVariableValueResult['value']>;
	value: NonNullable<IVariableValueResult['value']>;
	meta?: IVariableMeta;
	modifyMeta: IVariableModifyMeta;
	/** `%` will be suffixed to the formatted value in replaced description */
	isPercentage?: boolean;
	isUninteresting?: boolean;
	/** the text appended after the replaced variable, usually something like ` = (55% [ad icon])` */
	metaSuffix?: string;
	actualName?: string;
}

export interface IReplaceGameVariablesRV {
	replaced: string;
	variables: Map<string, IReplacedGameVariable>;
	/** all found variables' listed values, expected on champion variables like values for Q level 0-6 */
	variablesAllValues: Map<string, (string | number)[]>;
	unknownVariables: [rawName: string, actualName?: string][];
	/** whether any of the detected variables has additional info expected to be shown in the extended version (when holding shift) */
	anyExtendedVariables: boolean;
}

type IVariableMetaExtendedEquals =
	| string
	| {
			prefix: string;
			meleeValue: string | number;
			rangedValue: string | number;
			valueSuffix?: string;
			suffix: string;
	  };

type IVariableMetaStatIcon = Exclude<keyof typeof STAT_ICON, 'slowResist' | 'GP10'>;

export interface IVariableMeta<T = any> {
	/** variable name shown in description when `replaceGameVariables`' `options.replaceWithName` is true instead of the actual variable name */
	displayedName?: string;
	/**
	 * when present, formatted variable will have `(%i:STAT_ICON[statIconKey]%)` appended to it. If the value is an array of icons, no `(...icons)` will be appended when replace's `isExtended: true`. The icons are to be manually added in `extendedEquals` in that case
	 * it's automatically generated in `replaceGameVariables` from variable's `calculatesFrom` but this can be used to override them
	 *
	 * `replaceGameVariables` doesnt handle the elaborate stat icons that are full blown paths like `slowResist` so for now these are manually excluded
	 */
	scalesWithStatIcon?: IVariableMetaStatIcon | IVariableMetaStatIcon[];
	/**
	 * when present, formatted variable will have `= (${extendedEquals})` appended to in the extended version (holding shift)
	 * it's automatically generated in `replaceGameVariables` from variable's `calculatesFrom` but this can be used to override them
	 *
	 * if `extendedEquals` is an object, it's assumed to have different info values for melee/ranged and will be formatted accordingly in `replaceGameVariables`
	 * if it's a function, it will be passed the same arguments the variable value function receives
	 *	- item: `IItemVariableParams`
	 *	- rune: `IRuneVariableParams`
	 *	- champion: `IChampionAbilityVariableParams`
	 */
	extendedEquals?: IVariableMetaExtendedEquals | ((params: T) => IVariableMetaExtendedEquals);
	/** will override variable's calculatesFrom */
	calculatesFrom?: ICalculatesFromPart[] | ((params: T) => ICalculatesFromPart[]);
	/** displayed value multiplied by */
	multiplier?: number;
	/** same as `IVariableValueResult.roundReplaced`. `true` is treated the same as `0` */
	roundReplaced?: number | boolean;
	/** used for setting `IVariableValueResult.isPercentage` */
	isPercentage?: boolean;
	/** `%` will be suffixed to the formatted value in results, separate from `isPercentage` for variables like custom Liandry's Torment `BonusDamage` */
	resultsIsPercentage?: boolean;
	/** same as `multiplier` but only for results for the same reason `resultsIsPercentage` is separate */
	resultsMultiplier?: number;
	/** if present, a tooltip will be added to results with the value shown inside it */
	additionalInfo?: string;
	type?: VariableType;
	/**
	 * optional variable modify metadata overrides (e.g. `isNativeCrit: true` or `ticks: 2`)
	 * if it's a function, it will be passed the same arguments the variable value function receives (see `extendedEquals`)
	 */
	modifyMeta?: IVariableModifyMeta | ((params: T) => IVariableModifyMeta);
	/** whether the variable is a custom one, not found in description but computed by lolcalc and wanted in results */
	isCustom?: boolean;
	affectedByTenacity?: boolean;
}

/**
 * `dynamicVariables` can be either
 * - `ISpecificDynamicVariables.known` when variables are resolved in `updateData` script or a description is created without a `DamageSource` and it needs known/unknown variables to be valid. See `replaceGameVariables`' `options.overrideDynamicVariables`
 *     In `updateData` script these are used only for supressing warning for unknown variables that are actually calculated by `dynamicVariables`
 * - the return value of `ISpecificDynamicVariables.calculate`'s return value when actually calculating and using the values
 */
export interface IDynamicVariables extends Pick<ISpecificVariables, 'meta' | 'uninteresting'> {
	values?: Record<string, IVariableCalculateResult>;
}

interface IBaseVariableParams {
	dynamicVariables?: IDynamicVariables;
	/**
	 * any other variables that were accessed while trying to resolve the current one.
	 * for example Endless Hunger's `HasteFromAD` resolves to (originally hashed) either `HasteFromADMelee` or `HasteFromADRanged`, so these 2 will be listed under `accessedVariables.get('HasteFromAD')`
	 * used in `updateData` for trying to resolve hashed versions of unknown variables
	 */
	accessedVariables?: Map<string, Set<string>>;
	damageSource?: DamageSource;
	/** usually `damageSource.stats.value.isRanged` but here for easier overriding when getting values for `isRanged: undefined` since then the variable value function is called with `true` and `false` replacing it */
	isRanged?: boolean;
	/** @internal opt-in fast path skipping `calculatesFrom` construction in `VARIABLE_CALCULATION_FNS` */
	skipCalculatesFrom?: boolean;
}

interface IItemVariableParams extends IBaseVariableParams {
	item: IItem;
}

/** for usage throughout replace functions without creating new objects */
const EMPTY_DYNAMIC_VARIABLES: IDynamicVariables = {};
/** for usage throughout replace functions without creating new objects */
const EMPTY_ALL_ABILITIES_VARIANTS: [IChampionAbilityVariant, IChampionAbilityKey, variantIndex: number][] = [];
/** for usage throughout replace functions without creating new objects */
const EMPTY_MODIFY_VARIABLE_FUNCTIONS: IModifyVariableFunctions = {};
/** for usage throughout replace functions without creating new objects */
const EMPTY_REPLACE_OPTIONS: Partial<IReplaceGameVariablesOptions> = {};

const lowercaseKeyMapCache = new WeakMap<Record<string, any>, Map<string, string>>();

function getLowercaseKeyMap(obj: Record<string, any>): Map<string, string> {
	let map = lowercaseKeyMapCache.get(obj);
	if (!map) {
		map = new Map();
		for (const key in obj) {
			const lower = key.toLowerCase();
			if (!map.has(lower)) {
				map.set(lower, key);
			}
		}
		lowercaseKeyMapCache.set(obj, map);
	}
	return map;
}

type IAbilityLevelVars = NonNullable<IChampionAbilityVariant['abilityLevelVars']>;
function getVariableMeta(meta: IDynamicVariables['meta'], key: string): IVariableMeta | undefined {
	if (!meta) {
		return undefined;
	}
	const exact = meta[key];
	if (exact !== undefined) {
		return exact;
	}
	const matchedKey = getLowercaseKeyMap(meta).get(key.toLowerCase());
	return matchedKey !== undefined ? meta[matchedKey] : undefined;
}

const lowercaseUninterestingSetCache = new WeakMap<string[], Set<string>>();

function getLowercaseUninterestingSet(uninteresting: string[]): Set<string> {
	let set = lowercaseUninterestingSetCache.get(uninteresting);
	if (!set) {
		set = new Set();
		for (let i = 0; i < uninteresting.length; i++) {
			set.add(uninteresting[i]!.toLowerCase());
		}
		lowercaseUninterestingSetCache.set(uninteresting, set);
	}
	return set;
}

function isVariableUninteresting(uninteresting: string[] | undefined, key: string): boolean | undefined {
	return uninteresting && (uninteresting.includes(key) || getLowercaseUninterestingSet(uninteresting).has(key.toLowerCase()));
}

const abilityLevelVarsMapCache = new WeakMap<IAbilityLevelVars, Map<string, IAbilityLevelVars[number]>>();

function getAbilityLevelVarsMap(abilityLevelVars: IAbilityLevelVars): Map<string, IAbilityLevelVars[number]> {
	let map = abilityLevelVarsMapCache.get(abilityLevelVars);
	if (!map) {
		map = new Map();
		for (let i = 0; i < abilityLevelVars.length; i++) {
			const levelVar = abilityLevelVars[i]!;
			if (!map.has(levelVar.name)) {
				map.set(levelVar.name, levelVar);
			}
		}
		abilityLevelVarsMapCache.set(abilityLevelVars, map);
	}
	return map;
}

function getAccessedVariablesSet(map: Map<string, Set<string>> | undefined, key: string): Set<string> | undefined {
	if (!map) {
		return undefined;
	}
	let set = map.get(key);
	if (!set) {
		set = new Set();
		map.set(key, set);
	}
	return set;
}

export function itemVariableValue(
	variable: string,
	params: IItemVariableParams,
	overrideDynamicVariables?: IDynamicVariables,
	/** if subvariables are being resolved, like for melee/ranged values, track what they are being resolved from */
	accessedFrom?: string,
): IVariableValueResult {
	const { item, isRanged, dynamicVariables = overrideDynamicVariables ?? EMPTY_DYNAMIC_VARIABLES } = params;

	const rv: IVariableValueResult = {
		isUninteresting: isVariableUninteresting(dynamicVariables.uninteresting, variable),
	};

	if (accessedFrom && params.accessedVariables) {
		getAccessedVariablesSet(params.accessedVariables, accessedFrom)!.add(variable);
	}

	const meta = getVariableMeta(dynamicVariables.meta, variable);
	if (meta) {
		rv.meta = meta;
		rv.isDynamic = true;
	}

	if (dynamicVariables.values?.[variable] !== undefined) {
		const dynamicValue = dynamicVariables.values[variable];
		rv.roundReplaced = true;
		resolveDynamicValue(item.name, variable, dynamicValue, rv, isRanged);
	} else if (item.stats?.[variable as IItemStat] !== undefined) {
		rv.value = item.stats[variable as IItemStat];
	} else if (item.dataValues?.[variable] !== undefined) {
		rv.value = item.dataValues[variable];
	} else if (item.stringCalculations?.[variable]) {
		rv.isMeleeRanged = isRanged === true ? 1 : isRanged === false ? 0 : true;
		if (!item.stringCalculations[variable].MeleeResult || !item.stringCalculations[variable].RangedResult) {
			console.error('[itemVariableValue] item has stringCalculations but no expected MeleeResult/RangedResult keys under', item.name, variable, item.stringCalculations);
		} else if (isRanged === undefined) {
			const melee = itemVariableValue(
				item.stringCalculations[variable].MeleeResult.slice(1, -1),
				{
					...params,
					isRanged: false,
				},
				overrideDynamicVariables,
				variable,
			);
			const ranged = itemVariableValue(
				item.stringCalculations[variable].RangedResult.slice(1, -1),
				{
					...params,
					isRanged: true,
				},
				overrideDynamicVariables,
				variable,
			);

			rv.value = [melee.value as number | undefined, ranged.value as number | undefined];
			rv.roundReplaced ??= melee?.roundReplaced || ranged?.roundReplaced;
			rv.meta ??= Object.assign(melee.meta ?? {}, ranged.meta);
			if (!params.skipCalculatesFrom && (melee.calculatesFrom?.length || ranged.calculatesFrom?.length)) {
				if (melee.calculatesFrom?.length === ranged.calculatesFrom?.length) {
					addCalculatesFrom((rv.calculatesFrom ??= []), melee.calculatesFrom!, ranged.calculatesFrom!);
				} else {
					console.warn('[itemVariableValue] detected melee/ranged variable but got different calculatesFrom lengths', item.name, variable, melee, ranged);
				}
			}
		} else {
			const key: keyof NonNullable<IItem['stringCalculations']>[string] = isRanged ? 'RangedResult' : 'MeleeResult';
			const meleeRangedV = itemVariableValue(item.stringCalculations[variable][key].slice(1, -1), params, overrideDynamicVariables, variable);
			for (const key in meleeRangedV) {
				if (key === 'calculatesFrom') {
					if (!params.skipCalculatesFrom && meleeRangedV.calculatesFrom?.length) {
						addCalculatesFrom((rv.calculatesFrom ??= []), meleeRangedV.calculatesFrom);
					}
				} else if (key !== 'meta') {
					(rv as any)[key] = meleeRangedV[key as keyof typeof meleeRangedV];
				}
			}
		}
	} else if (variable.startsWith('Effect')) {
		rv.value = item.effectAmount?.[Number.parseInt(variable.slice(6)) - 1];
	} else if (item.itemCalculations?.[variable]) {
		const target = item.itemCalculations[variable];
		const value = variableResolveFn(target)?.(target, item, {
			variableValueFn: itemVariableValue,
			variableValueParams: params,
			accessedVariables: getAccessedVariablesSet(params.accessedVariables, accessedFrom ?? variable),
			skipCalculatesFrom: params.skipCalculatesFrom,
		});

		if (value) {
			for (const key in value) {
				if (key === 'calculatesFrom') {
					if (!params.skipCalculatesFrom && value.calculatesFrom?.length) {
						addCalculatesFrom((rv.calculatesFrom ??= []), value.calculatesFrom);
					}
				} else if (key !== 'meta') {
					(rv as any)[key] = value[key as keyof typeof value];
				}
			}

			if (target.mPrecision > 0) {
				rv.roundReplaced = target.mPrecision;
			} else if (target.mPrecision === -1) {
				if (rv.roundReplaced === true) {
					rv.roundReplaced = 2;
				} else {
					rv.roundReplaced ??= 2;
				}
			}

			if (Array.isArray(rv.value)) {
				if (isRanged === undefined) {
					rv.isMeleeRanged = true;
				} else if (isRanged) {
					rv.isMeleeRanged = 1;
					rv.value = rv.value[1];
				} else {
					rv.isMeleeRanged = 0;
					rv.value = rv.value[0];
				}
			}
		}
	}

	return rv;
}

interface IRuneVariableParams extends IBaseVariableParams {
	rune: IRune;
	dynamicVariables?: IDynamicVariables;
}

export function runeVariableValue(variable: string, params: IRuneVariableParams, overrideDynamicVariables?: IDynamicVariables): IVariableValueResult {
	const { rune, dynamicVariables = overrideDynamicVariables ?? EMPTY_DYNAMIC_VARIABLES } = params;
	const rv: IVariableValueResult = {};

	const [variableName, ...dotPath] = variable.split('.');

	if (dotPath.length) {
		rv.actualVariableName = variableName;
	}

	/* atm only shard stats' dynamic variables are properly resolved and this suffices, when doing major runes probably needs to be sophisticated, when it changes also make sure to resolve meta the same way it is in items/champions (not dependant on value existing) */
	const dynamicValue = dynamicVariables.values?.[variable];
	if (dynamicValue !== undefined) {
		rv.roundReplaced = true;
		rv.isDynamic = true;
		if (typeof dynamicValue !== 'object') {
			rv.value = dynamicValue;
		} else {
			Object.assign(rv, dynamicValue);
		}
		rv.meta = getVariableMeta(dynamicVariables.meta, variable) ?? {};
		return rv;
	}

	const sources = [(rune as any).calculations, (rune as any).effectAmount, dynamicVariables];
	for (const source of sources) {
		if (!source) {
			continue;
		}

		rv.value = source[variableName!];
		if (rv.value !== undefined) {
			for (const path in dotPath) {
				// TODO figure this out, some paths seem to have .0 or .-1
				const number = Number(path);
				if (Number.isNaN(number) || (number >= 0 && Array.isArray(rv.value))) {
					rv.value = (rv.value as any)[path];
				}
			}
		}
		if (rv.value !== undefined) {
			break;
		}
	}

	return rv;
}

export interface IChampionAbilityVariableParams extends IBaseVariableParams {
	abilityVariant: IChampionAbilityVariant;
	abilityKey: IChampionAbilityKey;
	dynamicVariables?: IDynamicVariables;
	/**
	 * if `damageSource` is passed, will use `.abilityLevels.value[abilityKey]`. If not `passive` and `forceAbilityLevel: true`, will be `|| 0`
	 * @note passive that uses other ability's variable passes `0` as ability level
	 */
	abilityLevel?: number;
	/** keeps passed ability level, useful for when getting a variable for passive but from another ability, passive can use `0` but other abilities are `|| 0` without this */
	forceAbilityLevel?: boolean;
	/**
	 * ALL champion's abilities variants, not just the target ability. Descriptions can reference other spells like Caitlyn passive
	 * if `damageSource` is passed, will use `.allAbilityVariants.value`
	 */
	allAbilitiesVariants?: [IChampionAbilityVariant, IChampionAbilityKey, variantIndex: number][];
	/** used for returning the name of the variable when it's taken from another spell, like `Spell.SRX_DragonSoulBuffMountain:TotalShield` should be `TotalShield` */
	sourceVariableName?: string;
	/** for when an ability variant tries to resolve an unknown variable by using other, same ability (like q[0], q[1]) variant to avoid rechecking visited variants/infinitely looping if a variable was unknown in all variants */
	checkedVariablesVariants?: Map<string, IChampionAbilityVariant[]>;
	/** champion to be used for extracting variables. Normally taken from DamageSource but results table doesn't pass it, instead having just champion  */
	champion?: IChampion;
}

export function championAbilityVariableValue(variable: string, params: IChampionAbilityVariableParams, overrideDynamicVariables?: IDynamicVariables): IVariableValueResult {
	const {
		abilityVariant,
		dynamicVariables = overrideDynamicVariables ?? EMPTY_DYNAMIC_VARIABLES,
		abilityKey,
		/* optional damageSource properties chains here because calculate hooks often pass partial damage source with only what's needed for calculation */
		allAbilitiesVariants = params.damageSource?.allAbilityVariants?.value ?? EMPTY_ALL_ABILITIES_VARIANTS,
		damageSource,
		isRanged,
		sourceVariableName,
		champion = params.damageSource?.champion?.value,
	} = params;
	let abilityLevel: number | undefined = params.abilityLevel;
	if (!params.forceAbilityLevel) {
		abilityLevel = params.abilityKey === 'passive' ? 1 : (params.abilityLevel ?? params.damageSource?.abilityLevels?.value[params.abilityKey]) || 1;
	} else if (params.abilityKey === 'passive') {
		abilityLevel ??= 1;
	}
	const rv: IVariableValueResult = {};

	if (!variable) {
		throw new Error(`no variable name provided for ${abilityVariant.objectName}`);
	}

	const colonIndex = variable.indexOf(':');
	if (~colonIndex) {
		const rawVariantObjectName = variable.slice(0, colonIndex);
		const variantVariableName = variable.slice(colonIndex + 1);
		const lastDotIndex = rawVariantObjectName.lastIndexOf('.');
		const variantObjectName = ~lastDotIndex ? rawVariantObjectName.slice(lastDotIndex + 1) : rawVariantObjectName;

		if (variantVariableName.toLowerCase() === 'hotkey') {
			return {
				value: variantObjectName.at(-1),
				isUninteresting: true,
			};
		}

		const lowerVariantObjectName = variantObjectName.toLowerCase();
		let otherAbilityVariant: [IChampionAbilityVariant, IChampionAbilityKey, variantIndex: number] | undefined;
		for (let i = 0; i < allAbilitiesVariants.length; i++) {
			const entry = allAbilitiesVariants[i]!;
			const objectName = entry[0].objectName;
			if (objectName === variantObjectName || objectName.toLowerCase() === lowerVariantObjectName) {
				otherAbilityVariant = entry;
				break;
			}
		}
		if (otherAbilityVariant) {
			return championAbilityVariableValue(variantVariableName, {
				abilityVariant: otherAbilityVariant[0],
				dynamicVariables,
				abilityKey,
				abilityLevel: damageSource?.abilityLevels.value[otherAbilityVariant[1] as INonPassiveAbilityKey] ?? abilityLevel,
				forceAbilityLevel: abilityKey === 'passive' || otherAbilityVariant[1] === 'passive',
				allAbilitiesVariants,
				damageSource,
				sourceVariableName: variable,
				skipCalculatesFrom: params.skipCalculatesFrom,
			});
		} else {
			console.warn(`[championAbilityVariableValue] variant referenced in ${variable} not found`);
		}
	}

	const dotIndex = variable.indexOf('.');
	let variableName: string;
	let dotPath: string[] | undefined;
	if (~dotIndex) {
		dotPath = variable.split('.');
		variableName = dotPath.shift()!;
		rv.actualVariableName = variableName;
	} else {
		variableName = variable;
	}

	/* this makes it so the name from ability level vars, which are the list shown when shift is held of variable values at different ability levels, is used for the variable name. The goal is to make it friendlier in the results. I think keeping them PascalCase is fine tbh and users are capable of parsing what they are looking at but thought it might be a good idea and it's staying for now.
	 * This works well but could be improved, as some variables only partially use an ability with a human-readable name. Like there could be base damage [80, 100, 120, 140, 160] with a name like "Friendly Name" that's used in a variable `ComplicatedVar` which is a calculation of that base damage + a stat scaling. Results display `ComplicatedVar` when theoretically that `Friendly Name` could be used instead. If it's implemented, it should be made sure that multiple variables don't use the same underlying `Friendly Name`-d value, otherwise there could be multiple `Friendly Name`s displayed */
	if (champion && abilityVariant.abilityLevelVars?.length) {
		const abilityLevelVar = getAbilityLevelVarsMap(abilityVariant.abilityLevelVars).get(rv.actualVariableName ?? variableName);
		if (abilityLevelVar?.nameOverride) {
			rv.actualVariableName = champion.stringtable[abilityLevelVar.nameOverride]?.replaceAll(':', '');
		}
	}

	/** should get `JayceToTheSkies:Damage` from `spell.JayceToTheSkies:Damage`. useful for `dynamicVariables` since some spells (like Jayce Q) will end up having multiple `Damage` variables and this lets specific ones be targeted */
	const fallbackDynamicVName = sourceVariableName?.slice(sourceVariableName.indexOf('.') + 1);

	if (dynamicVariables.uninteresting) {
		rv.isUninteresting = isVariableUninteresting(dynamicVariables.uninteresting, variableName) || (fallbackDynamicVName ? isVariableUninteresting(dynamicVariables.uninteresting, fallbackDynamicVName) : false);
	}
	const meta = getVariableMeta(dynamicVariables.meta, variable) ?? (fallbackDynamicVName ? getVariableMeta(dynamicVariables.meta, fallbackDynamicVName) : undefined);
	if (meta) {
		rv.meta = meta;
	}

	let applyCD = false;

	if (variableName === 'AbilityResourceName') {
		rv.value = damageSource?.champion.value?.partype ?? 'Mana';
	} else if (variableName === 'AmmoRechargeTime') {
		rv.value = abilityVariant.ammoRechargeTime?.[abilityLevel ?? 1];
		rv.allValues = abilityVariant.ammoRechargeTime;
		applyCD = true;
	} else if (variableName === 'MaxAmmo') {
		rv.value = abilityVariant.maxAmmo?.[abilityLevel ?? 1];
		rv.allValues = abilityVariant.maxAmmo;
	} else if (variableName === 'Cost' || variableName === 'BaseCost') {
		rv.value = abilityVariant.mana?.[abilityLevel ?? 1];
		rv.allValues = abilityVariant.mana;
	} else if (variableName === 'CastRange') {
		rv.value = abilityVariant.castRange?.[abilityLevel ?? 1];
		rv.allValues = abilityVariant.castRange;
	} else if (variableName === 'Cooldown') {
		rv.value = abilityVariant.cooldownTime?.[abilityLevel ?? 1];
		rv.allValues = abilityVariant.cooldownTime;
		applyCD = true;
	}

	if (applyCD) {
		let variantIndex = 0;
		for (let i = 0; i < allAbilitiesVariants.length; i++) {
			const entry = allAbilitiesVariants[i]!;
			if (entry[0].objectName === abilityVariant.objectName) {
				variantIndex = entry[2];
				break;
			}
		}
		const cdr = abilityKey === 'passive' ? 1 : (damageSource?.abilityVariantsCDR.value[abilityKey][variantIndex] ?? 1);
		if (typeof rv.value === 'number') {
			rv.value *= cdr;
		}
		rv.allValues &&= rv.allValues.map((v) => (typeof v === 'number' ? v * cdr : v));
	}

	if (rv.value) {
		return rv;
	}

	let resolveArrayValueToAbilityLevel = true;
	let lowerVariableName: string | undefined;

	const dynamicValue = dynamicVariables.values?.[variable] ?? (fallbackDynamicVName ? dynamicVariables.values?.[fallbackDynamicVName] : undefined);

	if (dynamicValue !== undefined) {
		rv.roundReplaced = true;
		rv.isDynamic = true;
		resolveDynamicValue(params.abilityVariant.objectName, variable, dynamicValue, rv, isRanged);
		resolveArrayValueToAbilityLevel = Array.isArray(rv.value) && rv.value.length !== 2;
	} else if (variableName.startsWith('Effect') && variableName.endsWith('Amount')) {
		const index = Number(variableName.slice(6, -6));
		if ('effectAmount' in abilityVariant) {
			if (Number.isNaN(index)) {
				console.warn('potential effectAmount variable index NaN', variableName);
			} else {
				rv.value = abilityVariant.effectAmount[index - 1];
			}
		}
	} else if (abilityVariant.effectAmount?.[variableName]) {
		rv.value = abilityVariant.effectAmount[variableName];
		if (dotPath) {
			for (const path in dotPath) {
				rv.value = (rv.value as any)[path];
			}
		}
	} else if (abilityVariant.spellCalculations) {
		let target = abilityVariant.spellCalculations[variableName];
		if (!target) {
			lowerVariableName = variableName.toLowerCase();
			const lowerKey = getLowercaseKeyMap(abilityVariant.spellCalculations).get(lowerVariableName);
			if (lowerKey !== undefined) {
				target = abilityVariant.spellCalculations[lowerKey];
			}
		}

		if (target) {
			const resolveParams = params.abilityLevel === abilityLevel ? params : { ...params, abilityLevel };
			const value = variableResolveFn(target)?.(target, abilityVariant, {
				variableValueFn: championAbilityVariableValue,
				variableValueParams: resolveParams,
				accessedVariables: getAccessedVariablesSet(params.accessedVariables, variable),
				skipCalculatesFrom: resolveParams.skipCalculatesFrom,
			});

			if (value) {
				for (const key in value) {
					if (key === 'calculatesFrom') {
						if (!resolveParams.skipCalculatesFrom && value.calculatesFrom?.length) {
							addCalculatesFrom((rv.calculatesFrom ??= []), value.calculatesFrom);
						}
					} else if (key !== 'meta') {
						(rv as any)[key] = value[key as keyof typeof value];
					}
				}

				if (target.mPrecision > 0) {
					rv.roundReplaced = target.mPrecision;
				} else if (target.mPrecision === -1) {
					if (rv.roundReplaced === true) {
						rv.roundReplaced = 2;
					} else {
						rv.roundReplaced ??= 2;
					}
				} else {
					rv.roundReplaced ??= true;
				}
			}
		}
	}

	if (rv.value === undefined && abilityVariant.dataValues) {
		if (abilityVariant.dataValues[variableName] !== undefined) {
			rv.value = abilityVariant.dataValues[variableName];
		} else {
			lowerVariableName ??= variableName.toLowerCase();
			const lowerKey = getLowercaseKeyMap(abilityVariant.dataValues).get(lowerVariableName);
			if (lowerKey !== undefined) {
				rv.value = abilityVariant.dataValues[lowerKey];
			}
		}
	}

	let multiplier = 1;
	if (typeof rv.value === 'object') {
		const resolveParams = params.abilityLevel === abilityLevel ? params : { ...params, abilityLevel };
		if ('mMultiplier' in rv.value) {
			multiplier = resolveMMultiplier(rv.value.mMultiplier as any, abilityVariant, {
				variableValueFn: championAbilityVariableValue,
				variableValueParams: resolveParams,
				accessedVariables: getAccessedVariablesSet(params.accessedVariables, variable),
				skipCalculatesFrom: resolveParams.skipCalculatesFrom,
			})!;
		}
		if ('mFormulaParts' in rv.value) {
			const formulaValue = VARIABLE_CALCULATION_FNS.mFormulaParts(rv.value as any, abilityVariant, {
				variableValueFn: championAbilityVariableValue,
				variableValueParams: resolveParams,
				accessedVariables: getAccessedVariablesSet(params.accessedVariables, variable),
				skipCalculatesFrom: resolveParams.skipCalculatesFrom,
			});
			Object.assign(rv, formulaValue);
		}
	}

	if (rv.value === undefined) {
		const alreadyCheckedVariants = params.checkedVariablesVariants?.get(variable);
		if (!alreadyCheckedVariants?.includes(abilityVariant)) {
			let otherSameAbilityVariant: [IChampionAbilityVariant, IChampionAbilityKey, variantIndex: number] | undefined;
			for (let i = 0; i < allAbilitiesVariants.length; i++) {
				const entry = allAbilitiesVariants[i]!;
				if (entry[1] === abilityKey) {
					otherSameAbilityVariant = entry;
					break;
				}
			}

			if (otherSameAbilityVariant) {
				params.checkedVariablesVariants ??= new Map();
				if (alreadyCheckedVariants) {
					alreadyCheckedVariants.push(abilityVariant);
				} else {
					params.checkedVariablesVariants.set(variable, [abilityVariant]);
				}

				return championAbilityVariableValue(variable, {
					abilityVariant: otherSameAbilityVariant[0],
					dynamicVariables,
					abilityKey,
					abilityLevel,
					allAbilitiesVariants,
					damageSource,
					checkedVariablesVariants: params.checkedVariablesVariants,
					accessedVariables: params.accessedVariables,
					isRanged: params.isRanged,
					sourceVariableName: params.sourceVariableName,
					skipCalculatesFrom: params.skipCalculatesFrom,
				});
			}
		}
	}

	if (resolveArrayValueToAbilityLevel && Array.isArray(rv.value)) {
		rv.allValues = rv.value as number[];
		rv.value = rv.value[abilityLevel ?? 1];
	}

	if (typeof rv.value === 'number') {
		rv.value *= multiplier;
	}

	if (sourceVariableName && !rv.actualVariableName) {
		rv.actualVariableName = variable;
	}

	return rv;
}

export type IGameVariableType = 'item' | 'rune' | 'championAbility';

export interface IGameVariableValueParameters {
	item: IItemVariableParams;
	rune: IRuneVariableParams;
	championAbility: IChampionAbilityVariableParams;
}

export interface IReplaceGameVariablesOptions {
	replaceWithName?: boolean;
	/**
	 * variables to use instead of the ones passed in the `variableValueFunctionArguments`
	 * used by results table since it gets the item/ability variables from creating the ability's description without any `DamageSource`, which normally provides its `computed.variables`
	 */
	overrideVariables?: IDynamicVariables;
	/** whether to show some additional info about the variable, usually expected when holding shift */
	isExtended?: boolean;
	/** overrides the default damage source kind derived from `variableType` (e.g. `'dragon'` for dragon soul abilities) */
	defaultDamageSourceKind?: IDamageSourceKind;
	/** skip string replacement, extended equals, icon formatting, and `variablesAllValues` - only extract `variables` and `unknownVariables` */
	variablesOnly?: boolean;
	/** skip appending `isCustom` dynamic variables (used when extracting across multiple segments and adding custom variables once at the end) */
	skipCustomVariables?: boolean;
	/** optional pre-existing `variables` map to populate in place */
	targetVariables?: IReplaceGameVariablesRV['variables'];
	/** optional pre-existing `unknownVariables` array to append deduplicated unknown variables into */
	targetUnknownVariables?: IReplaceGameVariablesRV['unknownVariables'];
	/** optional set of already-resolved raw `@var@%` tokens to skip duplicate evaluations in `variablesOnly` mode */
	seenTokens?: Set<string>;
}

export type IModifyVariableFunction = (value: number, meta: IVariableModifyMeta) => number;
export type IModifyVariableFunctions = Partial<Record<VariableType, IModifyVariableFunction[]>>;

function resolveModifyMeta(defaultSource: IDamageSourceKind, metaModifyMeta: IVariableMeta['modifyMeta'], params: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams): IVariableModifyMeta {
	if (!metaModifyMeta) {
		return { source: defaultSource };
	}
	return {
		source: defaultSource,
		...(typeof metaModifyMeta === 'function' ? metaModifyMeta(params) : metaModifyMeta),
	};
}

function pushUnknownVariable(unknownVariables: IReplaceGameVariablesRV['unknownVariables'], deduplicate: boolean, name: string, actualVariableName?: string, accessedVariables?: Set<string>): void {
	if (!deduplicate || !unknownVariables.some((v) => v[0] === name)) {
		unknownVariables.push([name, actualVariableName]);
	}
	if (accessedVariables) {
		for (const accessedVariable of accessedVariables) {
			if (!deduplicate || !unknownVariables.some((v) => v[0] === accessedVariable)) {
				unknownVariables.push([accessedVariable]);
			}
		}
	}
}

export interface IExtractedTooltipToken {
	name: string;
	variableName: string;
	multiplier: number;
	optionalPercent: boolean;
}

export function extractTooltipTokensFromTexts(texts: (string | undefined)[]): IExtractedTooltipToken[] {
	const tokens: IExtractedTooltipToken[] = [];
	const seen = new Set<string>();
	const regex = /@(.+?)@(%?(?!i:))/g;
	for (let i = 0; i < texts.length; i++) {
		const text = texts[i];
		if (!text || !text.includes('@')) {
			continue;
		}
		regex.lastIndex = 0;
		let match: RegExpExecArray | null;
		while ((match = regex.exec(text)) !== null) {
			const token = match[0]!;
			if (seen.has(token)) {
				continue;
			}
			seen.add(token);
			const name = match[1]!;
			const optionalPercent = Boolean(match[2]);
			let variableName = name;
			let multiplier = 1;
			const multiplierIndex = name.indexOf('*');
			if (~multiplierIndex) {
				multiplier = Number.parseFloat(name.slice(multiplierIndex + 1));
				variableName = name.slice(0, multiplierIndex);
			}
			tokens.push({ name, variableName, multiplier, optionalPercent });
		}
	}
	return tokens;
}

interface IVariableOnlyEvalContext {
	variableValueFn: typeof itemVariableValue | typeof championAbilityVariableValue | typeof runeVariableValue;
	evalParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams;
	overrideVariables: IDynamicVariables | undefined;
	defaultDamageSourceKind: IDamageSourceKind;
	modifyVariableFunctions: IModifyVariableFunctions;
	variables: IReplaceGameVariablesRV['variables'];
	unknownVariables: IReplaceGameVariablesRV['unknownVariables'];
	deduplicateUnknown: boolean;
}

function evaluateVariableOnlyToken(token: IExtractedTooltipToken, ctx: IVariableOnlyEvalContext): void {
	const { name, variableName, optionalPercent } = token;
	const { variableValueFn, evalParams, overrideVariables, defaultDamageSourceKind, modifyVariableFunctions, variables, unknownVariables, deduplicateUnknown } = ctx;
	let multiplier = token.multiplier;
	let { value: variable, actualVariableName, meta, isUninteresting, isPercentage, multiplier: variableMultiplier } = variableValueFn(variableName, evalParams as any, overrideVariables);

	isPercentage ??= meta?.isPercentage || optionalPercent;

	if (meta && Array.isArray(variable)) {
		variable = [...variable];
	}

	if (typeof variable !== 'string' && (Array.isArray(variable) ? variable.some((v) => typeof v !== 'number' || Number.isNaN(v)) : typeof variable !== 'number' || Number.isNaN(variable))) {
		variable = Array.isArray(variable) ? (variable.map((v) => (typeof v !== 'number' || Number.isNaN(v) ? undefined : v)) as typeof variable) : undefined;
	}

	if (meta?.multiplier) {
		multiplier = meta.multiplier;
	} else if (variableMultiplier) {
		multiplier = variableMultiplier;
	}

	if (variable === undefined) {
		pushUnknownVariable(unknownVariables, deduplicateUnknown, name, actualVariableName, evalParams.accessedVariables?.get(variableName));
		return;
	}

	if (typeof variable === 'string') {
		return;
	}

	const modifyVariableFns = meta?.type && modifyVariableFunctions[meta.type];
	const modifyMeta = resolveModifyMeta(defaultDamageSourceKind, meta?.modifyMeta, evalParams);

	if (Array.isArray(variable)) {
		if (variable[0] === undefined || variable[1] === undefined) {
			pushUnknownVariable(unknownVariables, deduplicateUnknown, name, actualVariableName, evalParams.accessedVariables?.get(variableName));
			return;
		}

		const isV1Number = typeof variable[0] === 'number';
		const isV2Number = typeof variable[1] === 'number';

		const baseValue = [isV1Number ? roundNumber((variable[0] as number) * multiplier) : variable[0], isV2Number ? roundNumber((variable[1] as number) * multiplier) : variable[1]] as [string | number, string | number];

		if (modifyVariableFns?.length) {
			if (isV1Number) {
				variable[0] = modifyVariableFns.reduce((acc, modify) => modify(acc as number, modifyMeta) as number, variable[0]!);
			} else {
				console.warn("[replaceGameVariables] tried to apply modify function to variable but it's not a number", variableName, variable[0]);
			}
			if (isV2Number) {
				variable[1] = modifyVariableFns.reduce((acc, modify) => modify(acc as number, modifyMeta) as number, variable[1]!);
			} else {
				console.warn("[replaceGameVariables] tried to apply modify function to variable but it's not a number", variableName, variable[1]);
			}
		}

		if (isV1Number) {
			variable[0] = roundNumber((variable[0] as number) * multiplier);
		}
		if (isV2Number) {
			variable[1] = roundNumber((variable[1] as number) * multiplier);
		}

		variables.set(variableName, {
			baseValue,
			value: variable as [string | number, string | number],
			meta,
			modifyMeta,
			isPercentage,
			isUninteresting,
			actualName: actualVariableName,
		});
		return;
	}

	const baseValue = roundNumber(variable * multiplier);

	if (modifyVariableFns?.length) {
		variable = modifyVariableFns.reduce((acc, modify) => modify(acc, modifyMeta) as number, variable);
	}

	variable = roundNumber(variable * multiplier);
	variables.set(variableName, {
		baseValue,
		value: variable,
		meta,
		modifyMeta,
		isUninteresting,
		isPercentage,
		actualName: actualVariableName,
	});
}

function appendCustomVariablesOnly(
	dynamicVariables: IDynamicVariables,
	variableValueFunctionParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams,
	defaultDamageSourceKind: IDamageSourceKind,
	modifyVariableFunctions: IModifyVariableFunctions,
	variables: IReplaceGameVariablesRV['variables'],
): void {
	for (const variableName in dynamicVariables.meta) {
		const meta = dynamicVariables.meta[variableName];
		if (!meta?.isCustom) {
			continue;
		}
		const dynamicVariable = dynamicVariables.values?.[variableName];
		if (dynamicVariable !== undefined) {
			const dynamicValue = Array.isArray(dynamicVariable) ? [dynamicVariable[0].value, dynamicVariable[1].value] : typeof dynamicVariable === 'object' ? dynamicVariable.value : dynamicVariable;
			let value: IVariableValueResult['value'] = Number.NaN;
			let baseValue: number | [number, number] = Number.NaN;

			if (dynamicValue === undefined) {
				console.warn('[replaceGameVariables] custom got undefined dynamic value', variableName, dynamicVariable, variableValueFunctionParams);
			} else if (Array.isArray(dynamicValue)) {
				if (typeof dynamicValue[0] === 'number' && typeof dynamicValue[1] === 'number') {
					value = [dynamicValue[0], dynamicValue[1]];
					baseValue = [dynamicValue[0], dynamicValue[1]];
				} else if (Array.isArray(dynamicValue[0]) || Array.isArray(dynamicValue[1])) {
					console.warn('[replaceGameVariables] custom got nested melee/ranged values', variableName, dynamicVariable, variableValueFunctionParams);
				} else {
					console.warn('[replaceGameVariables] custom ARRAY got non-number values', variableName, dynamicVariable, variableValueFunctionParams);
				}
			} else {
				if (typeof dynamicValue === 'number') {
					value = dynamicValue;
					baseValue = dynamicValue;
				} else {
					value = dynamicValue;
				}
			}

			if (Array.isArray(value) && variableValueFunctionParams.isRanged !== undefined) {
				value = variableValueFunctionParams.isRanged ? (value as number[])[1] : (value as number[])[0];
			}

			const modifyMeta = resolveModifyMeta(defaultDamageSourceKind, meta.modifyMeta, variableValueFunctionParams);
			const modifyVariableFns = meta.type && modifyVariableFunctions[meta.type];
			if (modifyVariableFns) {
				if (Array.isArray(value)) {
					value[0] = modifyVariableFns.reduce((acc, modify) => modify(acc, modifyMeta) as number, value[0] as number);
					value[1] = modifyVariableFns.reduce((acc, modify) => modify(acc, modifyMeta) as number, value[1] as number);
				} else if (typeof value === 'number') {
					value = modifyVariableFns.reduce((acc, modify) => modify(acc, modifyMeta) as number, value as number);
				}
			}

			variables.set(variableName, {
				baseValue,
				value: value!,
				meta,
				modifyMeta,
				isPercentage: meta.isPercentage,
			});
		}
	}
}

export function evaluateTooltipTokens(
	tokens: IExtractedTooltipToken[],
	variableType: IGameVariableType,
	variableValueFunctionParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams,
	modifyVariableFunctions: IModifyVariableFunctions = EMPTY_MODIFY_VARIABLE_FUNCTIONS,
	options: Partial<IReplaceGameVariablesOptions> = EMPTY_REPLACE_OPTIONS,
): { variables: IReplaceGameVariablesRV['variables']; unknownVariables: IReplaceGameVariablesRV['unknownVariables'] } {
	const deduplicateUnknown = options.targetUnknownVariables !== undefined;
	const unknownVariables: IReplaceGameVariablesRV['unknownVariables'] = options.targetUnknownVariables ?? [];
	const variables: IReplaceGameVariablesRV['variables'] = options.targetVariables ?? new Map();
	const dynamicVariables = options.overrideVariables ?? variableValueFunctionParams.dynamicVariables;
	const includeCustomVariables = !options.skipCustomVariables && Boolean(dynamicVariables?.meta);

	if (!tokens.length && !includeCustomVariables) {
		return { variables, unknownVariables };
	}

	const defaultDamageSourceKind: IDamageSourceKind =
		options.defaultDamageSourceKind ?? (variableType === 'item' ? 'item' : variableType === 'championAbility' ? ((variableValueFunctionParams as IChampionAbilityVariableParams).abilityKey === 'passive' ? 'passive' : 'ability') : 'custom');
	const variableValueFn = variableType === 'item' ? itemVariableValue : variableType === 'championAbility' ? championAbilityVariableValue : runeVariableValue;
	const evalParams = variableValueFunctionParams.accessedVariables || variableValueFunctionParams.skipCalculatesFrom ? variableValueFunctionParams : { ...variableValueFunctionParams, skipCalculatesFrom: true };

	if (tokens.length) {
		const evalCtx: IVariableOnlyEvalContext = {
			variableValueFn,
			evalParams,
			overrideVariables: options.overrideVariables,
			defaultDamageSourceKind,
			modifyVariableFunctions,
			variables,
			unknownVariables,
			deduplicateUnknown,
		};
		for (let i = 0; i < tokens.length; i++) {
			evaluateVariableOnlyToken(tokens[i]!, evalCtx);
		}
	}

	if (includeCustomVariables) {
		appendCustomVariablesOnly(dynamicVariables!, evalParams, defaultDamageSourceKind, modifyVariableFunctions, variables);
	}

	return { variables, unknownVariables };
}

export function replaceGameVariables(
	text: string,
	variableType: 'item',
	variableValueFunctionArguments: IItemVariableParams,
	modifyVariableFunctions?: IModifyVariableFunctions,
	options?: IReplaceGameVariablesOptions,
): IReplaceGameVariablesRV;
export function replaceGameVariables(
	text: string,
	variableType: 'rune',
	variableValueFunctionArguments: IRuneVariableParams,
	modifyVariableFunctions?: IModifyVariableFunctions,
	options?: IReplaceGameVariablesOptions,
): IReplaceGameVariablesRV;
export function replaceGameVariables(
	text: string,
	variableType: 'championAbility',
	variableValueFunctionArguments: IChampionAbilityVariableParams,
	modifyVariableFunctions?: IModifyVariableFunctions,
	options?: IReplaceGameVariablesOptions,
): IReplaceGameVariablesRV;
export function replaceGameVariables(
	text: string,
	variableType: IGameVariableType,
	variableValueFunctionParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams,
	modifyVariableFunctions: IModifyVariableFunctions = EMPTY_MODIFY_VARIABLE_FUNCTIONS,
	options: Partial<IReplaceGameVariablesOptions> = EMPTY_REPLACE_OPTIONS,
): IReplaceGameVariablesRV {
	let anyExtendedVariables = false;
	const deduplicateUnknown = options.targetUnknownVariables !== undefined;
	const unknownVariables: IReplaceGameVariablesRV['unknownVariables'] = options.targetUnknownVariables ?? [];
	const variables: IReplaceGameVariablesRV['variables'] = options.targetVariables ?? new Map();
	const variablesAllValues: IReplaceGameVariablesRV['variablesAllValues'] = new Map();

	const hasAt = text.includes('@');
	const dynamicVariables = options.overrideVariables ?? variableValueFunctionParams.dynamicVariables;
	const includeCustomVariables = !options.skipCustomVariables && Boolean(dynamicVariables?.meta);
	if (!hasAt && !includeCustomVariables) {
		return { replaced: options.variablesOnly ? '' : text, variables, unknownVariables, variablesAllValues, anyExtendedVariables };
	}

	const defaultDamageSourceKind: IDamageSourceKind =
		options.defaultDamageSourceKind ?? (variableType === 'item' ? 'item' : variableType === 'championAbility' ? ((variableValueFunctionParams as IChampionAbilityVariableParams).abilityKey === 'passive' ? 'passive' : 'ability') : 'custom');
	const variableValueFn = variableType === 'item' ? itemVariableValue : variableType === 'championAbility' ? championAbilityVariableValue : runeVariableValue;

	let replaced: string;
	if (options.variablesOnly) {
		replaced = '';
		if (hasAt) {
			const seenTokens = options.seenTokens;
			const evalParams = variableValueFunctionParams.accessedVariables || variableValueFunctionParams.skipCalculatesFrom ? variableValueFunctionParams : { ...variableValueFunctionParams, skipCalculatesFrom: true };
			const evalCtx: IVariableOnlyEvalContext = {
				variableValueFn,
				evalParams,
				overrideVariables: options.overrideVariables,
				defaultDamageSourceKind,
				modifyVariableFunctions,
				variables,
				unknownVariables,
				deduplicateUnknown,
			};
			const regex = /@(.+?)@(%?(?!i:))/g;
			let match: RegExpExecArray | null;
			while ((match = regex.exec(text)) !== null) {
				if (seenTokens) {
					const token = match[0]!;
					if (seenTokens.has(token)) {
						continue;
					}
					seenTokens.add(token);
				}
				const name = match[1]!;
				const optionalPercent = Boolean(match[2]);
				let variableName = name;
				let multiplier = 1;

				const multiplierIndex = name.indexOf('*');
				if (~multiplierIndex) {
					multiplier = Number.parseFloat(name.slice(multiplierIndex + 1));
					variableName = name.slice(0, multiplierIndex);
				}

				evaluateVariableOnlyToken({ name, variableName, multiplier, optionalPercent }, evalCtx);
			}
		}
	} else {
		/* capture `@VariableName@` followed by
		 * - optional `%` which will be put back after replacing (dawncore, maybe others too)
		 * - another optional ` (%i:iconName%)` which the replacement will fallback to if it exists and no `ISpecificVariables.meta.statIconKey` is defined */
		replaced = hasAt
			? text.replace(/@(.+?)@(%?(?!i:))(?:\s*\((%[^)\s]+%)\))?/g, (_, name, optionalPercent, varIcon) => {
					let variableName = name;
					let multiplier = 1;

					const multiplierIndex = name.indexOf('*');
					if (~multiplierIndex) {
						multiplier = Number.parseFloat(name.slice(multiplierIndex + 1));
						variableName = name.slice(0, multiplierIndex);
					}

					let {
						value: variable,
						isMeleeRanged,
						actualVariableName,
						allValues,
						roundReplaced,
						meta,
						isUninteresting,
						isPercentage,
						multiplier: variableMultiplier,
						calculatesFrom,
					} = variableValueFn(variableName, variableValueFunctionParams as any, options.overrideVariables);

					if (meta?.roundReplaced !== undefined) {
						roundReplaced = meta.roundReplaced;
					}
					isPercentage ??= meta?.isPercentage || Boolean(optionalPercent);

					/*
					 * if meta's present, the variable was most likely gotten from dynamicVariables which store their values cached on `DamageSource`
					 * later on, the variable is multiplied by the multiplier in place, so if this was the original variable, every time `replaceGameVariables` was called the underlying dynamic variable would be modified
					 */
					if (meta && Array.isArray(variable)) {
						variable = [...variable];
					}

					const replaceWithName = options.replaceWithName && !isUninteresting;
					const tagWrapStart = replaceWithName ? '<var>' : '';
					const tagWrapEnd = replaceWithName ? '</var>' : '';
					const nameReplacement = meta?.displayedName ?? actualVariableName ?? variableName;

					if (typeof variable !== 'string' && (Array.isArray(variable) ? variable.some((v) => typeof v !== 'number' || Number.isNaN(v)) : typeof variable !== 'number' || Number.isNaN(variable))) {
						variable = Array.isArray(variable) ? (variable.map((v) => (typeof v !== 'number' || Number.isNaN(v) ? undefined : v)) as typeof variable) : undefined;
					}

					const metaSuffix = variableExtendedEquals(variableValueFunctionParams, options, isMeleeRanged, calculatesFrom, meta, typeof roundReplaced === 'number' ? roundReplaced : undefined, varIcon);
					anyExtendedVariables ||= Boolean(metaSuffix);

					if (meta?.multiplier) {
						multiplier = meta.multiplier;
					} else if (variableMultiplier) {
						multiplier = variableMultiplier;
					}

					if (allValues) {
						variablesAllValues.set(
							actualVariableName ?? variableName,
							allValues.map((value) => {
								let parsedValue: string | number = roundNumber(value * multiplier);
								if (multiplier !== 1 && multiplier !== -1) {
									parsedValue = `${parsedValue}%`;
								}
								return parsedValue;
							}),
						);
					}

					roundReplaced = typeof roundReplaced === 'number' ? roundReplaced : roundReplaced ? 0 : undefined;

					if (variable === undefined) {
						pushUnknownVariable(unknownVariables, deduplicateUnknown, name, actualVariableName, variableValueFunctionParams.accessedVariables?.get(variableName));

						return `${tagWrapStart}<unknown>@${replaceWithName ? nameReplacement : name}@</unknown>${tagWrapEnd}${metaSuffix}`;
					}

					if (typeof variable === 'string') {
						return `${tagWrapStart}${replaceWithName ? nameReplacement : variable}${tagWrapEnd}${metaSuffix}`;
					}

					const varValueSuffix = isPercentage ? '%' : (optionalPercent ?? '');
					const modifyVariableFns = meta?.type && modifyVariableFunctions[meta.type];
					const modifyMeta = resolveModifyMeta(defaultDamageSourceKind, meta?.modifyMeta, variableValueFunctionParams);

					if (Array.isArray(variable)) {
						if (variable[0] === undefined || variable[1] === undefined) {
							pushUnknownVariable(unknownVariables, deduplicateUnknown, name, actualVariableName, variableValueFunctionParams.accessedVariables?.get(variableName));

							return `${tagWrapStart}<unknown>@${replaceWithName ? nameReplacement : name}@</unknown>${tagWrapEnd}`;
						}

						const isV1Number = typeof variable[0] === 'number';
						const isV2Number = typeof variable[1] === 'number';

						const baseValue = [isV1Number ? roundNumber((variable[0] as number) * multiplier) : variable[0], isV2Number ? roundNumber((variable[1] as number) * multiplier) : variable[1]] as [string | number, string | number];

						if (modifyVariableFns?.length) {
							if (isV1Number) {
								variable[0] = modifyVariableFns.reduce((acc, modify) => modify(acc as number, modifyMeta) as number, variable[0]!);
							} else {
								console.warn("[replaceGameVariables] tried to apply modify function to variable but it's not a number", variableName, variable[0]);
							}
							if (isV2Number) {
								variable[1] = modifyVariableFns.reduce((acc, modify) => modify(acc as number, modifyMeta) as number, variable[1]!);
							} else {
								console.warn("[replaceGameVariables] tried to apply modify function to variable but it's not a number", variableName, variable[1]);
							}
						}

						if (isV1Number) {
							variable[0] = roundNumber((variable[0] as number) * multiplier);
						}
						if (isV2Number) {
							variable[1] = roundNumber((variable[1] as number) * multiplier);
						}

						variables.set(variableName, {
							baseValue,
							value: variable as [string | number, string | number],
							meta,
							modifyMeta,
							isPercentage,
							isUninteresting,
							metaSuffix,
							actualName: actualVariableName,
						});

						return replaceWithName
							? `%i:meleeactive% | %i:rangedactive% ${tagWrapStart}${nameReplacement}${tagWrapEnd}${varValueSuffix}${metaSuffix}`
							: `%i:meleeactive% ${tagWrapStart}${isV1Number ? roundNumber(variable[0] as number, roundReplaced) : variable[0]}${tagWrapEnd}${varValueSuffix} | %i:rangedactive% ${tagWrapStart}${
									isV2Number ? roundNumber(variable[1] as number, roundReplaced) : variable[1]
								}${tagWrapEnd}${varValueSuffix}${metaSuffix}`;
					}

					const baseValue = roundNumber(variable * multiplier);

					if (modifyVariableFns?.length) {
						variable = modifyVariableFns.reduce((acc, modify) => modify(acc, modifyMeta) as number, variable);
					}

					variable = roundNumber(variable * multiplier);
					variables.set(variableName, {
						baseValue,
						value: variable,
						meta,
						modifyMeta,
						isUninteresting,
						isPercentage,
						metaSuffix,
						actualName: actualVariableName,
					});

					const meleeRangedIconPath = isMeleeRanged === 0 ? 'melee' : isMeleeRanged === 1 ? 'ranged' : undefined;
					const iconPrefix = meleeRangedIconPath ? `%i:${meleeRangedIconPath}active% ` : '';

					return `${iconPrefix}${tagWrapStart}${replaceWithName ? nameReplacement : roundNumber(variable, roundReplaced)}${tagWrapEnd}${varValueSuffix}${metaSuffix}`;
				})
			: text;
	}

	if (includeCustomVariables && dynamicVariables?.meta) {
		appendCustomVariablesOnly(dynamicVariables, variableValueFunctionParams, defaultDamageSourceKind, modifyVariableFunctions, variables);
	}

	return { replaced, variables, unknownVariables, variablesAllValues, anyExtendedVariables };
}

export function addCalculatesFrom(
	to: ICalculatesFromPart[] | undefined,
	source1: ICalculatesFromPart[],
	/** expected to be used for melee/ranged calculates from and its value will be put into new calculation's value */
	source2?: ICalculatesFromPart[],
): ICalculatesFromPart[] | undefined {
	if (!to || !source1.length) {
		return to;
	}
	for (let i = 0; i < source1.length; i++) {
		const src = source1[i]!;
		to.push(
			source2
				? {
						...src,
						value: [src.value as number, source2[i]!.value as number],
					}
				: { ...src },
		);
	}
	return to;
}

function multiplyCalculatePartValues(part: ICalculatesFromPart, multiplier: number) {
	if (Array.isArray(part.value)) {
		if (typeof part.value[0] === 'number') {
			part.value[0] *= multiplier;
		} else {
			part.value[0].min *= multiplier;
			part.value[0].max *= multiplier;
		}
		if (typeof part.value[1] === 'number') {
			part.value[1] *= multiplier;
		} else {
			(part.value[1]! as unknown as { min: number }).min *= multiplier;
			(part.value[1]! as unknown as { max: number }).max *= multiplier;
		}
	} else {
		if (typeof part.value === 'number') {
			part.value *= multiplier;
		} else if (part.value) {
			part.value.min *= multiplier;
			part.value.max *= multiplier;
		}
	}
}

function addToCalculatePartValues(part: ICalculatesFromPart, value: number) {
	if (Array.isArray(part.value)) {
		if (typeof part.value[0] === 'number') {
			part.value[0] += value;
		} else {
			part.value[0].min += value;
			part.value[0].max += value;
		}
		if (typeof part.value[1] === 'number') {
			part.value[1] += value;
		} else {
			(part.value[1]! as unknown as { min: number }).min += value;
			(part.value[1]! as unknown as { max: number }).max += value;
		}
	} else {
		if (typeof part.value === 'number') {
			part.value += value;
		} else {
			part.value.min += value;
			part.value.max += value;
		}
	}
}

export const CHAMPION_STAT_TO_SCALING_TAG: Partial<Record<IVariableMetaStatIcon, string>> = {
	hp: 'scalehealth',
	armor: 'scalearmor',
	attackDamage: 'scalead',
	abilityPower: 'scaleap',
	lethality: 'scalelethality',
	magicResist: 'scalemr',
	moveSpeed: 'speed',
	mana: 'scalemana',
	manaRegen: 'scalemana',
	level: 'scalelevel',
	bonusAttackSpeedPercent: 'attackspeed',
	critChance: 'scalecrit',
};

/* fallback based on asol and kindred */
const fallbackOverrideTag = "font color='#ffffff'";

export function calculatesFromPartExtendedEquals(part: ICalculatesFromPart, insertIcon = false, preferRangedValue = false, prependPlus = false, roundReplaced?: number): string {
	const tag = part.overrideTag ? '' : part.stat === 'const' ? 'const' : (part.stat && CHAMPION_STAT_TO_SCALING_TAG[part.stat]) || '';
	const icon = insertIcon && (part.iconKey ?? (part.stat && part.stat !== 'const' ? STAT_ICON[part.stat] : ''));
	const type = part.type === 'baseOnLevel' || part.type === 'base' ? ' base' : part.type === 'bonus' ? ' bonus' : '';
	const formattedValue = formatCalculatesFromPartValue(Array.isArray(part.value) ? part.value[preferRangedValue ? 1 : 0]! : part.value, part.stat, part.isPercentage, roundReplaced);

	return `${tag || part.overrideTag ? `<${tag}${part.overrideTag ?? ''}>` : ''}${prependPlus ? '+ ' : ''}${formattedValue}${type}${icon ? `${type ? ' ' : ''}${part.iconKey ?? `%i:${icon}%`}` : ''}${
		tag || part.overrideTag ? `</${tag}${part.overrideTag ? part.overrideTag.slice(0, part.overrideTag.indexOf(' ')) : ''}>` : ''
	}`;
}

function formatCalculatesFromPartValue(value: Exclude<ICalculatesFromPart['value'], any[]>, stat: ICalculatesFromPart['stat'], isPercentage?: boolean, roundReplaced?: number): string {
	let multiplier = 1;
	let valueSuffix = '';
	let roundTo = stat === 'const' ? 2 : 0;

	if (roundReplaced) {
		roundTo = roundReplaced;
	}

	if (isPercentage) {
		multiplier = stat === 'critChance' ? 1 : 100;
		valueSuffix = '%';
		roundTo = 3;
	}

	return typeof value === 'number' ? `${roundNumber(value * multiplier, roundTo)}${valueSuffix}` : `${roundNumber(value.min * multiplier, roundTo)}${valueSuffix} - ${roundNumber(value.max * multiplier, roundTo)}${valueSuffix}`;
}

function variableExtendedEquals(
	variableValueFunctionParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams,
	options: Partial<IReplaceGameVariablesOptions>,
	isMeleeRanged: IVariableValueResult['isMeleeRanged'],
	calculatesFrom: IVariableValueResult['calculatesFrom'],
	meta: IVariableMeta | undefined,
	roundReplaced?: number,
	varIcon?: string,
): string {
	if (!options.isExtended) {
		if (meta && 'scalesWithStatIcon' in meta) {
			const scalesWithStatIcon = meta.scalesWithStatIcon;
			if (scalesWithStatIcon !== undefined) {
				const iconStr = (typeof scalesWithStatIcon === 'string' ? `%i:${STAT_ICON[scalesWithStatIcon]}%` : scalesWithStatIcon.map((statIcon) => `%i:${STAT_ICON[statIcon]}%`).join('')) || varIcon || '';
				return ` (${iconStr})`;
			}
			return varIcon ? ` (${varIcon})` : '';
		}

		if (meta?.calculatesFrom) {
			calculatesFrom = typeof meta.calculatesFrom === 'function' ? meta.calculatesFrom(variableValueFunctionParams) : meta.calculatesFrom;
		}

		if (calculatesFrom?.length) {
			let hasNonConstOrType = false;
			for (let i = 0; i < calculatesFrom.length; i++) {
				const part = calculatesFrom[i]!;
				if (part.stat !== 'const' || part.type) {
					hasNonConstOrType = true;
					break;
				}
			}

			if (hasNonConstOrType) {
				let iconStr = '';
				for (let i = 0; i < calculatesFrom.length; i++) {
					const part = calculatesFrom[i]!;
					if (part.stat && part.stat !== 'const') {
						iconStr += `%i:${STAT_ICON[part.stat]}%`;
					} else if (part.iconKey) {
						iconStr += part.iconKey;
					}
				}
				if (iconStr) {
					return ` (${iconStr})`;
				}
			}
		}

		return varIcon ? ` (${varIcon})` : '';
	}

	if (meta?.calculatesFrom) {
		calculatesFrom = typeof meta.calculatesFrom === 'function' ? meta.calculatesFrom(variableValueFunctionParams) : meta.calculatesFrom;
	}

	let metaSuffix = '';
	const isMetaFn = typeof meta?.extendedEquals === 'function';

	let extendedEquals = isMetaFn
		? (meta.extendedEquals as any)(variableValueFunctionParams)
		: typeof meta?.extendedEquals !== 'object'
			? (meta?.extendedEquals as string)
			: `${meta.extendedEquals.prefix}${
					isMeleeRanged === true
						? `${meta.extendedEquals.meleeValue}${meta.extendedEquals.valueSuffix || ''} <const>|</const> ${meta.extendedEquals.prefix}${meta.extendedEquals.rangedValue}`
						: meta.extendedEquals[isMeleeRanged === 0 ? 'meleeValue' : 'rangedValue']
				}${meta.extendedEquals.valueSuffix || ''}${meta.extendedEquals.suffix}`;

	let statIconKey: string | string[] | undefined = typeof meta?.scalesWithStatIcon === 'string' ? `%i:${STAT_ICON[meta.scalesWithStatIcon]}%` : meta?.scalesWithStatIcon?.map((statIcon) => `%i:${STAT_ICON[statIcon]}%`);

	if (calculatesFrom?.length) {
		let hasNonConstOrType = false;
		for (let i = 0; i < calculatesFrom.length; i++) {
			const part = calculatesFrom[i]!;
			if (part.stat !== 'const' || part.type) {
				hasNonConstOrType = true;
				break;
			}
		}

		if (hasNonConstOrType) {
			if (calculatesFrom.length > 1) {
				calculatesFrom.sort((partA, partB) => (partB.stat === 'const' ? 1 : 0) - (partA.stat === 'const' ? 1 : 0));
			}

			let hasMeleeRangedValue = false;
			let iconPartCount = 0;
			for (let i = 0; i < calculatesFrom.length; i++) {
				const part = calculatesFrom[i]!;
				if (Array.isArray(part.value)) {
					hasMeleeRangedValue = true;
				}
				if ((part.stat && part.stat !== 'const') || part.iconKey) {
					iconPartCount++;
				}
			}

			const isEqualsMeleeRanged = isMeleeRanged === true && hasMeleeRangedValue;
			const lastPart = calculatesFrom[calculatesFrom.length - 1];
			const insertIcon = iconPartCount > 1 || (calculatesFrom.length > 1 && (hasMeleeRangedValue || (lastPart && lastPart.stat === 'const')));

			const defaultEEPreferRangedValue = isMeleeRanged === 1;
			const firstPart = calculatesFrom[0]!;
			let generatedStatIcon: string | string[] | undefined = firstPart.iconKey ? [firstPart.iconKey] : firstPart.stat && firstPart.stat !== 'const' ? [`%i:${STAT_ICON[firstPart.stat]}%`] : undefined;
			let rawGeneratedEE0 = calculatesFromPartExtendedEquals(firstPart, insertIcon, defaultEEPreferRangedValue, undefined, roundReplaced);
			let rawGeneratedEE1 = isEqualsMeleeRanged ? calculatesFromPartExtendedEquals(firstPart, insertIcon, true, undefined, roundReplaced) : '';
			for (let i = 1; i < calculatesFrom.length; i++) {
				const part = calculatesFrom[i]!;
				rawGeneratedEE0 += ` ${calculatesFromPartExtendedEquals(part, insertIcon, defaultEEPreferRangedValue, true, roundReplaced)}`;
				if (isEqualsMeleeRanged) {
					rawGeneratedEE1 += ` ${calculatesFromPartExtendedEquals(part, insertIcon, true, true, roundReplaced)}`;
				}
				if (part.stat && part.stat !== 'const') {
					generatedStatIcon ??= [];
					generatedStatIcon.push(`%i:${STAT_ICON[part.stat]}%`);
				} else if (part.iconKey) {
					generatedStatIcon ??= [];
					generatedStatIcon.push(part.iconKey);
				}
			}

			if (!isMetaFn && !(meta && 'scalesWithStatIcon' in meta)) {
				if (!insertIcon && Array.isArray(generatedStatIcon) && generatedStatIcon.length === 1) {
					generatedStatIcon = generatedStatIcon[0];
				}

				statIconKey = generatedStatIcon;
			}

			if (!(meta && 'extendedEquals' in meta)) {
				extendedEquals = `${isEqualsMeleeRanged ? `${rawGeneratedEE0} <const>|</const> ${rawGeneratedEE1}` : rawGeneratedEE0}${typeof generatedStatIcon === 'string' && !insertIcon && lastPart?.type && lastPart.type !== 'total' ? ' ' : ''}`;
			}
		}
	}

	if (statIconKey || varIcon) {
		const iconStr = (typeof statIconKey === 'string' ? statIconKey : '') || varIcon || '';

		extendedEquals ? (metaSuffix = ` = (${extendedEquals}${iconStr})`) : (metaSuffix = ` (${iconStr})`);
	} else if (extendedEquals) {
		metaSuffix = ` = (${extendedEquals})`;
	}

	return metaSuffix;
}

interface NormalizedBreakpoint {
	level: number;
	additionalBonusAtThisLevel?: number;
	bonusPerLevelAtAndAfter?: number;
}

function resolveByCharLevelBreakpoint(
	breakpoint: NonNullable<IGameVariablesByType['ByCharLevelBreakpointsCalculationPart']['mBreakpoints']>[number] | IGameVariablesByType['{0333530c}'],
	meta: IVariableCalculationFnMeta,
): NormalizedBreakpoint {
	if ('mLevel' in breakpoint) {
		return {
			level: breakpoint.mLevel,
			additionalBonusAtThisLevel: breakpoint.mAdditionalBonusAtThisLevel,
			bonusPerLevelAtAndAfter: breakpoint.mBonusPerLevelAtAndAfter,
		};
	}

	let additionalBonusAtThisLevel: number | undefined;
	if (breakpoint['{ae9b464d}'] !== undefined) {
		meta.accessedVariables?.add(breakpoint['{ae9b464d}']);
		const resolved = meta.variableValueFn(breakpoint['{ae9b464d}'], meta.variableValueParams);
		additionalBonusAtThisLevel = resolved?.value as number | undefined;
	}

	let bonusPerLevelAtAndAfter: number | undefined;
	if (breakpoint['{b0d8b2ac}'] !== undefined) {
		meta.accessedVariables?.add(breakpoint['{b0d8b2ac}']);
		const resolved = meta.variableValueFn(breakpoint['{b0d8b2ac}'], meta.variableValueParams);
		bonusPerLevelAtAndAfter = resolved?.value as number | undefined;
	}

	return {
		level: breakpoint.level,
		additionalBonusAtThisLevel,
		bonusPerLevelAtAndAfter,
	};
}

function calculateByCharLevelBreakpoints(
	mLevel1Value: number | undefined,
	mInitialBonusPerLevel: number | undefined,
	breakpoints: NormalizedBreakpoint[] | undefined,
	sourceLevel: number,
	skipCalculatesFrom?: boolean,
): IVariableValueResult {
	const rv: IVariableValueResult = skipCalculatesFrom
		? { value: mLevel1Value ?? 0 }
		: {
				value: mLevel1Value ?? 0,
				calculatesFrom: [],
			};
	const min = rv.value as number;
	let max = min;

	if (mInitialBonusPerLevel) {
		let maxInitialBonusLevel = Number.POSITIVE_INFINITY;
		if (breakpoints?.[0]?.level) {
			maxInitialBonusLevel = breakpoints[0].level - 1;
		}

		if (!skipCalculatesFrom) {
			max = min + mInitialBonusPerLevel * (Math.min(maxInitialBonusLevel, CHAMPION_LEVEL.max) - 1);
			rv.calculatesFrom![0] = {
				value: { min, max },
				stat: 'level',
			};
		}

		(rv.value as number) += mInitialBonusPerLevel * (Math.min(maxInitialBonusLevel, sourceLevel) - 1);
	}

	if (breakpoints) {
		for (let i = 0; i < breakpoints.length; i++) {
			const { additionalBonusAtThisLevel, bonusPerLevelAtAndAfter, level } = breakpoints[i]!;
			const nextLevel = breakpoints[i + 1]?.level;

			if (sourceLevel >= level) {
				const effectiveEnd = nextLevel ? Math.min(sourceLevel, nextLevel - 1) : sourceLevel;
				/* zero-valued breakpoint fields (e.g. a level cap stopping per-level scaling) are omitted in the source data */
				(rv.value as number) += bonusPerLevelAtAndAfter === undefined ? (additionalBonusAtThisLevel ?? 0) : bonusPerLevelAtAndAfter * (effectiveEnd + 1 - level);
			}

			if (!skipCalculatesFrom && CHAMPION_LEVEL.max >= level) {
				const effectiveMaxEnd = nextLevel ? Math.min(CHAMPION_LEVEL.max, nextLevel - 1) : CHAMPION_LEVEL.max;
				max += bonusPerLevelAtAndAfter === undefined ? (additionalBonusAtThisLevel ?? 0) : bonusPerLevelAtAndAfter * (effectiveMaxEnd + 1 - level);
			}
		}
		if (!skipCalculatesFrom) {
			rv.calculatesFrom![0] = {
				value: { min, max },
				stat: 'level',
			};
		}
	}

	return rv;
}

/** functions for resolving game variables named by their `__type` or other identifier */
export const VARIABLE_CALCULATION_FNS = {
	mFormulaParts(
		variable: {
			mFormulaParts: IGameVariablesByType[keyof IGameVariablesByType][];
			mDisplayAsPercent?: boolean;
			mMultiplier?: IMMultiplier;
			mRangedMultiplier?: IMMultiplier;
		},
		whole,
		meta,
	) {
		const parts = variable.mFormulaParts;
		const partsLength = parts.length;
		const rv: IVariableValueResult = {};
		let sum = 0;
		let hasNonNumber = false;
		let firstValue: IVariableValueResult['value'];

		for (let i = 0; i < partsLength; i++) {
			const part = parts[i]!;
			const resolveFn = variableResolveFn(part);
			let partValue: IVariableValueResult['value'];
			if (resolveFn) {
				const resolved = resolveFn(part, whole, meta);
				if (!meta.skipCalculatesFrom && resolved?.calculatesFrom?.length) {
					addCalculatesFrom((rv.calculatesFrom ??= []), resolved.calculatesFrom);
				}
				if (resolved?.roundReplaced) {
					rv.roundReplaced ??= resolved.roundReplaced;
				}
				if (resolved?.isPercentage) {
					rv.isPercentage ||= resolved.isPercentage;
				}
				partValue = resolved?.value;
			}
			if (i === 0) {
				firstValue = partValue;
			}
			if (typeof partValue === 'number') {
				sum += partValue;
			} else {
				hasNonNumber = true;
			}
		}

		const hasMMultiplier = 'mMultiplier' in variable;
		const hasMRangedMultiplier = 'mRangedMultiplier' in variable;

		if (variable.mDisplayAsPercent) {
			rv.isPercentage = true;
			rv.multiplier = 100;
			rv.roundReplaced = true;
			if (!hasMMultiplier && rv.calculatesFrom?.length) {
				for (const part of rv.calculatesFrom) {
					part.stat === 'const' && !part.isPercentage && multiplyCalculatePartValues(part, 100);
					if (part.stat === 'level') {
						part.isPercentage ??= true;
					}
				}
			}
		}

		if (partsLength === 1) {
			if (rv.calculatesFrom?.[0] && variable.mDisplayAsPercent) {
				rv.calculatesFrom[0].isPercentage = true;
			}

			if (!hasMMultiplier && !hasMRangedMultiplier) {
				rv.value = firstValue;
				return rv;
			}
		}

		if (hasNonNumber) {
			return undefined;
		}

		rv.value = sum;

		if (hasMMultiplier) {
			const multiplier = resolveMMultiplier(variable.mMultiplier!, whole, meta);
			if (multiplier === undefined) {
				rv.value = undefined;
			} else {
				rv.value *= multiplier;
				if (rv.calculatesFrom?.length) {
					for (const part of rv.calculatesFrom) {
						/* TODO not sure if that's right but at the moment this covers actualizer const not being affected by its mMultiplier but Sivir base damage being */
						if (part.stat && (!variable.mDisplayAsPercent || part.stat !== 'const')) {
							multiplyCalculatePartValues(part, multiplier);
						}
					}
				}
			}
		} else if (hasMRangedMultiplier) {
			rv.isMeleeRanged = true;
			const multiplier = resolveMMultiplier(variable.mRangedMultiplier!, whole, meta);

			if (multiplier === undefined) {
				rv.value = undefined;
			} else if (meta?.isRanged === undefined) {
				rv.isMeleeRanged = true;
				rv.value = [rv.value, rv.value * multiplier];
				if (rv.calculatesFrom?.length) {
					for (const part of rv.calculatesFrom) {
						if (Array.isArray(part.value)) {
							console.warn('[mFormulaParts] tried to apply mRangedMultiplier to calculatesFrom part but it already is melee/ranged', variable, rv.value, rv.calculatesFrom);
						} else if (typeof part.value === 'number') {
							part.value = [part.value, part.value * multiplier];
						} else {
							part.value = [part.value, { min: part.value.min * multiplier, max: part.value.max * multiplier }];
						}
					}
				}
			} else if (meta.isRanged) {
				rv.isMeleeRanged = 1;
				rv.value *= multiplier ?? 1;
				if (rv.calculatesFrom?.length) {
					for (const part of rv.calculatesFrom) {
						multiplyCalculatePartValues(part, multiplier);
					}
				}
			} else {
				rv.isMeleeRanged = 0;
			}
		}

		return rv;
	},
	NumberCalculationPart(variable: IGameVariablesByType['NumberCalculationPart'], _whole, meta) {
		if (meta?.skipCalculatesFrom) {
			return { value: variable.mNumber };
		}
		return {
			value: variable.mNumber,
			calculatesFrom: [
				{
					value: variable.mNumber,
					stat: 'const',
				},
			],
		};
	},
	NamedDataValueCalculationPart(variable: IGameVariablesByType['NamedDataValueCalculationPart'], whole, meta) {
		meta?.accessedVariables?.add(variable.mDataValue);

		let value = whole.dataValues?.[variable.mDataValue];
		if (Array.isArray(value)) {
			if (value.length === 2) {
				console.warn('[resolveMMultiplier] suspiciously melee/ranged looking value having abilityLevel applied to it', whole, meta);
			}
			value = value[(meta?.variableValueParams as IChampionAbilityVariableParams).abilityLevel ?? 1];
		}

		if (meta?.skipCalculatesFrom) {
			return { value };
		}
		return {
			value,
			calculatesFrom: [{ value, stat: 'const' }],
		};
	},
	StatByCoefficientCalculationPart(variable: IGameVariablesByType['StatByCoefficientCalculationPart'], _whole, meta) {
		const statValue = resolveMStatWithFormula(variable, meta.variableValueParams.damageSource?.stats.value);
		if (statValue !== undefined && variable.mCoefficient) {
			if (meta.skipCalculatesFrom) {
				return {
					value: statValue.value * variable.mCoefficient,
					roundReplaced: true,
				};
			}
			return {
				value: statValue.value * variable.mCoefficient,
				roundReplaced: true,
				calculatesFrom:
					statValue.stat === 'abilityHaste'
						? []
						: [
								{
									value: variable.mCoefficient * (statValue.stat === 'critChance' ? 100 : 1),
									isPercentage: true,
									stat: statValue.stat as ICalculatesFromPart['stat'],
									type: statValue.type,
								},
							],
			};
		}
	},
	/** basically same as `StatByCoefficientCalculationPart` but just for mana */
	AbilityResourceByCoefficientCalculationPart(variable: IGameVariablesByType['AbilityResourceByCoefficientCalculationPart'], _whole, meta) {
		const statsKey = mStatFormulaStatKey(variable);
		if (statsKey) {
			const value = meta.variableValueParams.damageSource?.stats.value ? meta.variableValueParams.damageSource.stats.value[statsKey].mana * (variable.mCoefficient ?? 1) : 0;
			if (meta.skipCalculatesFrom) {
				return { value };
			}
			return {
				value,
				calculatesFrom: [
					{
						value: variable.mCoefficient ?? 1,
						stat: 'mana',
						isPercentage: true,
						type: statsKey,
					},
				],
			};
		}
	},
	StatByNamedDataValueCalculationPart(variable: IGameVariablesByType['StatByNamedDataValueCalculationPart'], whole, meta) {
		const statValue = resolveMStatWithFormula(variable, meta.variableValueParams.damageSource?.stats.value);
		let dataValue = whole.dataValues?.[variable.mDataValue];
		meta?.accessedVariables?.add(variable.mDataValue);

		if (dataValue !== undefined) {
			if (Array.isArray(dataValue)) {
				if (dataValue.length === 2) {
					console.warn('[StatByNamedDataValueCalculationPart] suspiciously melee/ranged looking value having abilityLevel applied to it', { dataValue, statValue }, variable);
				}
				dataValue = dataValue[(meta.variableValueParams as IChampionAbilityVariableParams).abilityLevel ?? 1];
			}

			if (statValue !== undefined) {
				if (meta.skipCalculatesFrom) {
					return {
						value: statValue.value * dataValue,
						roundReplaced: true,
					};
				}
				return {
					value: statValue.value * dataValue,
					roundReplaced: true,
					calculatesFrom: [
						{
							value: dataValue,
							isPercentage: true,
							stat: statValue.stat as ICalculatesFromPart['stat'],
							type: statValue.type,
						},
					],
				};
			} else {
				return {
					value: dataValue,
				};
			}
		}
	},
	ByCharLevelBreakpointsCalculationPart(variable: IGameVariablesByType['ByCharLevelBreakpointsCalculationPart'], _whole, meta) {
		return calculateByCharLevelBreakpoints(
			variable.mLevel1Value,
			variable.mInitialBonusPerLevel,
			variable.mBreakpoints?.map((bp) => resolveByCharLevelBreakpoint(bp, meta)),
			meta.variableValueParams.damageSource?.level.value ?? 1,
			meta.skipCalculatesFrom,
		);
	},
	/** hashed `ByCharLevelBreakpointsCalculationPart` */
	'{4ce08984}'(variable: IGameVariablesByType['{4ce08984}'], _whole, meta) {
		meta.accessedVariables?.add(variable['{91d404a5}']);
		const level1ValueResult = variable['{91d404a5}'] !== undefined ? meta.variableValueFn(variable['{91d404a5}'], meta.variableValueParams) : undefined;

		meta.accessedVariables?.add(variable['{bbd778a2}']);
		const initialBonusPerLevelResult = variable['{bbd778a2}'] !== undefined ? meta.variableValueFn(variable['{bbd778a2}'], meta.variableValueParams) : undefined;

		return calculateByCharLevelBreakpoints(
			level1ValueResult?.value as number | undefined,
			initialBonusPerLevelResult?.value as number | undefined,
			variable['{9823b29a}']?.map((bp) => resolveByCharLevelBreakpoint(bp, meta)),
			meta.variableValueParams.damageSource?.level.value ?? 1,
			meta.skipCalculatesFrom,
		);
	},
	/** calculates the value between `mStartValue` and `mEndValue` based on damage source's level. Formula taken from [Protoplasm Harness' wiki](https://wiki.leagueoflegends.com/en-us/Protoplasm_Harness) */
	ByCharLevelInterpolationCalculationPart(variable: IGameVariablesByType['ByCharLevelInterpolationCalculationPart'], _whole, meta) {
		const { mStartValue = 0, mEndValue, mScalePastDefaultMaxLevel = true, mScaleByStatProgressionMultiplier } = variable;
		let level = meta.variableValueParams.damageSource?.level.value ?? 1;
		if (!mScalePastDefaultMaxLevel) {
			level = Math.min(CHAMPION_LEVEL.max, level);
		}

		const value = mStartValue + ((mEndValue - mStartValue) / (CHAMPION_LEVEL.max - 1)) * (level - 1) * (mScaleByStatProgressionMultiplier ? CONSTS.statGfm(level) : 1);
		if (meta.skipCalculatesFrom) {
			return { value };
		}
		return {
			value,
			calculatesFrom: [
				{
					stat: 'level',
					value: {
						min: mStartValue,
						max: mEndValue,
					},
				},
			],
		};
	},
	/** same as `ByCharLevelInterpolationCalculationPart` but with the variables needing resolving, not being directly in `mStartValue` and `mEndValue` */
	'{ee18a47b}'(variable: IGameVariablesByType['{ee18a47b}'], whole, meta) {
		meta.accessedVariables?.add(variable.StartDataValue);
		const minResult = meta.variableValueFn(variable.StartDataValue, meta.variableValueParams);
		meta.accessedVariables?.add(variable.EndDataValue);
		const maxResult = meta.variableValueFn(variable.EndDataValue, meta.variableValueParams);

		const mStartValue = minResult.value;
		const mEndValue = maxResult.value;
		if (typeof mStartValue !== 'number' || typeof mEndValue !== 'number') {
			console.warn('[VARIABLE_CALCULATION_FNS {ee18a47b}] resolved variables not numbers', minResult, maxResult, variable);
			return;
		}

		const syntheticVariable: IGameVariablesByType['ByCharLevelInterpolationCalculationPart'] = {
			mStartValue,
			mEndValue,
			__type: 'ByCharLevelInterpolationCalculationPart',
		};

		const rv: IVariableValueResult = VARIABLE_CALCULATION_FNS.ByCharLevelInterpolationCalculationPart!(syntheticVariable, whole, meta);
		return rv;
	},
	/** base + per level value but with the keys hashed and variables needing resolving */
	'{b22609db}'(variable: IGameVariablesByType['{b22609db}'], _whole, meta) {
		const { '{91d404a5}': baseValueVariable, '{b2cd0eb0}': perLevelValueVariable } = variable;

		meta.accessedVariables?.add(baseValueVariable);
		const baseValue = meta.variableValueFn(baseValueVariable, meta.variableValueParams);
		meta.accessedVariables?.add(perLevelValueVariable);
		const perLevelValue = meta.variableValueFn(perLevelValueVariable, meta.variableValueParams);

		if (typeof baseValue.value === 'number' && typeof perLevelValue.value === 'number') {
			const fromLevelValue = ((meta.variableValueParams.damageSource?.level.value ?? 1) - 1) * perLevelValue.value;
			const value = baseValue.value + fromLevelValue;

			if (meta.skipCalculatesFrom) {
				return { value };
			}
			return {
				value,
				calculatesFrom: [
					{
						stat: 'level',
						value: {
							min: baseValue.value,
							max: baseValue.value + (CHAMPION_LEVEL.max - 1) * perLevelValue.value,
						},
					},
				],
			};
		}
	},
	ByCharLevelFormulaCalculationPart(variable: IGameVariablesByType['ByCharLevelFormulaCalculationPart'], _whole, meta) {
		const { values } = variable;
		if (values) {
			const value = values[meta.variableValueParams.damageSource?.level.value ?? 1]!;
			if (meta.skipCalculatesFrom) {
				return { value };
			}
			return {
				value,
				calculatesFrom: [
					{
						stat: 'const',
						value,
					},
				],
			};
		}
	},
	GameCalculationModified(variable: IGameVariablesByType['GameCalculationModified'], whole, meta) {
		if (!variable.mModifiedGameCalculation) {
			return;
		}
		let multiplier = 1;
		if ('mMultiplier' in variable) {
			multiplier = resolveMMultiplier(variable.mMultiplier!, whole, meta)!;
		}
		const rv = meta.variableValueFn(variable.mModifiedGameCalculation, meta.variableValueParams);

		if (typeof rv.value === 'number') {
			rv.value *= multiplier;
		} else if (Array.isArray(rv.value)) {
			if (typeof rv.value[0] === 'number') {
				rv.value[0] *= multiplier;
			}
			if (typeof rv.value[1] === 'number') {
				rv.value[1] *= multiplier;
			}
		}

		if (rv.calculatesFrom?.length) {
			for (const part of rv.calculatesFrom) {
				multiplyCalculatePartValues(part, multiplier);
			}
		}

		return rv;
	},
	StatBySubPartCalculationPart(variable: IGameVariablesByType['StatBySubPartCalculationPart'], whole, meta) {
		const statValue = resolveMStatWithFormula(variable, meta.variableValueParams.damageSource?.stats.value);
		const subpart = variableResolveFn(variable.mSubpart)?.(variable.mSubpart, whole, meta);
		const multiplier = subpart?.value;

		if (typeof multiplier === 'number') {
			if (statValue !== undefined) {
				if (meta.skipCalculatesFrom) {
					return {
						value: statValue.value * multiplier,
						roundReplaced: true,
					};
				}
				return {
					value: statValue.value * multiplier,
					roundReplaced: true,
					calculatesFrom: [
						{
							/* unsure if that's a good approach, it's to exclude crit damage from adding onto calculatesFrom multiplier. For now only Ashe passive - in game it shows `100% + 100% %i:crit%` and multiplier here is `1.3`, which is correct for calculations, but not for what the game shows, since the `0.3` is from the crit damage multiplier and takes effect only when infinity edge is present. When other crit scaling variables are calculated, check if all works */
							value: multiplier * (statValue.stat === 'critChance' ? 100 : 1),
							isPercentage: true,
							stat: statValue.stat as ICalculatesFromPart['stat'],
							type: statValue.type,
						},
					],
				};
			} else {
				return {
					value: multiplier,
				};
			}
		}
	},
	SumOfSubPartsCalculationPart(variable: IGameVariablesByType['SumOfSubPartsCalculationPart'], whole, meta) {
		const rv: IVariableValueResult = {};
		let sum = 0;
		let totalCalculatesFromConst = 0;

		for (let i = 0; i < variable.mSubparts.length; i++) {
			const part = variable.mSubparts[i]!;
			const resolveFn = variableResolveFn(part);
			if (!resolveFn) {
				return undefined;
			}

			const resolved = resolveFn(part, whole, meta);
			if (typeof resolved?.value !== 'number') {
				console.warn('[SumOfSubPartsCalculationPart] resolved subpart value not a number', resolved, part, variable, whole, meta);
				return undefined;
			}

			if (resolved.roundReplaced) {
				rv.roundReplaced = resolved.roundReplaced;
			}
			sum += resolved.value;

			if (!meta.skipCalculatesFrom) {
				if (resolved.calculatesFrom?.length) {
					addCalculatesFrom((rv.calculatesFrom ??= []), resolved.calculatesFrom);
				} else {
					totalCalculatesFromConst += resolved.value;
				}
			}
		}

		rv.value = sum;

		if (rv.calculatesFrom?.length) {
			const constValue = sumAndRemoveConstCalculateFromParts(rv.calculatesFrom);
			if (constValue) {
				for (const part of rv.calculatesFrom) {
					addToCalculatePartValues(part, constValue);
				}
			}
			if (totalCalculatesFromConst) {
				for (const part of rv.calculatesFrom) {
					addToCalculatePartValues(part, totalCalculatesFromConst);
				}
			}
		}

		return rv;
	},
	ProductOfSubPartsCalculationPart(variable: IGameVariablesByType['ProductOfSubPartsCalculationPart'], whole, meta) {
		const left = variable.mPart1 ? variableResolveFn(variable.mPart1)?.(variable.mPart1, whole, meta) : { value: 1 };
		const right = variable.mPart2 ? variableResolveFn(variable.mPart2)?.(variable.mPart2, whole, meta) : { value: 2 };
		if (typeof left?.value !== 'number' || typeof right?.value !== 'number') {
			return;
		}

		const rv: IVariableValueResult<number> = {
			value: left.value * right.value,
			roundReplaced: left.roundReplaced || right.roundReplaced,
		};

		if (!meta.skipCalculatesFrom) {
			const leftHasCalcFrom = left.calculatesFrom?.length;
			const rightHasCalcFrom = right.calculatesFrom?.length;
			if (leftHasCalcFrom && !rightHasCalcFrom) {
				rv.calculatesFrom = left.calculatesFrom!;
				for (const part of rv.calculatesFrom) {
					multiplyCalculatePartValues(part, right.value);
				}
			} else if (!leftHasCalcFrom && rightHasCalcFrom) {
				rv.calculatesFrom = right.calculatesFrom!;
				for (const part of rv.calculatesFrom) {
					multiplyCalculatePartValues(part, left.value);
				}
			} else if (leftHasCalcFrom && rightHasCalcFrom) {
				const [nonConstPart, constPart] = right.calculatesFrom![0]!.stat === 'const' ? [left.calculatesFrom!, right.calculatesFrom!] : [right.calculatesFrom!, left.calculatesFrom!];
				rv.calculatesFrom = nonConstPart;
				const constValue = sumAndRemoveConstCalculateFromParts(constPart);
				for (const part of rv.calculatesFrom) {
					multiplyCalculatePartValues(part, constValue);
				}
			}
		}

		return rv;
	},
	EffectValueCalculationPart(variable: IGameVariablesByType['EffectValueCalculationPart'], whole, meta) {
		const rv: IVariableValueResult = {
			value: whole.effectAmount?.[variable.mEffectIndex - 1],
		};

		if (Array.isArray(rv.value)) {
			rv.allValues = rv.value as number[];
			rv.value = rv.value[(meta.variableValueParams as IChampionAbilityVariableParams).abilityLevel ?? 1];
		}

		return rv;
	},
	BuffCounterByNamedDataValueCalculationPart(variable: IGameVariablesByType['BuffCounterByNamedDataValueCalculationPart'], whole, meta) {
		const { mBuffName, mDataValue } = variable;
		const rv: IVariableValueResult = meta.skipCalculatesFrom
			? { value: whole.dataValues?.[mDataValue] }
			: {
					value: whole.dataValues?.[mDataValue],
					calculatesFrom: [],
				};

		meta.accessedVariables?.add(mDataValue);
		meta.accessedVariables?.add(mBuffName);

		if (Array.isArray(rv.value)) {
			if (rv.value.length === 2) {
				console.warn('[BuffCounterByNamedDataValueCalculationPart] suspiciously melee/ranged looking value having abilityLevel applied to it', { dataValue: whole.dataValues?.[mDataValue] }, variable);
			}
			rv.allValues = rv.value as number[];
			rv.value = rv.value[(meta.variableValueParams as IChampionAbilityVariableParams).abilityLevel ?? 1];
		}

		if (!meta.skipCalculatesFrom && typeof rv.value === 'number' && variable.mIconKey) {
			rv.calculatesFrom!.push({
				value: rv.value,
				isPercentage: true,
				iconKey: variable.mIconKey,
				overrideTag: variable.mScalingTagKey ?? fallbackOverrideTag,
			});
		}

		const buff = meta.variableValueFn(mBuffName, meta.variableValueParams);
		if (typeof buff.value === 'number') {
			if (typeof rv.value === 'number') {
				rv.value *= buff.value;
			} else if (rv.value) {
				rv.value = (rv.value as unknown as number[]).map((v) => v * (buff.value as number)) as unknown as number;
			}
		} else {
			rv.value = 0;
		}

		return rv;
	},
	BuffCounterByCoefficientCalculationPart(variable: IGameVariablesByType['BuffCounterByCoefficientCalculationPart'], _whole, meta) {
		const { mBuffName, mCoefficient } = variable;
		const rv: IVariableValueResult = meta.skipCalculatesFrom ? {} : { calculatesFrom: [] };

		meta.accessedVariables?.add(mBuffName);

		const buff = meta.variableValueFn(mBuffName, meta.variableValueParams);
		if (typeof buff.value === 'number') {
			rv.value = buff.value * mCoefficient;
		} else {
			rv.value = 0;
		}

		if (!meta.skipCalculatesFrom) {
			rv.calculatesFrom!.push({
				value: mCoefficient,
				isPercentage: true,
				iconKey: variable.mIconKey,
				overrideTag: variable.mScalingTagKey ?? fallbackOverrideTag,
			});
		}

		return rv;
	},
	GameCalculationConditional(variable: IGameVariablesByType['GameCalculationConditional'], whole, meta) {
		const conditional = variableResolveFn(variable.mConditionalCalculationRequirements)?.(variable.mConditionalCalculationRequirements, whole, meta);

		if (conditional?.value) {
			meta.accessedVariables?.add(variable.mConditionalGameCalculation);
			return meta.variableValueFn(variable.mConditionalGameCalculation, meta.variableValueParams);
		} else {
			meta.accessedVariables?.add(variable.mDefaultGameCalculation);
			return meta.variableValueFn(variable.mDefaultGameCalculation, meta.variableValueParams);
		}
	},
	HasBuffCastRequirement(variable: IGameVariablesByType['HasBuffCastRequirement'], _whole, meta) {
		meta.accessedVariables?.add(variable.mBuffName);
		return meta.variableValueFn(variable.mBuffName, meta.variableValueParams);
	},
	ClampSubPartsCalculationPart(variable: IGameVariablesByType['ClampSubPartsCalculationPart'], whole, meta) {
		const { mCeiling, mFloor } = variable;

		const rv = VARIABLE_CALCULATION_FNS.SumOfSubPartsCalculationPart(variable, whole, meta) as IVariableValueResult | undefined;

		if (typeof rv?.value === 'number') {
			if (mCeiling !== undefined) {
				rv.value = Math.min(mCeiling, rv.value);
			}
			if (mFloor !== undefined) {
				rv.value = Math.max(mFloor, rv.value);
			}
		}

		return rv;
	},
	'{f3cbe7b2}'(variable: IGameVariablesByType['{f3cbe7b2}'], _whole, meta) {
		meta.accessedVariables?.add(variable.mSpellCalculationKey);
		return meta.variableValueFn(variable.mSpellCalculationKey, meta.variableValueParams);
	},
} satisfies IHypotheticalVariableCalculationFns;

interface IVariableCalculationFnMeta {
	variableValueFn: (variable: string, params: any) => IVariableValueResult;
	variableValueParams: IItemVariableParams | IRuneVariableParams | IChampionAbilityVariableParams;
	isRanged?: boolean;
	accessedVariables?: Set<string>;
	skipCalculatesFrom?: boolean;
}

type IHypotheticalVariableCalculationFns = Record<string, (variable: any, whole: any, meta: IVariableCalculationFnMeta) => IVariableValueResult | undefined>;

interface IGameVariablesByType {
	ByCharLevelBreakpointsCalculationPart: {
		mLevel1Value?: number;
		mInitialBonusPerLevel?: number;
		mBreakpoints?: {
			mLevel: number;
			mAdditionalBonusAtThisLevel?: number;
			mBonusPerLevelAtAndAfter?: number;
		}[];
	};
	/** hashed `ByCharLevelBreakpointsCalculationPart` */
	'{4ce08984}': {
		/** mLevel1Value */
		'{91d404a5}': string;
		/** mInitialBonusPerLevel */
		'{bbd778a2}': string;
		/** hashed mBreakpoints */
		'{9823b29a}'?: IGameVariablesByType['{0333530c}'][];
	};
	/** hashed `ByCharLevelBreakpointsCalculationPart`.mBreakpoints[number] */
	'{0333530c}': {
		level: number;
		/** mAdditionalBonusAtThisLevel */
		'{ae9b464d}': string;
		/** mBonusPerLevelAtAndAfter */
		'{b0d8b2ac}': string;
	};
	NumberCalculationPart: {
		mNumber: number;
	};
	NamedDataValueCalculationPart: {
		mDataValue: string;
	};
	StatByCoefficientCalculationPart: IStatWithFormula & {
		mCoefficient: number;
	};
	StatByNamedDataValueCalculationPart: IStatWithFormula & {
		mDataValue: string;
	};
	AbilityResourceByCoefficientCalculationPart: IStatWithFormula & {
		mCoefficient?: number;
	};
	ByCharLevelInterpolationCalculationPart: {
		mStartValue: number;
		mEndValue: number;
		mScalePastDefaultMaxLevel?: boolean;
		mScaleByStatProgressionMultiplier?: boolean;
		__type: string;
	};
	/** hashed `ByCharLevelInterpolationCalculationPart` */
	'{ee18a47b}': {
		StartDataValue: string;
		EndDataValue: string;
	};
	ByCharLevelFormulaCalculationPart: {
		values: number[];
	};
	StatBySubPartCalculationPart: {
		mStat: number;
		mSubpart:
			| {
					mNumber: number;
			  }
			| IGameVariablesByType['ByCharLevelBreakpointsCalculationPart'];
	};
	SumOfSubPartsCalculationPart: {
		mSubparts: IGameVariablesByType[keyof IGameVariablesByType][];
	};
	ProductOfSubPartsCalculationPart: {
		mPart1: IGameVariablesByType[keyof IGameVariablesByType];
		mPart2: IGameVariablesByType[keyof IGameVariablesByType];
	};
	GameCalculationModified: {
		mModifiedGameCalculation: string;
		mMultiplier?: IMMultiplier;
	};
	EffectValueCalculationPart: {
		mEffectIndex: number;
	};
	/** base value + X per level, where the values point to `dataValues`. Irelia passive */
	'{b22609db}': {
		'{91d404a5}': string;
		'{b2cd0eb0}': string;
	};
	/** for stacks related thing, like Cho'Gath R but also Aphelios passive (qwe bonus stats) */
	BuffCounterByNamedDataValueCalculationPart: {
		/** ability variable's `calculate` should return a variable with the name of the value in this property */
		mBuffName: string;
		mDataValue: string;
		/** icon like `%i:asolStackIcon%` */
		mIconKey?: string;
		/** same as `BuffCounterByCoefficientCalculationPart.mScalingTagKey` */
		mScalingTagKey?: string;
	};
	/** same as `BuffCounterByNamedDataValueCalculationPart` but by coefficient */
	BuffCounterByCoefficientCalculationPart: {
		/** ability variable's `calculate` should return a variable with the name of the value in this property */
		mBuffName: string;
		mCoefficient: number;
		/** icon like `%i:sennaScalingIcon%` */
		mIconKey?: string;
		/** seems to be custom styles applied to the calculates from part, like `font color='#0bf7de'` */
		mScalingTagKey?: string;
	};
	GameCalculationConditional: {
		mDefaultGameCalculation: string;
		mConditionalGameCalculation: string;
		mConditionalCalculationRequirements: IGameVariablesByType['HasBuffCastRequirement'];
	};
	HasBuffCastRequirement: {
		mBuffName: string;
	};
	ClampSubPartsCalculationPart: {
		mCeiling?: number;
		mFloor?: number;
		mSubparts: IGameVariablesByType['SumOfSubPartsCalculationPart']['mSubparts'];
	};
	/** seems to be just a reference to another variable */
	'{f3cbe7b2}': {
		mSpellCalculationKey: string;
	};
}

type IMMultiplier = IGameVariablesByType['NumberCalculationPart'] & IGameVariablesByType['NamedDataValueCalculationPart'] & IGameVariablesByType['ProductOfSubPartsCalculationPart'] & IGameVariablesByType['SumOfSubPartsCalculationPart'];

export function variableResolveFn(variable: any): IHypotheticalVariableCalculationFns[keyof IHypotheticalVariableCalculationFns] | undefined {
	if (!variable) {
		console.error('[variableResolveFn] got no variable');
		return;
	}

	if ('__type' in variable && variable.__type in VARIABLE_CALCULATION_FNS) {
		return VARIABLE_CALCULATION_FNS[variable.__type as keyof typeof VARIABLE_CALCULATION_FNS];
	} else if ('mFormulaParts' in variable) {
		return VARIABLE_CALCULATION_FNS.mFormulaParts;
	}

	console.warn('[variableResolveFn] unknown variable type', variable);
}

/** info in `MSTAT_TO_NAMED_STAT` and `resolveMStatWithFormula` */
interface IStatWithFormula {
	mStat: number;
	mStatFormula?: number;
}

/** calculations data sometimes has fields with `mStat: number`, which from what I can tell is supposed to be a champion's stat. This is a map of known numbers to their corresponding stats, supposed to be used with */
const MSTAT_TO_NAMED_STAT = {
	1: 'armor',
	2: 'attackDamage',
	4: 'bonusAttackSpeedPercent',
	6: 'magicResist',
	7: 'moveSpeed',
	8: 'critChance',
	9: 'critDamageMultiplier',
	10: 'abilityHaste',
	12: 'hp',
	18: 'lifeSteal',
	29: 'lethality',
} satisfies Record<number, IChampionStatName>;

function mStatFormulaStatKey(stat: IStatWithFormula): ICalculatesFromPart['type'] {
	if (stat.mStatFormula === 1) {
		return 'baseOnLevel';
	} else if (stat.mStatFormula === 2) {
		return 'bonus';
	} else if (stat.mStatFormula === undefined) {
		return 'total';
	}
}

/** used for resolving variables of type `IStatWithFormula`, which basically are supposed to be various kinds (like base, bonus, total, determined by `mStatFormula`) of champion's stats (determined by `mStat`) */
function resolveMStatWithFormula(
	stat: IStatWithFormula,
	stats?: IStatsCalculationResult,
):
	| {
			value: number;
			stat: IChampionStatName;
			type: NonNullable<ICalculatesFromPart['type']>;
	  }
	| undefined {
	const statsKey = mStatFormulaStatKey(stat);
	const targetStat = stat.mStat ? MSTAT_TO_NAMED_STAT[stat.mStat as keyof typeof MSTAT_TO_NAMED_STAT] : 'abilityPower';
	/* resolved to 0 if `stats` are undefined because "known" (in this case ones with handled `mStatFormula` and which `mStat` is handled in `MSTAT_TO_NAMED_STAT`) variables must be resolved to something, even if to an incorrect/placeholder value, to not be marked as unknown in `updateData` */
	if (statsKey && targetStat) {
		/* mStat 10 is CooldownMod (-CDR = -AH / (100 + AH)), used by Jhin E's AmmoRechargeRateTooltip */
		const value = stats ? (stat.mStat === 10 ? -cooldownReductionPercentageFromHaste(stats[statsKey][targetStat]) / 100 : stats[statsKey][targetStat]) : 0;
		/*
		 * some vars use crit damage multiplier as a value multiplier which would make them show up as `0` in result tooltips, which do not pass a damage source = multiplier is 0
		 * this does mean that the extended equals for a variable (what it scales with) will be different between scoreboard item hover and results hover but it shouldn't matter too much, as long as they shown value in column is correct
		 * forgot why but this below was added at some point and used instead of just `value`. can't find exactly what it was for and it broke ashe passive extended equals
		 * value: targetStat === 'critDamageMultiplier' ? value || 2 : value,
		 */
		return {
			value,
			stat: targetStat,
			type: statsKey,
		};
	}
	return undefined;
}

function resolveMMultiplier(variable: IMMultiplier, whole: any, meta: IVariableCalculationFnMeta): number | undefined {
	const rv = variableResolveFn(variable)?.(variable, whole, meta)?.value as number;
	/* there could be a better way */
	return rv === 0.66667 ? 2 / 3 : rv === 0.33334 ? 1 / 3 : rv;
}

/* try my best to collapse multiple calculatesFrom parts into a single, non const one if detected. Based on Mikael's AmountToHeal and Vladimir's variables */
function sumAndRemoveConstCalculateFromParts(calculatesFrom: ICalculatesFromPart[]): number {
	let constValue = 0;
	for (let i = calculatesFrom.length - 1; i >= 0; i--) {
		const part = calculatesFrom[i]!;
		if (part.stat !== 'const') {
			continue;
		}
		if (typeof part.value === 'number') {
			constValue += part.value;
		} else {
			console.warn('[sumAndRemoveConstCalculateFromParts] const part value not a number', part);
		}
		calculatesFrom.splice(i, 1);
	}
	return constValue;
}

function resolveDynamicValue(
	/** something to identify the value being resolved by, like `item.name` */
	targetId: string,
	variableName: string,
	dynamicValue: Exclude<IVariableCalculateResult, undefined>,
	rv: IVariableValueResult,
	isRanged?: IBaseVariableParams['isRanged'],
): void {
	if (typeof dynamicValue !== 'object') {
		rv.value = dynamicValue;
		return;
	}
	if (Array.isArray(dynamicValue)) {
		if (isRanged === undefined) {
			rv.isMeleeRanged = true;
			if (Array.isArray(dynamicValue[0].value) || Array.isArray(dynamicValue[1].value)) {
				console.error('[resolveDynamicValue] dynamic variable got nested melee/ranged values', targetId, variableName, dynamicValue);
			} else {
				rv.value = [dynamicValue[0].value, dynamicValue[1].value];
				if (dynamicValue[0].calculatesFrom?.length || dynamicValue[1].calculatesFrom?.length) {
					if (dynamicValue[0].calculatesFrom?.length === dynamicValue[1].calculatesFrom?.length) {
						addCalculatesFrom((rv.calculatesFrom ??= []), dynamicValue[0].calculatesFrom!, dynamicValue[1].calculatesFrom!);
					} else {
						console.warn('[resolveDynamicValue] detected dynamic melee/ranged variable but got different calculatesFrom lengths', targetId, variableName, dynamicValue[0], dynamicValue[1]);
					}
				}
			}
		} else if (isRanged) {
			rv.isMeleeRanged = 1;
			rv.value = dynamicValue[1].value;
			if (dynamicValue[1].calculatesFrom?.length) {
				addCalculatesFrom((rv.calculatesFrom ??= []), dynamicValue[1].calculatesFrom);
			}
		} else {
			rv.isMeleeRanged = 0;
			rv.value = dynamicValue[0].value;
			if (dynamicValue[0].calculatesFrom?.length) {
				addCalculatesFrom((rv.calculatesFrom ??= []), dynamicValue[0].calculatesFrom);
			}
		}
	} else if (Array.isArray(dynamicValue.value)) {
		if (dynamicValue.calculatesFrom?.length) {
			addCalculatesFrom((rv.calculatesFrom ??= []), dynamicValue.calculatesFrom);
		}
		if (isRanged === undefined) {
			rv.isMeleeRanged = true;
			rv.value = dynamicValue.value;
		} else if (isRanged) {
			rv.isMeleeRanged = 1;
			rv.value = dynamicValue.value[1];
		} else {
			rv.isMeleeRanged = 0;
			rv.value = dynamicValue.value[0];
		}
	} else {
		for (const key in dynamicValue) {
			if (key === 'calculatesFrom') {
				if (dynamicValue.calculatesFrom?.length) {
					addCalculatesFrom((rv.calculatesFrom ??= []), dynamicValue.calculatesFrom);
				}
			} else if (key !== 'meta') {
				(rv as any)[key] = dynamicValue[key as keyof typeof dynamicValue];
			}
		}
	}
}
