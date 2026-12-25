import type ISkarner from '@lolcalc/data/files/champion/Skarner.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Skarner', typeof ISkarner, 'passive'>()({
			known: {
				MaxHPDamage: [],
			},
			calculate(self, target) {
				const damagePercent = readAbilityVar(self, 'passive', 'PercentHealthDamage');
				return {
					MaxHPDamage: {
						value: damagePercent !== undefined ? damagePercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				MaxHPDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['Duration', 'StacksToTriggerPassive'],
		}),
	},
} satisfies IChampionSpecific<'Skarner'>;
