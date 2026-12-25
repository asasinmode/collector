import type ISoraka from '@lolcalc/data/files/champion/Soraka.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Soraka', typeof ISoraka, 'passive'>()({
			uninteresting: ['MovementSpeed', 'HealthThreshold'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self.champion.value!, 'passive', 'MovementSpeed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Soraka'>;
