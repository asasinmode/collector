import type ITryndamere from '@lolcalc/data/files/champion/Tryndamere.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Tryndamere', typeof ITryndamere, 'passive'>()({
			uninteresting: ['PassiveCritConversionTooltip'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const critPerStack = readAbilityVar(self.champion.value!, 'passive', 'PassiveCritConversionTooltip', { allAbilitiesVariants: self.allAbilityVariants.value });
				if (critPerStack !== undefined) {
					championPassiveStats.critChance = self.currentAbilityResource.value * critPerStack * 0.01;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Tryndamere'>;
