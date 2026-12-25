import type IQuinn from '@lolcalc/data/files/champion/Quinn.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Quinn', typeof IQuinn, 'passive'>()({
			known: {
				f1: [],
			},
			calculate(self) {
				const baseCD = readAbilityVar(self, 'r', 'HarrierCooldown');
				return {
					f1: {
						value: baseCD !== undefined ? baseCD * 0.99 ** (self.stats.value.total.critChance * 100) : Number.NaN,
					},
				};
			},
			meta: {
				BonusDamage: {
					type: VariableType.physical,
				},
				BonusMonsterDmg: {
					type: VariableType.physical,
				},
				f1: {
					displayedName: 'Cooldown',
				},
			},
			uninteresting: ['RevealDuration'],
		}),
	},
} satisfies IChampionSpecific<'Quinn'>;
