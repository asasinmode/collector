import type IZed from '@lolcalc/data/files/champion/Zed.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Zed', typeof IZed, 'passive'>()({
			known: {
				Damage: [],
				MonsterDamage: [],
			},
			calculate(self, target) {
				const damagePercent = readAbilityVar(self, 'passive', 'MaxHPDamage');
				const Damage = damagePercent !== undefined ? damagePercent * (target?.stats.value.total.hp ?? 0) : Number.NaN;
				const monsterMod = readAbilityVar(self, 'passive', 'MonsterDamageMod');
				const MonsterDamage = monsterMod !== undefined ? Damage * monsterMod : Number.NaN;

				return {
					Damage: {
						value: Damage,
					},
					MonsterDamage: {
						value: MonsterDamage,
					},
				};
			},
			meta: {
				MaxHPDamage: {
					displayedName: 'MaxHPDamagePercent',
				},
				Damage: {
					isCustom: true,
					type: VariableType.magic,
				},
				MonsterDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['CurrentHealthThreshold', 'PerUnitCD', 'MonsterDamageMod', 'MonsterDamageCap'],
		}),
	},
} satisfies IChampionSpecific<'Zed'>;
