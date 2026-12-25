import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IUdyr from '@lolcalc/data/files/champion/Udyr.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, cooldownReductionPercentageFromHaste, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Udyr', typeof IUdyr, 'passive'>()({
			calculate(self) {
				const UltCD = championAbilityVariableValue('UltCD', {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				});
				if (typeof UltCD.value === 'number') {
					UltCD.value *= 1 - cooldownReductionPercentageFromHaste(self.stats.value.total.ultimateHaste) / 100;
				} else {
					console.warn('[CHAMPION_SPECIFICS udyr] failed to calculate passive ult cd', UltCD);
				}

				return {
					UltCD,
				};
			},
			meta: {
				UltCD: {
					additionalInfo: "The in game tooltip doesn't reflect it but the value scales with ultimate haste.",
				},
			},
			uninteresting: ['AttackSpeedDuration', 'UltCDReduction'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					const as = readAbilityVar(self.champion.value!, 'passive', 'AttackSpeed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Udyr'>;
