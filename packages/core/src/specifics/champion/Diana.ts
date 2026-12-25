import type IDiana from '@lolcalc/data/files/champion/Diana.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveEmpowered: clampInt(self.internalData.value.isPassiveEmpowered, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Diana', typeof IDiana, 'passive'>()({
			meta: {
				CleaveDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['BuffDuration', 'MonsterMod'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const bonusAS = readAbilityVar(self, 'passive', self.internalData.value.isPassiveEmpowered ? 'EmpoweredAS' : 'BonusAS', { level: self.level.value });
				if (bonusAS !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = bonusAS;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Diana'>;
