import type IGaren from '@lolcalc/data/files/champion/Garen.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveActive: clampInt(self.internalData.value.isPassiveActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Garen', typeof IGaren, 'passive'>()({
			known: {
				HPRegen: [],
			},
			calculate(self) {
				return {
					HPRegen: {
						value: self.stats.value.championPassive.hpRegen ?? 0,
					},
				};
			},
			meta: {
				HPRegen: {
					isCustom: true,
					type: VariableType.hpRegen,
				},
			},
			uninteresting: ['DamageTimer'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Garen', typeof IGaren, 'e'>()({
			known: {
				f1: [],
				NearestTickDamage: [],
			},
			calculate(self) {
				const baseTicks = readAbilityVar(self, 'e', 'NumTicks');
				const asPerTick = readAbilityVar(self, 'e', 'ASPerTick');
				const DamageTicks = baseTicks !== undefined && asPerTick !== undefined ? baseTicks + Math.max(0, Math.floor(self.stats.value.total.bonusAttackSpeedPercent / asPerTick)) : Number.NaN;

				const baseTickDamage = readAbilityVar(self, 'e', 'TotalDamage');
				const nearestBonus = readAbilityVar(self, 'e', 'NearestEnemyBonus');
				const NearestTickDamage = baseTickDamage !== undefined && nearestBonus !== undefined ? baseTickDamage * (1 + nearestBonus) : Number.NaN;

				return {
					f1: {
						value: DamageTicks,
					},
					NearestTickDamage: {
						value: NearestTickDamage,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
					displayedName: 'TickDamage',
				},
				CriticalDamage: {
					type: VariableType.physical,
					modifyMeta: {
						isNativeCrit: true,
					},
				},
				NearestTickDamage: {
					type: VariableType.physical,
					isCustom: true,
				},
				f1: {
					displayedName: 'DamageTicks',
				},
			},
			uninteresting: ['Duration', 'NearestEnemyBonus', 'StacksToShred', 'ShredDuration', 'ASPerTick', 'ShredAmount'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalStats, totalPreMultipliersStats, bonusStats, championPassiveStats }) {
				if (self.internalData.value.isPassiveActive) {
					const bonusHPRegen = readAbilityVar(self, 'passive', 'RegenCalc', { level: self.level.value });
					if (bonusHPRegen !== undefined) {
						const regenPer5 = totalStats.hp * bonusHPRegen;
						championPassiveStats.hpRegen = regenPer5;
						totalPreMultipliersStats.hpRegen += championPassiveStats.hpRegen;
						totalStats.hpRegen += championPassiveStats.hpRegen;
						bonusStats.hpRegen += championPassiveStats.hpRegen;
					}
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Garen,
		},
	},
} satisfies IChampionSpecific<'Garen'>;
