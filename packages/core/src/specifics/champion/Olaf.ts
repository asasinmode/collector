import type IOlaf from '@lolcalc/data/files/champion/Olaf.json';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalAttackSpeed, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Olaf', typeof IOlaf, 'passive'>()({
			known: {
				Lifesteal: [],
				AttackSpeed: [],
			},
			calculate(self) {
				return {
					Lifesteal: {
						value: self.stats.value.championPassive.lifeSteal ?? 0,
					},
					AttackSpeed: {
						value: self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0,
					},
				};
			},
			meta: {
				Lifesteal: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				AttackSpeed: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalStats, baseOnLevelStats, championPassiveStats, totalPreMultipliersStats, bonusStats }, { debuffs }) {
				const currentHealthP = Math.min(1, self.currentHealth.value / Math.max(totalStats.hp, 1));
				/** max strength at 30% hp, doesn't seem to be in a variable */
				const passiveStrengthMult = Math.min(1, (1 - currentHealthP) / 0.7);

				const lifesteal = readAbilityVar(self, 'passive', 'MaxLifeSteal', { level: self.level.value });
				if (lifesteal !== undefined) {
					championPassiveStats.lifeSteal = lifesteal * passiveStrengthMult;
					bonusStats.lifeSteal += championPassiveStats.lifeSteal;
					totalStats.lifeSteal += championPassiveStats.lifeSteal;
					totalPreMultipliersStats.lifeSteal += championPassiveStats.lifeSteal;
				}

				const as = readAbilityVar(self, 'passive', 'MaxAttackSpeed', { level: self.level.value });
				if (as !== undefined) {
					applyPostTotalAttackSpeed(as * passiveStrengthMult, { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats }, debuffs);
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Olaf,
		},
	},
} satisfies IChampionSpecific<'Olaf'>;
