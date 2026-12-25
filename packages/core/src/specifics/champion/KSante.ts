import type IKSante from '@lolcalc/data/files/champion/KSante.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'KSante', typeof IKSante, 'passive'>()({
			known: {
				MarkDamage: [],
				AllOutDamage: [],
			},
			calculate(self, target) {
				const targetTotalHp = target?.stats.value.total.hp ?? 0;
				const markFlatVar = readAbilityVar(self, 'passive', 'FlatDamage');
				const markDamagePercentVar = readAbilityVar(self, 'passive', 'PercentHealthDamage');
				const allOutDamagePercentVar = readAbilityVar(self, 'passive', 'MaxHealthDamagePercent');

				return {
					MarkDamage: {
						value: markFlatVar !== undefined && markDamagePercentVar !== undefined ? markFlatVar + targetTotalHp * markDamagePercentVar : Number.NaN,
					},
					AllOutDamage: {
						value: allOutDamagePercentVar !== undefined ? targetTotalHp * allOutDamagePercentVar : Number.NaN,
					},
				};
			},
			meta: {
				MarkDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
				AllOutDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['FlatDamage'],
		}),
	},
	q: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: defineChampionVariables<'KSante', typeof IKSante, 'q'>()({
			known: {
				f2: [],
			},
			calculate(self) {
				const resistsCap = readAbilityVar(self, 'q', 'DefenseCapforCooldown') ?? Number.POSITIVE_INFINITY;

				return {
					f2: {
						/* checked and is affected by shred - cd and the number go down when ksante loses resists */
						value: Math.min(resistsCap, self.stats.value.bonus.armor + self.stats.value.bonus.magicResist),
					},
				};
			},
			meta: {
				BaseDamage: {
					type: VariableType.physical,
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
				f2: {
					displayedName: 'CurrentResists',
				},
			},
			uninteresting: ['RecastWindow', 'RCooldownReduction', 'DefenseCapforCooldown'],
		}),
	},
} satisfies IChampionSpecific<'KSante'>;
