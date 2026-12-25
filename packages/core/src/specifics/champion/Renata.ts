import type IRenata from '@lolcalc/data/files/champion/Renata.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Renata', typeof IRenata, 'passive'>()({
			known: {
				MarkDamage: [],
			},
			calculate(self, target) {
				/* on patch 26.20 self & ally damage is the same value. Update if it changes */
				const percent = readAbilityVar(self, 'passive', 'PercentAmpCalc');
				return {
					MarkDamage: {
						value: percent !== undefined ? percent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				MarkDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveDuration'],
		}),
	},
} satisfies IChampionSpecific<'Renata'>;
