import type { TRunes } from '@lolcalc/data';
import { RUNES } from '@lolcalc/data';
import type { IChampionRunes, IRuneShardSlotValue, IRuneSlotName } from '@lolcalc/data/types';
import type { ISpecificVariablesTyped } from '.';
import { addMultiplicative } from '../calculate/util.ts';
import type { DamageSource, ICalculateChampionStatsHookSource } from '../DamageSource';
import { defineVariables } from './index.ts';

const RUNE_SHARDS = (RUNES as TRunes).shards;

/** [wiki formula](https://wiki.leagueoflegends.com/en-us/Rune#Shards) */
function healthScalingValue(self: DamageSource): number {
	return 10 + ((180 - 10) / 17) * (self.level.value - 1);
}

export function runesEmpty(runes: IChampionRunes): boolean {
	const {
		paths: { primarySlots, secondary, secondarySlots },
		shards,
	} = runes;
	return !(primarySlots.length || secondary || secondarySlots.length || shards.offensive || shards.flex || shards.defensive);
}

/** tmp dedicated computed on DamageSource properly showing if runes are invalid when enableUnimplementedUi is disabled */
export function runeShardsInvalid(shards: IChampionRunes['shards']): boolean {
	const filledValues = Object.values(shards).filter(Boolean);
	return filledValues.length > 0 && filledValues.length !== 3;
}

export function runesInvalid(runes: IChampionRunes, areEmpty: boolean = runesEmpty(runes)): boolean {
	const {
		paths: { primarySlots, secondary, secondarySlots },
		shards,
	} = runes;
	return !areEmpty && !(secondary && primarySlots.filter(Boolean).length === 4 && secondarySlots.length === 2 && shards.offensive && shards.flex && shards.defensive);
}

/** specific runes' helpers, utils and calculations */
export const RUNE_SPECIFICS = {
	shards: {
		adaptive: {
			variables: defineVariables({
				known: {
					f1: [0, 1],
					f2: [],
				},
				calculate(self) {
					const { adaptiveForceStatVariable } = self.stats.value.meta;
					return {
						/** which `perk_tooltip_dynamic_statmodadaptive_@f1@` to use. 0 for ad; 1 for ap */
						f1: adaptiveForceStatVariable,
						/** how much of the `@f1` stat is gained */
						f2: RUNE_SHARDS.offensive.adaptive.effectAmount[`StatGain${(adaptiveForceStatVariable + 1) as 1 | 2}`],
					};
				},
			}),
			calculateHooks: {
				onRuneShards: {
					handler(_self, { runeShardStats, adaptiveForceMeta }, { calculatedVariables }) {
						runeShardStats[adaptiveForceMeta[0]] ??= 0;
						const value = RUNE_SHARDS.offensive.adaptive.effectAmount[`StatGain${(adaptiveForceMeta[1] + 1) as 1 | 2}`];
						runeShardStats[adaptiveForceMeta[0]]! += value;
						calculatedVariables.totalAdaptiveForce += value;
					},
				},
			},
		},
		attackspeed: {
			calculateHooks: {
				onRuneShards: {
					handler(_self, { runeShardStats, baseStats }) {
						runeShardStats.bonusAttackSpeedPercent = RUNE_SHARDS.offensive.attackspeed.effectAmount.StatGain / 100;
						runeShardStats.attackSpeed = runeShardStats.bonusAttackSpeedPercent * baseStats.attackSpeedRatio;
					},
				},
			},
		},
		cdrscaling: {
			calculateHooks: {
				onRuneShards: {
					handler(_self, { runeShardStats }) {
						runeShardStats.abilityHaste = RUNE_SHARDS.offensive.cdrscaling.effectAmount.HasteGain;
					},
				},
			},
		},
		movementspeed: {
			calculateHooks: {
				onRuneShards: {
					handler(_self, _stats, { calculatedVariables }) {
						calculatedVariables.totalBonusPercentMoveSpeed += RUNE_SHARDS.flex.movementspeed.effectAmount.StatGain1 / 100;
					},
				},
			},
		},
		health: {
			calculateHooks: {
				onRuneShards: {
					handler(_self, { runeShardStats }) {
						runeShardStats.hp ??= 0;
						runeShardStats.hp += RUNE_SHARDS.defensive.health.effectAmount.StatGain;
					},
				},
			},
		},
		healthscaling: {
			calculateValue: healthScalingValue,
			variables: defineVariables({
				known: { f1: [] },
				calculate(self) {
					return {
						/** the hp gained on current level */
						f1: healthScalingValue(self),
					};
				},
			}),
			calculateHooks: {
				onRuneShards: {
					handler(self, { runeShardStats }) {
						runeShardStats.hp ??= 0;
						runeShardStats.hp += healthScalingValue(self);
					},
				},
			},
		},
		tenacity: {
			calculateHooks: {
				onRuneShards: {
					handler(_self, { runeShardStats }) {
						const value = RUNE_SHARDS.defensive.tenacity.effectAmount.StatGain / 100;
						runeShardStats.tenacity = addMultiplicative(runeShardStats.tenacity, value);
						runeShardStats.slowResist = addMultiplicative(runeShardStats.slowResist, value);
					},
				},
			},
		},
	},
	slots: {},
} satisfies IHypotheticalRuneSpecifics;

export interface IHypotheticalRuneSpecifics {
	shards: Partial<Record<IRuneShardSlotValue, IRuneSpecific>>;
	slots: {
		[K in IRuneSlotName]?: IRuneSpecific;
	};
}

interface IRuneSpecific {
	variables?: ISpecificVariablesTyped<never, undefined, 'rune'>;
	calculateHooks?: ICalculateChampionStatsHookSource;
	[key: string]: any;
}
