import type ISwain from '@lolcalc/data/files/champion/Swain.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	variables: defineChampionVariables<'Swain', typeof ISwain>()({
		known: {
			'{0dc6979e}': [],
		},
		calculate(self) {
			return {
				'{0dc6979e}': {
					value: self.internalData.value.passiveStacks,
				},
			};
		},
	}),
	passive: {
		variables: defineChampionVariables<'Swain', typeof ISwain, 'passive'>()({
			known: {
				f1: [],
				StackCollectionHeal: [],
			},
			calculate(self) {
				const stackHealPercent = readAbilityVar(self, 'passive', 'PassiveHealPercent');
				return {
					StackCollectionHeal: {
						value: stackHealPercent !== undefined ? stackHealPercent * self.stats.value.total.hp : Number.NaN,
					},
					f1: {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'Stacks',
				},
				StackCollectionHeal: {
					isCustom: true,
					type: VariableType.heal,
				},
			},
			uninteresting: [],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const hpPerStack = readAbilityVar(self.champion.value!, 'passive', 'HealthIncrement', { allAbilitiesVariants: self.allAbilityVariants.value });
				if (hpPerStack !== undefined) {
					championPassiveStats.hp = self.internalData.value.passiveStacks * hpPerStack;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Swain'>;
