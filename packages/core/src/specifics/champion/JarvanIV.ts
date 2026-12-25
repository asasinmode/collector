import type IJarvanIV from '@lolcalc/data/files/champion/JarvanIV.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'JarvanIV', typeof IJarvanIV, 'passive'>()({
			known: {
				Damage: [],
			},
			calculate(self, target) {
				const percent = readAbilityVar(self, 'passive', 'TooltipCurrentHealthDamage');
				return {
					Damage: {
						value: percent !== undefined ? percent * (target ? Math.min(target.stats.value.total.hp, target.currentHealth.value) : 0) : Number.NaN,
					},
				};
			},
			meta: {
				Damage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['TooltipCurrentHealthDamage'],
		}),
	},
	r: {
		dataOverrides: {
			isImmobilizing: true,
		},
	},
} satisfies IChampionSpecific<'JarvanIV'>;
