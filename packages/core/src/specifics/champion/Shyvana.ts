import type IShyvana from '@lolcalc/data/files/champion/Shyvana.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	passive: {
		variables: defineChampionVariables<'Shyvana', typeof IShyvana, 'passive'>()({
			known: {
				'{bba88b2a}': [0],
			},
			calculate(self) {
				return {
					'{bba88b2a}': {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				'{bba88b2a}': {
					isCustom: true,
					displayedName: 'Stacks',
				},
				/* replaceGameVariables adds these automatically since they scale with mBuff but the game doesn't show them */
				Calc_Bonus_Armor: {
					calculatesFrom: [],
				},
				Calc_Bonus_MR: {
					calculatesFrom: [],
				},
			},
			// TODO bonus armor/magic resist don't show the scaling icon in game. is shown by default because asol uses same var type and does show it. either hide it here explicitly or update asol to do it manually and hide by default for everyone. check how more champions do it
			uninteresting: ['BonusArmor', 'BonusMagicResist', 'Stacks_Per_Large_Monster', 'Stacks_Per_Epic_Monster'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				const bonusArmor = readAbilityVar(self, 'passive', 'BonusArmor');
				const bonusMr = readAbilityVar(self, 'passive', 'BonusMagicResist');

				if (bonusArmor !== undefined && bonusMr !== undefined) {
					championPassiveStats.armor = bonusArmor * self.internalData.value.passiveStacks;
					championPassiveStats.magicResist = bonusMr * self.internalData.value.passiveStacks;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Shyvana'>;
