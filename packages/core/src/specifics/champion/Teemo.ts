import type ITeemo from '@lolcalc/data/files/champion/Teemo.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveASActive: clampInt(self.internalData.value.isPassiveASActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Teemo', typeof ITeemo, 'passive'>()({
			uninteresting: ['StealthCooldownDuration', 'AttackSpeedDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isPassiveASActive) {
					const as = readAbilityVar(self, 'passive', 'BonusAttackSpeed', { level: self.level.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Teemo'>;
