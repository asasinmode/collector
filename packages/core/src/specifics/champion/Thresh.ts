import type IThresh from '@lolcalc/data/files/champion/Thresh.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	variables: defineChampionVariables<'Thresh', typeof IThresh>()({
		known: {
			'{5fbfbf13}': [],
		},
		calculate(self) {
			return {
				'{5fbfbf13}': {
					value: self.internalData.value.passiveStacks,
				},
			};
		},
	}),
	passive: {
		variables: defineChampionVariables<'Thresh', typeof IThresh, 'passive'>()({
			meta: {
				CurrentSoulBonus: {
					displayedName: 'BonusArmorAndAP',
				},
			},
			uninteresting: ['StatValuePerSoul'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (!self.internalData.value.passiveStacks) return;

				const statPerSoul = readAbilityVar(self.champion.value!, 'passive', 'StatValuePerSoul', { allAbilitiesVariants: self.allAbilityVariants.value });
				if (statPerSoul !== undefined) {
					championPassiveStats.abilityPower = statPerSoul * self.internalData.value.passiveStacks;
					championPassiveStats.armor = statPerSoul * self.internalData.value.passiveStacks;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Thresh'>;
