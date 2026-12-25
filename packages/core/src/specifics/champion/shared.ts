import type { DamageSource, ICalculateChampionStatsHookSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type { IChampionAbilityVariableParams, IDynamicVariables } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import { CONSTS, STAT_ICON } from '@lolcalc/data';
import type { IChampion, IChampionId } from '@lolcalc/data/types';
import type { EffectObjectName, IChampionAbilityKey, IChampionStats, IStatsCalculationDebuffs, IStatsCalculationPipeline, IStatsCalculationResult, IStatsCalculationVariables } from '@lolcalc/shared';
import { VariableType } from '@lolcalc/shared';
import { clamp, roundNumber } from '@lolcalc/shared/utils.ts';
import { computed } from 'vue';
import type { DetectChampionVariables } from '../../types.ts';
import type { IChampionInternalDataMap } from '../champion.ts';
import type { ICalculatesFromPart, IEffectControlsProps, ISpecificVariables, ISpecificVariablesInput, IVariableCalculateInputResult } from '../index.ts';
import { defineVariables } from '../index.ts';

/** wrapper around `defineVariables` for types on champion specific's variables */
export function defineChampionVariables<Id extends IChampionId, T = never, AbilityKey extends IChampionAbilityKey = IChampionAbilityKey, ExtraDetected extends string = never>() {
	return function <KnownKeys extends string = never, StaticKnownKeys extends string = never, const CalcReturn extends Record<string, IVariableCalculateInputResult> = Record<never, IVariableCalculateInputResult>>(
		config: ISpecificVariablesInput<DetectChampionVariables<T, AbilityKey> | ExtraDetected, KnownKeys, StaticKnownKeys, CalcReturn, Id, 'championAbility'>,
	): ISpecificVariables {
		return defineVariables<DetectChampionVariables<T, AbilityKey> | ExtraDetected, Id, 'championAbility', KnownKeys, StaticKnownKeys, CalcReturn>(config);
	};
}

export { cooldownReductionPercentageFromHaste } from '../../calculate/util.ts';

export type IReadAbilityVarOptions = {
	variantIndex?: number;
	abilityLevel?: number;
	forceAbilityLevel?: boolean;
	allAbilitiesVariants?: IChampionAbilityVariableParams['allAbilitiesVariants'];
	dynamicVariables?: IDynamicVariables;
} & (
	| {
			damageSource?: DamageSource;
			level?: never;
			stats?: never;
	  }
	| {
			damageSource?: never;
			level?: number;
			stats?: {
				total?: Partial<IChampionStats>;
				bonus?: Partial<IChampionStats>;
				base?: Partial<IChampionStats>;
			};
	  }
);

export function readAbilityVar(source: DamageSource | IChampion, abilityKey: IChampionAbilityKey, variable: string, options?: IReadAbilityVarOptions): number | undefined {
	const isChampion = 'abilities' in source;
	const champion = isChampion ? source : source.champion.value!;
	const abilityVariant = champion.abilities[abilityKey].variants[options?.variantIndex ?? 0]!;
	const usePartialSource = options?.level !== undefined || options?.stats !== undefined;
	const damageSource = usePartialSource
		? ({
				...(options.level !== undefined && { level: { value: options.level } }),
				...(options.stats !== undefined && { stats: { value: options.stats } }),
			} as DamageSource)
		: (options?.damageSource ?? (isChampion ? undefined : source));
	const result = championAbilityVariableValue(variable, {
		abilityKey,
		abilityVariant,
		abilityLevel: options?.abilityLevel ?? (!isChampion && abilityKey !== 'passive' && usePartialSource ? source.abilityLevels?.value?.[abilityKey] : undefined),
		forceAbilityLevel: options?.forceAbilityLevel,
		allAbilitiesVariants: options?.allAbilitiesVariants ?? (!isChampion ? source.allAbilityVariants?.value : options?.damageSource?.allAbilityVariants?.value),
		dynamicVariables: options?.dynamicVariables,
		damageSource,
		skipCalculatesFrom: true,
	});
	if (typeof result.value === 'number') {
		return result.value;
	}
	console.warn(`[CHAMPION_SPECIFICS ${champion.id}] failed to calculate ${abilityKey}.${variable}`, result);
	return undefined;
}

export function clampInt(value: number | undefined, max: number, fallback = 0, min = 0): number {
	return clamp(min, Math.round(value ?? fallback), max);
}

export function nonNegInt(value: number | undefined, fallback = 0): number {
	return Math.max(0, Math.round(value ?? fallback));
}

export function snapshotStat(value: number | undefined): number | undefined {
	return value !== undefined ? Math.max(0, value) : undefined;
}

type TAbilityDataValueKeys<T, AbilityKey extends IChampionAbilityKey> = T extends { abilities: Record<AbilityKey, { variants: readonly (infer V)[] }> } ? (V extends { dataValues: infer DV } ? keyof DV & string : never) : string;

export function dataValueMaxStacks<Id extends IChampionId, T, AbilityKey extends IChampionAbilityKey = 'passive'>(abilityKey: AbilityKey, dataValueKey: TAbilityDataValueKeys<T, AbilityKey>, multiplier = 1, fallback = 0) {
	return function (source: DamageSource<Id> | IChampion): number {
		const champion = 'abilities' in source ? source : source.champion.value;
		const raw = (champion?.abilities[abilityKey].variants[0]?.dataValues as Record<string, number[]> | undefined)?.[dataValueKey]?.[1];
		return raw !== undefined ? raw * multiplier : fallback;
	};
}

type TSnapshotKeys<Id extends keyof IChampionInternalDataMap> = {
	[K in keyof IChampionInternalDataMap[Id]]-?: undefined extends IChampionInternalDataMap[Id][K] ? (NonNullable<IChampionInternalDataMap[Id][K]> extends number ? K : never) : never;
}[keyof IChampionInternalDataMap[Id]];

export function apSnapshotControls<Id extends keyof IChampionInternalDataMap>(key: TSnapshotKeys<Id>, clearEffect?: EffectObjectName): IEffectControlsProps<[], Id> {
	return {
		model: (self) => {
			const data = self.internalData.value as Partial<Record<TSnapshotKeys<Id>, number>>;
			return computed({
				get() {
					return data[key] === undefined ? 0 : 1;
				},
				set(value) {
					if (value) {
						data[key] = self.stats.value.total.abilityPower;
						if (clearEffect) {
							const effect = self.getEffect(clearEffect)?.[0];
							if (effect) {
								effect.data.value[0] = 0;
							}
						}
					} else {
						data[key] = undefined;
					}
				},
			});
		},
		refresh(self) {
			if (clearEffect) {
				const effect = self.getEffect(clearEffect)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
			}
			(self.internalData.value as Partial<Record<TSnapshotKeys<Id>, number>>)[key] = self.stats.value.total.abilityPower;
		},
		currentlySnapshot(_effectData, self) {
			const snap = (self.internalData.value as Partial<Record<TSnapshotKeys<Id>, number>>)[key];
			return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(snap === undefined ? self.stats.value.total.abilityPower : snap, 3)}</scaleap>`;
		},
	};
}

export function applyPostTotalAttackSpeed(
	bonusASPercent: number,
	stats: {
		baseOnLevelStats: IStatsCalculationResult['baseOnLevel'];
		championPassiveStats: IStatsCalculationResult['championPassive'];
		bonusStats: IStatsCalculationResult['bonus'];
		totalPreMultipliersStats: IStatsCalculationResult['totalPreMultipliers'];
		totalStats: IStatsCalculationResult['total'];
	},
	debuffs: IStatsCalculationDebuffs,
): void {
	const { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats } = stats;
	championPassiveStats.bonusAttackSpeedPercent = bonusASPercent;
	championPassiveStats.attackSpeed = bonusASPercent * baseOnLevelStats.attackSpeedRatio;
	bonusStats.bonusAttackSpeedPercent += bonusASPercent;
	bonusStats.attackSpeed += championPassiveStats.attackSpeed;
	totalPreMultipliersStats.bonusAttackSpeedPercent += bonusASPercent;

	const crippleValue = championPassiveStats.attackSpeed * debuffs.cripple;
	const crippledAS = championPassiveStats.attackSpeed - crippleValue;
	debuffs.totalCrippledAttackSpeed += crippleValue;
	totalPreMultipliersStats.attackSpeed += crippledAS;

	totalStats.bonusAttackSpeedPercent += bonusASPercent;
	totalStats.attackSpeed += crippledAS;
}

export function applyPostTotalPercentAD(
	baseAd: number,
	adPercent: number,
	stats: {
		championPassiveStats: IStatsCalculationResult['championPassive'];
		totalMultipliersStats: IStatsCalculationResult['totalMultipliers'];
		totalStats: IStatsCalculationResult['total'];
		bonusStats: IStatsCalculationResult['bonus'];
		dragonStats: IStatsCalculationResult['dragon'];
	},
	extra: { variables: IStatsCalculationVariables; pipeline: IStatsCalculationPipeline },
): void {
	const { championPassiveStats, totalMultipliersStats, totalStats, bonusStats, dragonStats } = stats;
	const { variables, pipeline } = extra;
	const passiveAd = baseAd * adPercent;

	if (pipeline.midQuestMultiplier) {
		const preMultiplierBonusAd = bonusStats.attackDamage - (dragonStats.attackDamage ?? 0) - (variables.midQuestAd ?? 0);
		const midQuestAd = preMultiplierBonusAd * pipeline.midQuestMultiplier * adPercent;

		variables.midQuestAd = (variables.midQuestAd ?? 0) + midQuestAd;
		totalMultipliersStats.attackDamage += midQuestAd;
		totalStats.attackDamage += midQuestAd;
		bonusStats.attackDamage += midQuestAd;
		pipeline.bloodmailRetributionExcludedAd += midQuestAd;
	}

	championPassiveStats.attackDamage = passiveAd;
	totalMultipliersStats.attackDamage += passiveAd;
	totalStats.attackDamage += passiveAd;
	bonusStats.attackDamage += passiveAd;

	pipeline.bloodmailRetributionExcludedAd += passiveAd;
}

function addPostTotalResist(
	stat: 'armor' | 'magicResist',
	jakShoKey: 'jakShoArmor' | 'jakShoMagicResist',
	base: number,
	stats: {
		championPassiveStats: IStatsCalculationResult['championPassive'];
		totalPreMultipliersStats: IStatsCalculationResult['totalPreMultipliers'];
		totalMultipliersStats: IStatsCalculationResult['totalMultipliers'];
		itemPassivesStats: IStatsCalculationResult['itemPassive'];
		itemTotalStats: IStatsCalculationResult['itemTotal'];
		dragonStats: IStatsCalculationResult['dragon'];
		dragonStatMultipliers: IStatsCalculationResult['dragonStatMultipliers'];
		bonusStats: IStatsCalculationResult['bonus'];
		totalStats: IStatsCalculationResult['total'];
	},
	extra: { variables: IStatsCalculationVariables; pipeline: IStatsCalculationPipeline },
): void {
	const { championPassiveStats, totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, bonusStats, totalStats } = stats;
	const { variables, pipeline } = extra;
	championPassiveStats[stat] = base;
	totalPreMultipliersStats[stat] += base;

	let totalAdded = base;
	if (pipeline.jakShoBonusResistMultiplier) {
		const jakSho = base * pipeline.jakShoBonusResistMultiplier;
		variables[jakShoKey]! += jakSho;
		itemPassivesStats[stat] += jakSho;
		itemTotalStats[stat] += jakSho;
		totalMultipliersStats[stat] += jakSho;
		totalAdded += jakSho;
	}

	if (dragonStatMultipliers[stat]) {
		const dragon = totalAdded * dragonStatMultipliers[stat];
		dragonStats[stat]! += dragon;
		totalMultipliersStats[stat] += dragon;
		totalAdded += dragon;
	}

	bonusStats[stat] += totalAdded;
	totalStats[stat] += totalAdded;
}

export function applyPostTotalResists(
	baseArmor: number | undefined,
	baseMR: number | undefined,
	stats: {
		championPassiveStats: IStatsCalculationResult['championPassive'];
		totalPreMultipliersStats: IStatsCalculationResult['totalPreMultipliers'];
		totalMultipliersStats: IStatsCalculationResult['totalMultipliers'];
		itemPassivesStats: IStatsCalculationResult['itemPassive'];
		itemTotalStats: IStatsCalculationResult['itemTotal'];
		dragonStats: IStatsCalculationResult['dragon'];
		dragonStatMultipliers: IStatsCalculationResult['dragonStatMultipliers'];
		bonusStats: IStatsCalculationResult['bonus'];
		totalStats: IStatsCalculationResult['total'];
	},
	extra: { variables: IStatsCalculationVariables; pipeline: IStatsCalculationPipeline },
): void {
	if (baseArmor !== undefined) {
		addPostTotalResist('armor', 'jakShoArmor', baseArmor, stats, extra);
	}
	if (baseMR !== undefined) {
		addPostTotalResist('magicResist', 'jakShoMagicResist', baseMR, stats, extra);
	}
}

export function windBrotherQVariables<Id extends 'Yasuo' | 'Yone', T>(baseDamageKey: DetectChampionVariables<T, 'q'>, uninteresting: DetectChampionVariables<T, 'q'>[]): ISpecificVariables {
	return defineVariables<string, Id, 'championAbility'>({
		known: {
			SubsequentDamage: [],
			SubsequentCritDamage: [],
		},
		calculate(self) {
			return {
				SubsequentDamage: readAbilityVar(self, 'q', baseDamageKey) ?? Number.NaN,
				SubsequentCritDamage: readAbilityVar(self, 'q', 'TotalDamageCrit') ?? Number.NaN,
			};
		},
		meta: {
			[baseDamageKey]: {
				type: VariableType.physical,
				modifyMeta: {
					source: 'basicAttack',
				},
				additionalInfo: `Damage to the <u>first</u> target struck - acts like a basic attack ${beforeOnHitDisclaimer}`,
			},
			TotalDamageCrit: {
				type: VariableType.physical,
				modifyMeta: {
					source: 'basicAttack',
					isNativeCrit: true,
				},
				additionalInfo: `Critical strike damage to the <u>first</u> target struck - acts like a basic attack ${beforeOnHitDisclaimer}`,
			},
			SubsequentDamage: {
				isCustom: true,
				type: VariableType.physical,
				modifyMeta: {
					source: 'ability',
				},
				additionalInfo: `Damage to <u>subsequent</u> targets struck - acts like an ability (benefits from ${linkedFormattedItemImage('shojin')} and ignores ${linkedFormattedItemImage('platedSteelcaps')} or ${linkedFormattedItemImage('wardensMail')})`,
			},
			SubsequentCritDamage: {
				isCustom: true,
				type: VariableType.physical,
				modifyMeta: {
					source: 'ability',
					isNativeCrit: true,
				},
				additionalInfo: `Critical strike damage to <u>subsequent</u> targets struck (acts like an ability, still reduced by ${linkedFormattedItemImage('randuinsOmen')})`,
			},
		},
		uninteresting,
	});
}

export function windBrotherCalculateHooks(id: 'Yasuo' | 'Yone'): ICalculateChampionStatsHookSource {
	return {
		postInit: {
			handler(self, _stats, { pipeline }) {
				const critDamageMod = readAbilityVar(self, 'passive', 'CritDamageMod');
				if (critDamageMod !== undefined) {
					pipeline.critMultiplierMod = critDamageMod;
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { bonusStats, championPassiveStats, totalPreMultipliersStats }) {
				const critMultiplier = readAbilityVar(self, 'passive', 'CritChanceMultiplier');
				if (critMultiplier !== undefined) {
					championPassiveStats.critChance = bonusStats.critChance * critMultiplier;
					bonusStats.critChance += championPassiveStats.critChance;
					totalPreMultipliersStats.critChance += championPassiveStats.critChance;
				}

				const critToAD = readAbilityVar(self, 'passive', `${id}CritToAD`);
				if (critToAD !== undefined) {
					championPassiveStats.attackDamage = Math.max(0, bonusStats.critChance - 1) * critToAD;
					bonusStats.attackDamage += championPassiveStats.attackDamage;
					totalPreMultipliersStats.attackDamage += championPassiveStats.attackDamage;
				}
			},
		},
	};
}

export function windBrotherCritDamageCalculatesFrom(brother: IChampionId) {
	return function (params: IChampionAbilityVariableParams): ICalculatesFromPart[] {
		const variable = championAbilityVariableValue('CurrentCritDamage', params);
		const critDamageMod = championAbilityVariableValue('CritDamageMod', params);

		if (typeof variable.calculatesFrom?.[0]?.value === 'number' && typeof critDamageMod.value === 'number') {
			return [
				{
					stat: 'const',
					value: CONSTS.defaultCritDamageMult * critDamageMod.value,
					isPercentage: true,
				},
				variable.calculatesFrom[0],
			];
		} else {
			console.warn(`[CHAMPION_SPECIFICS ${brother}] failed to calculate passive current crit damage calculates from`, variable, critDamageMod);
			return variable.calculatesFrom ?? [];
		}
	};
}

export const beforeOnHitDisclaimer = `(before <onhit>%i:${STAT_ICON.OnHit}% On-Hit</onhit> and <keywordmajor>Spellblade</keywordmajor> effects)`;
