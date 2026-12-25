import type ILillia from '@lolcalc/data/files/champion/Lillia.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Lillia', typeof ILillia, 'passive'>()({
			known: {
				DotDamage: [],
			},
			calculate(self, target) {
				const dotPercent = readAbilityVar(self, 'passive', 'DotPercentTooltip');
				return {
					DotDamage: {
						value: dotPercent !== undefined ? dotPercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				DotDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
				MonsterHealTT: {
					type: VariableType.heal,
				},
				ChampionHealTT: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['Duration', 'MonsterDamageCap', 'MultiHealMod'],
		}),
	},
} satisfies IChampionSpecific<'Lillia'>;
