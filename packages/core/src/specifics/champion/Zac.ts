import type IZac from '@lolcalc/data/files/champion/Zac.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Zac', typeof IZac, 'passive'>()({
			known: {
				GooHeal: [],
			},
			calculate(self) {
				const percent = readAbilityVar(self, 'passive', 'HealPercent');
				return {
					GooHeal: {
						value: percent !== undefined ? percent * self.stats.value.total.hp : Number.NaN,
					},
				};
			},
			meta: {
				GooHeal: {
					isCustom: true,
					type: VariableType.heal,
				},
			},
			uninteresting: ['ReviveCooldown'],
		}),
	},
} satisfies IChampionSpecific<'Zac'>;
