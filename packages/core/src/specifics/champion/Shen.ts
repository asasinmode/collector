// todo do variables
import type IShen from '@lolcalc/data/files/champion/Shen.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Shen', typeof IShen, 'passive'>()({
			staticKnown: {
				/* originally a buff indicating shen has won his nemesis quest vs zed */
				'{7dfdcd99}': [],
			},
			meta: {
				ShieldValue: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['ShieldDuration', 'ShieldCooldown'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Shen', typeof IShen, 'q'>()({
			known: {
				TotalDamage: [],
				TotalEmpoweredDamage: [],
			},
			calculate(self, target) {
				const targetTotalHP = target?.stats.value.total.hp ?? 0;
				const baseDamage = readAbilityVar(self, 'q', 'BaseFlatDamage');
				const basePercent = readAbilityVar(self, 'q', 'BasePercentHealth');
				const empPercent = readAbilityVar(self, 'q', 'EmpPercentHealth');

				return {
					TotalDamage: {
						value: baseDamage !== undefined && basePercent !== undefined ? baseDamage + targetTotalHP * basePercent : Number.NaN,
					},
					TotalEmpoweredDamage: {
						value: baseDamage !== undefined && empPercent !== undefined ? baseDamage + targetTotalHP * empPercent : Number.NaN,
					},
				};
			},
			meta: {
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				BaseFlatDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				TotalEmpoweredDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['NumEnhancedAttacks', 'SteroidAS', 'MonsterAmp'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Shen', typeof IShen, 'w'>()({
			uninteresting: ['ZoneDuration', 'ZoneDelay'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Shen', typeof IShen, 'e'>()({
			meta: {
				CCDuration: {
					type: VariableType.affectedByTenacity,
				},
				TauntDamage: {
					type: VariableType.physical,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Shen', typeof IShen, 'r'>()({
			known: {
				ShieldOnTarget: [],
			},
			calculate(self, target) {
				const shield = readAbilityVar(self, 'r', 'Shield');
				const maxShield = readAbilityVar(self, 'r', 'MaxShield');
				let ShieldOnTarget = Number.NaN;
				if (shield !== undefined && maxShield !== undefined) {
					const targetTotalHP = target?.stats.value.total.hp ?? 0;
					const targetCurrentHP = target ? Math.min(targetTotalHP, target.currentHealth.value) : 0;
					const missingHealthPercent = 1 - targetCurrentHP / (targetTotalHP || 1);

					ShieldOnTarget = shield + (maxShield - shield) * Math.min(missingHealthPercent / 0.6, 1);
				}

				return {
					ShieldOnTarget: {
						value: ShieldOnTarget,
					},
				};
			},
			meta: {
				Shield: {
					type: VariableType.shield,
				},
				MaxShield: {
					type: VariableType.shield,
				},
				ShieldOnTarget: {
					isCustom: true,
					type: VariableType.shield,
					additionalInfo: "Goes up to <var>MaxShield</var> based on the <u>column target's</u> missing hp",
				},
			},
			uninteresting: ['ShieldDuration', 'ChannelDuration'],
		}),
	},
} satisfies IChampionSpecific<'Shen'>;
