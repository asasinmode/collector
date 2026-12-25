import type IViego from '@lolcalc/data/files/champion/Viego.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Viego', typeof IViego, 'passive'>()({
			known: {
				PossessHeal: [],
			},
			calculate(self, target) {
				const healPercent = readAbilityVar(self, 'passive', 'PercentHealthHeal');
				return {
					PossessHeal: {
						value: healPercent !== undefined ? healPercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				PossessHeal: {
					isCustom: true,
					type: VariableType.heal,
				},
			},
			uninteresting: ['TakedownWindow', 'TransformDuration', 'MoveSpeedPercent'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(_self, { totalStats }) {
				totalStats.mana = 0;
			},
		},
	},
} satisfies IChampionSpecific<'Viego'>;
