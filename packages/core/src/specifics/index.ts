import { CONSTS } from '@lolcalc/data';
import type { IChampionId, IDragonName } from '@lolcalc/data/types';
import type { EffectObjectName, IChampionStatName, IVariableModifyMeta, TItemNameToId } from '@lolcalc/shared';
import { ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import type { WritableComputedRef } from 'vue';
import { calculateModifiedDamage } from '../calculate/damage.ts';
import type { DamageSource, ICalculateChampionStatsHookSource } from '../DamageSource';
import type { IChampionAbilityId, IDragonAbilityId, IEffectAbilityId, IGameAbilityId, IItemAbilityId } from '../GameAbilityId';
import type { IDynamicVariables, IGameVariableType, IGameVariableValueParameters, IVariableMeta } from '../variables/game.ts';
import type { IChampionAbilityVariantSpecific, IChampionInternalDataMap } from './champion';
import type { TDragonSpecifics } from './dragon.ts';
import type { IEffectSpecific, TEffectSpecifics } from './effect';
import type { TItemSpecifics } from './item';

export const HOOK_PRIORITIES = {
	preItemTotal: {
		/** before riftmaker & bloodmail */
		Pyke: 5,
		[ITEM_NAME_TO_ID.guinsoo]: 10,
		/** after pyke */
		[ITEM_NAME_TO_ID.overlordsBloodmail]: 10,
		/** after pyke */
		[ITEM_NAME_TO_ID.riftmaker]: 20,
	},
	postItemTotal: {
		/** before rabadon & blackfire torch */
		Ornn: 1,
		[ITEM_NAME_TO_ID.rabadon]: 10,
		[ITEM_NAME_TO_ID.blackfireTorch]: 10,
		/** after rabadon & blackfire torch, for riftmaker -> rabadon adaptive force check */
		Belveth: 15,
	},
	preBonus: {
		/** before riftmaker & bloodmail */
		Pyke: 1,
		[ITEM_NAME_TO_ID.overlordsBloodmail]: 20,
		/** must be after riftmaker and archangel/seraph, which will be the default `0` */
		[ITEM_NAME_TO_ID.rabadon]: 10,
		/** must be after riftmaker and archangel/seraph, which will be the default `0` */
		[ITEM_NAME_TO_ID.blackfireTorch]: 10,
		/** before rabadon & blackfire torch, after pyke/ornn */
		[ITEM_NAME_TO_ID.riftmaker]: 8,
	},
	onTotalPreMultipliers: {
		cleanse: -1,
		/** after jak'sho (default 0) and before rabadon & blackfire torch */
		Ornn: 1,
		/** must be before rabadon and blackfire torch */
		[ITEM_NAME_TO_ID.swiftmarch]: 10,
		[ITEM_NAME_TO_ID.rabadon]: 20,
		[ITEM_NAME_TO_ID.blackfireTorch]: 20,
	},
	postTotal: {
		Ryze: 1,
		Rammus: 1,
		Hecarim: 1,
		Vladimir: 1,
		Jhin: 1,
		/** needs total hp */
		Olaf: 1,
		Zaahen: 1,
		/** needs total hp */
		Garen: 1,
		/** needs total hp */
		MonkeyKing: 1,
		/** needs total hp */
		Sett: 1,
		/** needs total hp */
		Kled: 1,
		/** needs total ap */
		Volibear: 1,
		/** needs total ap */
		XinZhao: 1,
		/** needs total hp, must be before immortal path */
		DrMundo: 1,
		/** after bloodmail, before endless hunger */
		Rengar: 16,
		/** needs bonus hp */
		Briar: 100,
		/** before bloodmail, needs ap & ad */
		Belveth: 14,
		/** after bloodmail, needs bonus ad */
		Jayce: 16,
		/** must be after champion passives that affect AD like Rammus/Hecarim */
		[ITEM_NAME_TO_ID.overlordsBloodmail]: 15,
		/** must be after bloodmail */
		[ITEM_NAME_TO_ID.endlessHunger]: 20,
		/** must be last, needs final total hp */
		[ITEM_NAME_TO_ID.immortalPath]: 100,
		/** needs final bonus mana (after Ryze passive) */
		[ITEM_NAME_TO_ID.actualizer]: 100,
		/** not used in calculations, just for keeping track of things to display them/use in other computeds */
		recordKeeping: 999,
	},
} satisfies Partial<Record<keyof ICalculateChampionStatsHookSource, Partial<Record<IChampionId | (string & {}), number>>>>;

type TLookup<Obj, K> = K extends keyof Obj ? Obj[K] : never;
type TExtractSetupData<Specific> = Specific extends { setupData: (...args: any) => any } ? ReturnType<Specific['setupData']> : never;
type TExtractEffectData<Specific> = Specific extends IEffectSpecific<infer U> ? U : never;

export type IGameAbilitySpecific<T extends IGameAbilityId> = T extends IChampionAbilityId
	? IChampionAbilityVariantSpecific<T['id']>
	: T extends IEffectAbilityId
		? TLookup<TEffectSpecifics, T['id']>
		: T extends IDragonAbilityId
			? TLookup<TLookup<TDragonSpecifics, T['id']>, T['subtype']>
			: T extends IItemAbilityId
				? TLookup<TItemSpecifics, T['id']>
				: never;

export type IGameAbilityData<T extends IGameAbilityId> = T extends IChampionAbilityId
	? IInternalDataOf<T['id']>
	: T extends IEffectAbilityId
		? IEffectDataOf<T['id']>
		: T extends IDragonAbilityId
			? IInternalDragonDataOf<T['id'], T['subtype']>
			: T extends IItemAbilityId
				? IInternalItemDataById<T['id']>
				: never;

export type IInternalDataOf<Id extends IChampionId> = TLookup<IChampionInternalDataMap, Id>;

type IInternalItemDataById<Id extends string> = TExtractSetupData<TLookup<TItemSpecifics, Id>>;

export type IInternalItemDataOf<K extends keyof TItemNameToId> = K extends any ? IInternalItemDataById<TItemNameToId[K]> : never;

export type IEffectDataOf<T extends EffectObjectName> = [EffectObjectName] extends [T] ? (number | undefined)[] : TExtractEffectData<TLookup<TEffectSpecifics, T>>;

export type IInternalDragonDataOf<Dragon extends IDragonName, Subtype extends 'stack' | 'soul'> = TExtractSetupData<TLookup<TLookup<TDragonSpecifics, Dragon>, Subtype>>;

export interface ICalculatesFromPart {
	stat?: 'const' | 'level' | Exclude<IChampionStatName, 'slowResist'>;
	/** technically `base` is not the actual `stats.base` but some items, like dawncore, show "x% base", by which it means "item" so when it's set to `base`, that will be appended to the value */
	type?: 'base' | 'baseOnLevel' | 'bonus' | 'total';
	/** when array, expected to be for melee/ranged values */
	value: number | { min: number; max: number } | [number, number] | [{ min: number; max: number }, { min: number; max: number }];
	isPercentage?: boolean;
	/** custom icon to be used instead of the `stat` one */
	iconKey?: string;
	/** html tag and attributes to be used instead of a tag, like `font color="#ff00ff"` */
	overrideTag?: string;
}

export interface IVariableValueResult<T = IConcreteVariableValue | [IConcreteVariableValue | undefined, IConcreteVariableValue | undefined]> {
	/** if not found, `undefined`. Otherwise a `number` if value is the same regardless of range or `[number, number]` for melee and ranged champions respectively */
	value?: T;
	/**
	 * if `true`, the variable is different for melee and ranged champions and the calculation target's range is unknown
	 * if `0`, same as `true` except the target is melee
	 * if `1`, same as `true` except the target is ranged
	 */
	isMeleeRanged?: true | 0 | 1;
	/** the variable name stripped of any dot path (`AdditionalUltAH.0` -> `AdditionalUltAH`) or `undefined` if same as provided */
	actualVariableName?: string;
	/** all values the variable lists, like champion Q levels 0-6 */
	allValues?: number[] | null;
	meta?: IVariableMeta;
	/**
	 * usually when value was calculated in some way and might have floating points that should be rounded in description
	 * if `number`, assumed to be `roundVariable`'s `precision` parameter
	 */
	roundReplaced?: boolean | number;
	isPercentage?: boolean;
	multiplier?: number;
	/** whether `ISpecificVariables.uninteresting` includes it */
	isUninteresting?: boolean;
	/** components the variable was calculated from, used for creating `extendedEquals` */
	calculatesFrom?: ICalculatesFromPart[];
	isDynamic?: boolean;
}

type IConcreteVariableValue = string | number;

export type IVariableCalculateResult = IConcreteVariableValue | undefined | IVariableValueResult | [IVariableValueResult, IVariableValueResult];

type IVariableInputValueResult = Omit<IVariableValueResult, 'value' | 'calculatesFrom'> & {
	value?: IConcreteVariableValue | readonly [IConcreteVariableValue | undefined, IConcreteVariableValue | undefined];
	calculatesFrom?: readonly ICalculatesFromPart[];
};

export type IVariableCalculateInputResult = IConcreteVariableValue | undefined | IVariableInputValueResult | readonly [IVariableInputValueResult, IVariableInputValueResult];

/** the related calculations and meta of a game specific's (item/champion/rune/...) variables */
export interface ISpecificVariables {
	/**
	 * record containing possible dynamic values for an ability variable (all values the variable is expected to resolve to)
	 * used for stringtable variables like `{{ Spell_ApheliosQ_Tooltip_@f3@ }}`
	 * but also for reporting unresolved description variables (if not found during `updateData`, will be reported as unknown)
	 * the values here are used to generate `default` values (with `defineVariables`) and they must be calculated in `calculate`
	 *
	 * if empty `[]`, variable is used like `&lt;scaleAP&gt;Ability Power by \@APAmp*100\@%&lt;/scaleAP&gt;`
	 *
	 * if not empty, it's either used for resolving a stringtable variable like `{{ game_spell_Kayn_Q_main_@f1@ }}` or the specified values should be displayed in the replaced description instead of the default `0`, for example `f6: [ITEMS_BY_NAME.bloodsong?.dataValues.StealthWardCap]`
	 */
	known?: Record<string, (number | string)[]>;
	/**
	 * the first value of each `known` variable, computed from `known` by the `defineVariables` function
	 * used for game descriptions created without damage source like the ones for effects or in results
	 * if `known` is empty `[]`, the value will be `0`
	 * if variable is named `lolcalcChampRange`, value will be `[value[0] ?? 0, value[1] ?? 0]` so it's detected as a melee/ranged variable in `replaceGameVariables`
	 */
	default?: Record<string, Pick<IVariableValueResult, 'value'>>;
	/**
	 * defaults generated strictly from `staticKnown` (variables without a `calculate` callback)
	 * cloned and merged underneath `calculate()` results in `calculateDynamicVariables`
	 */
	staticDefault?: Record<string, Pick<IVariableValueResult, 'value'>>;
	/**
	 * calculate any dynamic variables used in the ability's description
	 *
	 * note that while variables can rely on already calculated stats like `damageSource.stats.value.variables.manaMuraAwe`, they should still fallback to actual calculation since these variables on stats are only calculated when the damage source actually has that item. When the item is hovered in item shop, before being bought, the values need to be calculated from scratch
	 *
	 * @example
	 * ```ts
	 * calculate(self) {
	 *   return {
	 *     f1: {
	 *       value: self.stats.value.variables.riftmakerVoidInfusion
	 *         ?? (self.stats.value.bonus.hp * ITEMS_BY_NAME.riftmaker.dataValues.HealthToAPConversionPercent),
	 *     }
	 *   }
	 * }
	 * ```
	 */
	calculate?: (self: DamageSource<any>, damageTarget?: DamageSource) => Record<string, IVariableCalculateResult>;
	/** any dynamic variables' meta information like icon of the stat they scale from. */
	meta?: Record<string, IVariableMeta<any>>;
	/** variables listed here won't be shown in results, as well as have their actual values resolved regardless of the `replaceWithName` option of `replaceGameVariables` */
	uninteresting?: string[];
}

/** `ISpecificVariables` carrying a contravariant phantom marker for contextual return-type inference in `defineVariables` */
export interface ISpecificVariablesTyped<DetectedVariables extends string = string, Id extends IChampionId | undefined = undefined, VarType extends IGameVariableType = IGameVariableType> extends ISpecificVariables {
	/** @internal phantom carrier for contextual return-type inference; never present at runtime */
	readonly __types?: (detected: DetectedVariables, id: Id, variableType: VarType) => void;
}

export type ISpecificVariablesInput<
	DetectedVariables extends string = string,
	KnownKeys extends string = never,
	StaticKnownKeys extends string = never,
	CalcReturn extends Record<string, IVariableCalculateInputResult> = Record<never, IVariableCalculateInputResult>,
	Id extends IChampionId | undefined = undefined,
	VarType extends IGameVariableType = IGameVariableType,
> = {
	known?: Record<KnownKeys, (number | string | undefined)[]> & Partial<Record<NoInfer<DetectedVariables>, (number | string | undefined)[]>>;
	staticKnown?: Record<StaticKnownKeys, (number | string | undefined)[]>;
	calculate?: (
		self: DamageSource<NoInfer<Id>>,
		damageTarget?: DamageSource,
	) => CalcReturn &
		Partial<Record<NoInfer<DetectedVariables>, IVariableCalculateInputResult>> &
		Record<Exclude<NoInfer<KnownKeys>, NoInfer<DetectedVariables>>, IVariableCalculateInputResult> & {
			[K in Exclude<keyof NoInfer<CalcReturn>, NoInfer<DetectedVariables> | NoInfer<KnownKeys>>]: never;
		};
	meta?: Partial<Record<NoInfer<DetectedVariables> | NoInfer<KnownKeys> | NoInfer<StaticKnownKeys>, IVariableMeta<IGameVariableValueParameters[NoInfer<VarType>]> | VariableType>>;
	// TODO 'Cooldown' to be resolved in the future
	uninteresting?: (NoInfer<DetectedVariables> | NoInfer<KnownKeys> | NoInfer<StaticKnownKeys> | 'Cooldown')[];
} & ([Exclude<NoInfer<KnownKeys>, NoInfer<DetectedVariables>>] extends [never] ? unknown : { calculate: object });

function buildVariableDefaults(entries: Record<string, (number | string | undefined)[]>): Record<string, Pick<IVariableValueResult, 'value'>> {
	return Object.fromEntries(
		Object.entries(entries).map(([key, value]) => [
			key,
			{
				value: key === 'lolcalcChampRange' ? [(value as number[])[0] ?? 0, (value as number[])[1] ?? 0] : ((value as (string | number)[])[0] ?? 0),
			},
		]),
	);
}

export function defineVariables<
	DetectedVariables extends string = string,
	Id extends IChampionId | undefined = undefined,
	U extends IGameVariableType = IGameVariableType,
	KnownKeys extends string = never,
	StaticKnownKeys extends string = never,
	const CalcReturn extends Record<string, IVariableCalculateInputResult> = Record<never, IVariableCalculateInputResult>,
>(config: ISpecificVariablesInput<DetectedVariables, KnownKeys, StaticKnownKeys, CalcReturn, Id, U>): ISpecificVariablesTyped<DetectedVariables, Id, U> {
	const mergedKnown = config.staticKnown || config.known ? { ...config.staticKnown, ...config.known } : undefined;
	let meta: Record<string, IVariableMeta<any>> | undefined;
	if (config.meta) {
		meta = {};
		const rawMeta = config.meta as Record<string, IVariableMeta<any> | VariableType | undefined>;
		for (const key in rawMeta) {
			const entry = rawMeta[key];
			if (entry !== undefined) {
				meta[key] = typeof entry === 'string' ? { type: entry } : entry;
			}
		}
	}
	return Object.assign(config as ISpecificVariablesTyped<DetectedVariables, Id, U>, {
		known: mergedKnown as Record<string, (number | string)[]> | undefined,
		default: mergedKnown && buildVariableDefaults(mergedKnown),
		staticDefault: config.staticKnown && buildVariableDefaults(config.staticKnown),
		...(meta && { meta }),
	});
}

export function calculateDynamicVariables(self: DamageSource, damageTarget?: DamageSource, config?: ISpecificVariables): IDynamicVariables | undefined {
	if (!config) {
		return undefined;
	}
	const calculated = config.calculate?.(self, damageTarget);
	let values: IDynamicVariables['values'];
	if (config.staticDefault) {
		values = {};
		for (const key in config.staticDefault) {
			const entry = config.staticDefault[key]!;
			values[key] = { value: Array.isArray(entry.value) ? [...entry.value] : entry.value };
		}
		if (calculated) {
			Object.assign(values, calculated);
		}
	} else {
		values = calculated;
	}
	return {
		values,
		meta: config.meta,
		uninteresting: config.uninteresting,
	};
}

/* `known` array values are used during `updateData` to find all used stringtable variables, while here they have to be resolved so that they can be used for descriptions without underlying damage source, like champion's ability effect */
export function specificKnownVariables(config?: ISpecificVariables): IDynamicVariables | undefined {
	return (
		config && {
			values: config.default,
			meta: config.meta,
			uninteresting: config.uninteresting,
		}
	);
}

interface IGlobalModifyVariableFunction {
	(value: number, meta: IVariableModifyMeta, self: DamageSource, damageTarget?: DamageSource): number;
}

function calculateModifiedHealShield(value: number, kind: 'heal' | 'shield', self: DamageSource, meta: IVariableModifyMeta): number {
	const mults = self?.stats.value.variables.healShieldMults;
	if (meta.source === 'custom') {
		return value * (mults?.incoming[kind] ?? 1);
	}
	return value * (1 + (self?.stats.value.total.healShieldPower ?? 0)) * (mults?.self[kind] ?? 1);
}

export const GLOBAL_MODIFY_VARIABLE_FNS: Partial<Record<VariableType, IGlobalModifyVariableFunction>> = {
	[VariableType.affectedByTenacity]: (value, _meta, _self, damageTarget) => Math.max(CONSTS.minCCDuration, value * (1 - (damageTarget?.stats.value.total.tenacity ?? 0))),
	[VariableType.affectedBySlowResist]: (value, _meta, _self, damageTarget) => value * (1 - (damageTarget?.stats.value.total.slowResist ?? 0)),
	[VariableType.heal]: (value, meta, self) => calculateModifiedHealShield(value, 'heal', self, meta),
	[VariableType.shield]: (value, meta, self) => calculateModifiedHealShield(value, 'shield', self, meta),
	[VariableType.magicShield]: (value, meta, self) => calculateModifiedHealShield(value, 'shield', self, meta),
	[VariableType.magic]: (value, meta, self, damageTarget) => calculateModifiedDamage(value, VariableType.magic, self, damageTarget, meta),
	[VariableType.physical]: (value, meta, self, damageTarget) => calculateModifiedDamage(value, VariableType.physical, self, damageTarget, meta),
	[VariableType.true]: (value, meta, self, damageTarget) => calculateModifiedDamage(value, VariableType.true, self, damageTarget, meta),
	[VariableType.adaptive]: (value, meta, self, damageTarget) => calculateModifiedDamage(value, VariableType.adaptive, self, damageTarget, meta),
};

export const GLOBAL_MODIFY_VARIABLE_FNS_ENTRIES = Object.entries(GLOBAL_MODIFY_VARIABLE_FNS) as [VariableType, IGlobalModifyVariableFunction][];

export interface IEffectControlsProps<Data extends (number | undefined)[] = [number], T extends IChampionId | undefined = any> {
	/** if not present, will always be treated as true. Must return `1` or `0` if returning a number, otherwise boolean extra doesn't properly update */
	model?: (self: DamageSource<T>) => WritableComputedRef<boolean | number | undefined>;
	/** @param isSourceChange {bool} indicates whether the refresh was triggered by the source change or refresh button */
	refresh: (self: DamageSource<T>, isSourceChange: boolean) => void;
	currentlySnapshot: (effectData: Data | undefined, self: DamageSource<T>) => string | undefined;
}

export interface ISelectEffectSourceProps {
	invalidMessage: (source: DamageSource) => string | undefined;
}

export interface IExtraOnValueUpdate {
	(value: number | undefined, self: DamageSource): void;
}

export interface IDeriveProgressFn<Maybe extends boolean = false, T extends IChampionId | undefined = undefined> {
	(value: number, self: Maybe extends false ? DamageSource<T> : DamageSource<T> | undefined): number;
}

export interface IExtraInactiveFn {
	(self: DamageSource): boolean | undefined;
}

export type IAbilityImgIndexGetter<V, Id extends IChampionId | undefined = undefined> = [getValue: (self: DamageSource<Id>) => V, getIndex: (value: V) => number];

export function applyModifyVarFns(value: number, damageSource: DamageSource, type: VariableType, modifyMeta: IVariableModifyMeta = {}): number {
	return damageSource.modifyVariableFunctions.value[type]?.reduce((acc, modify) => modify(acc, modifyMeta) as number, value) ?? value;
}
