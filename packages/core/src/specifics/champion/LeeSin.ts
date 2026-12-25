import type ILeeSin from '@lolcalc/data/files/champion/LeeSin.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'LeeSin', typeof ILeeSin, 'passive'>()({
			uninteresting: ['PassiveAS'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					const as = readAbilityVar(self.champion.value!, 'passive', 'PassiveAS', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as * 0.01;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'LeeSin'>;
