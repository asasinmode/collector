import type IMalphite from '@lolcalc/data/files/champion/Malphite.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveActive: clampInt(self.internalData.value.isPassiveActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Malphite', typeof IMalphite, 'passive'>()({
			meta: {
				TotalShield: {
					type: VariableType.shield,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Malphite', typeof IMalphite, 'w'>()({
			known: {
				f1: [],
				f2: [],
			},
			calculate(self) {
				return {
					f1: {
						value: self.stats.value.variables.malphiteWBaseArmor ?? 0,
					},
					f2: {
						value: self.stats.value.variables.malphiteWWithPassiveArmor ?? 0,
					},
				};
			},
			meta: {
				TotalBonusDamage: {
					type: VariableType.physical,
				},
				ThunderclapSplash: {
					type: VariableType.physical,
				},
				f1: {
					displayedName: 'BonusArmor',
				},
				f2: {
					displayedName: 'BonusArmorPassive',
				},
			},
			uninteresting: ['ThunderclapBuffDuration', 'BonusArmorPassive', 'MonsterDamageMod'],
		}),
	},
	calculateHooks: {
		preShred: {
			handler(self, { totalStats, championPassiveStats, totalPreMultipliersStats, bonusStats }, { variables }) {
				if (!self.abilityLevels.value.w) {
					return;
				}

				const baseArmorPercent = readAbilityVar(self.champion.value!, 'w', 'BonusArmorPassive', { abilityLevel: self.abilityLevels.value.w, allAbilitiesVariants: self.allAbilityVariants.value });
				if (baseArmorPercent === undefined) {
					return;
				}
				variables.malphiteWBaseArmor = totalStats.armor * baseArmorPercent;

				const withPassiveMult = readAbilityVar(self.champion.value!, 'w', 'BonusArmorPassiveMultiplier', { abilityLevel: self.abilityLevels.value.w, allAbilitiesVariants: self.allAbilityVariants.value });
				if (withPassiveMult !== undefined) {
					variables.malphiteWWithPassiveArmor = variables.malphiteWBaseArmor * withPassiveMult;
				}

				const wBonusArmor = self.internalData.value.isPassiveActive ? variables.malphiteWWithPassiveArmor : variables.malphiteWBaseArmor;
				if (wBonusArmor !== undefined) {
					championPassiveStats.armor = wBonusArmor;
					totalPreMultipliersStats.armor += wBonusArmor;
					bonusStats.armor += wBonusArmor;
					totalStats.armor += wBonusArmor;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Malphite'>;
