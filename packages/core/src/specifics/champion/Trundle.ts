import type ITrundle from '@lolcalc/data/files/champion/Trundle.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isQActive: clampInt(self.internalData.value.isQActive, 1),
		};
	},
	q: {
		variables: defineChampionVariables<'Trundle', typeof ITrundle, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['BonusRange', 'SapDebuffDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isQActive) {
					const ad = readAbilityVar(self.champion.value!, 'q', 'BonusAD', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.q });
					if (ad !== undefined) {
						championPassiveStats.attackDamage = ad;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Trundle'>;
