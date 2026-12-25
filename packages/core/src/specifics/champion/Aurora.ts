import type IAurora from '@lolcalc/data/files/champion/Aurora.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Aurora', typeof IAurora, 'passive'>()({
			known: {
				CalculatedProcDamage: [],
			},
			calculate(self, target) {
				const procDamage = readAbilityVar(self, 'passive', 'ProcDamage');
				return {
					CalculatedProcDamage: procDamage !== undefined ? procDamage * (target?.stats.value.total.hp ?? 0) : Number.NaN,
				};
			},
			meta: {
				CalculatedProcDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				HealCalc: VariableType.heal,
			},
			uninteresting: ['SpiritModeDuration'],
		}),
	},
} satisfies IChampionSpecific<'Aurora'>;
