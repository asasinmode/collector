import type IYorick from '@lolcalc/data/files/champion/Yorick.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Yorick', typeof IYorick, 'passive'>()({
			known: {
				GhoulMonsterDamage: [],
			},
			calculate(self) {
				const baseDamage = readAbilityVar(self, 'passive', 'YorickPassiveGhoulDamage');
				const monsterMod = readAbilityVar(self, 'passive', 'GhoulMonsterDamageMod');
				return {
					GhoulMonsterDamage: {
						value: baseDamage !== undefined && monsterMod !== undefined ? baseDamage * monsterMod : Number.NaN,
					},
				};
			},
			meta: {
				YorickPassiveGhoulDamage: {
					type: VariableType.physical,
				},
				GhoulMonsterDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['YorickPassiveGhoulMax', 'YorickGhoulDamageReductionVsTowers', 'GhoulMonsterDamageMod', 'MeleeAttackDamageModifier', 'MinionDamageTakenMod', 'MonsterDamageTakenMod'],
		}),
	},
} satisfies IChampionSpecific<'Yorick'>;
