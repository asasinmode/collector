import type IVayne from '@lolcalc/data/files/champion/Vayne.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Vayne', typeof IVayne, 'passive'>()({
			uninteresting: ['MovementSpeed'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self.champion.value!, 'passive', 'MovementSpeed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						championPassiveStats.moveSpeed = ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Vayne'>;
