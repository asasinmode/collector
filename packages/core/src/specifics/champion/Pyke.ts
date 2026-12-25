import type IPyke from '@lolcalc/data/files/champion/Pyke.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Pyke', typeof IPyke, 'passive'>()({
			known: {
				f1: [],
			},
			calculate(self) {
				return {
					f1: {
						value: self.stats.value.championPassive.attackDamage,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'BonusAD',
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Pyke', typeof IPyke, 'r'>()({
			staticKnown: {
				f9: [],
				f10: [],
			},
			meta: {
				ReducedDamageFinal: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['f9', 'f10', 'RRecastDuration', 'ReducedDamage'],
		}),
	},
	calculateHooks: {
		preItemTotal: {
			handler(self, { championPassiveStats, itemPassivesStats, itemBaseStats }, { pipeline }) {
				const hpToAd = readAbilityVar(self, 'passive', 'HPPerBAD');

				if (hpToAd !== undefined) {
					pipeline.pykePassiveHpToAd = hpToAd;
					const bonusHp = itemBaseStats.hp + itemPassivesStats.hp;
					championPassiveStats.attackDamage = bonusHp / pipeline.pykePassiveHpToAd;

					itemBaseStats.hp = 0;
					itemPassivesStats.hp = 0;
				} else {
					pipeline.pykePassiveHpToAd = 0;
				}
			},
			priority: HOOK_PRIORITIES.preItemTotal.Pyke,
		},
		preBonus: {
			handler(_self, { runeShardStats, championPassiveStats }, { pipeline }) {
				if (runeShardStats.hp) {
					championPassiveStats.attackDamage! += runeShardStats.hp / pipeline.pykePassiveHpToAd!;
					runeShardStats.hp = 0;
				}
			},
			priority: HOOK_PRIORITIES.preBonus.Pyke,
		},
	},
} satisfies IChampionSpecific<'Pyke'>;
