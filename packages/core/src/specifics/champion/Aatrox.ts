import type IAatrox from '@lolcalc/data/files/champion/Aatrox.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Aatrox', typeof IAatrox, 'passive'>()({
			known: {
				Damage: [],
			},
			calculate(self, target) {
				const damagePercent = readAbilityVar(self, 'passive', 'PDamage');
				return {
					Damage: {
						value: damagePercent !== undefined ? (target?.stats.value.total.hp ?? 0) * damagePercent : Number.NaN,
					},
				};
			},
			meta: {
				MonsterDamageCap: {
					type: VariableType.magic,
				},
				PDamage: {
					displayedName: 'DamagePercent',
				},
				Damage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['PHealingRatio', 'PHealingMinionMod'],
		}),
	},
} satisfies IChampionSpecific<'Aatrox'>;
