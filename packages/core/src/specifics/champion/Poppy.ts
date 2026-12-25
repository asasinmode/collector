import type IPoppy from '@lolcalc/data/files/champion/Poppy.json';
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
		variables: defineChampionVariables<'Poppy', typeof IPoppy, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				ShieldValue: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['BonusRange'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isPassiveActive) {
					const attackRange = readAbilityVar(self.champion.value!, 'passive', 'BonusRange', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (attackRange !== undefined) {
						championPassiveStats.attackRange = attackRange;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Poppy'>;
