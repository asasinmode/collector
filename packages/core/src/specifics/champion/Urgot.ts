import type IUrgot from '@lolcalc/data/files/champion/Urgot.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Urgot', typeof IUrgot, 'passive'>()({
			known: {
				TotalDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'passive', 'ADDamage');
				const percentDamage = readAbilityVar(self, 'passive', 'PercentHPRatio');
				return {
					TotalDamage: {
						value: baseDamage !== undefined && percentDamage !== undefined ? baseDamage + percentDamage * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				ADDamage: {
					type: VariableType.physical,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: [],
		}),
	},
} satisfies IChampionSpecific<'Urgot'>;
