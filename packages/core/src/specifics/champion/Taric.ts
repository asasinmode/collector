import type ITaric from '@lolcalc/data/files/champion/Taric.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables } from './shared.ts';

export default {
	setupData(self) {
		return {
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Taric', typeof ITaric, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['Duration', 'CDR'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					/* doesn't seem to be in a var */
					championPassiveStats.bonusAttackSpeedPercent = 1;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Taric'>;
