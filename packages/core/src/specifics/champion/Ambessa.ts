import type IAmbessa from '@lolcalc/data/files/champion/Ambessa.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Ambessa', typeof IAmbessa, 'passive'>()({
			meta: {
				Calc_OnHit_Damage_Flat: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['Calc_Attack_Speed', 'Attack_Buff_Duration', 'Attack_Buff_Max_Stacks', 'Calc_OnHit_Energy_Refund', 'Attack_Range_Amount'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Ambessa', typeof IAmbessa, 'q'>()({
			known: {
				SweepTotalDamage: [],
				SlamTotalDamage: [],
			},
			calculate(self, target) {
				const targetTotalHP = target?.stats.value.total.hp ?? 0;

				const sweepBase = readAbilityVar(self, 'q', 'Calc_Damage_1_Max');
				const sweepPercent = readAbilityVar(self, 'q', 'Calc_Damage_1_Percent_Max');
				const SweepTotalDamage = sweepBase !== undefined && sweepPercent !== undefined ? sweepBase + targetTotalHP * sweepPercent : Number.NaN;

				const slamBase = readAbilityVar(self, 'q', 'Calc_Damage_2_Max');
				const slamPercent = readAbilityVar(self, 'q', 'Calc_Damage_2_Percent_Max');
				const SlamTotalDamage = slamBase !== undefined && slamPercent !== undefined ? slamBase + targetTotalHP * slamPercent : Number.NaN;

				return {
					SweepTotalDamage: {
						value: SweepTotalDamage,
					},
					SlamTotalDamage: {
						value: SlamTotalDamage,
					},
				};
			},
			meta: {
				Calc_Damage_1_Max: {
					type: VariableType.physical,
					displayedName: 'SweepBaseDamage',
				},
				Calc_Damage_1_Percent_Max: {
					displayedName: 'SweepPercentDamage',
				},
				Calc_Damage_2_Max: {
					type: VariableType.physical,
					displayedName: 'SlamBaseDamage',
				},
				Calc_Damage_2_Percent_Max: {
					displayedName: 'SlamPercentDamage',
				},
				SweepTotalDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
				SlamTotalDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['Calc_Damage_1_Min_Ratio', 'Calc_Damage_2_Min_Ratio', 'Calc_Damage_Monster_Flat_Bonus'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Ambessa', typeof IAmbessa, 'w'>()({
			meta: {
				Calc_Shield: {
					type: VariableType.shield,
				},
				Calc_Damage_Low: {
					type: VariableType.physical,
				},
				Calc_Damage_High: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['Shield_Duration', 'Buff_Duration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Ambessa', typeof IAmbessa, 'e'>()({
			meta: {
				Calc_Damage_Flat: {
					type: VariableType.physical,
				},
				Slow_Amount: {
					type: VariableType.affectedBySlowResist,
				},
				Slow_Duration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: [],
		}),
	},
	r: {
		variables: defineChampionVariables<'Ambessa', typeof IAmbessa, 'r'>()({
			meta: {
				Calc_Damage: {
					type: VariableType.physical,
				},
				Stun_Duration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['Omnivamp_MonsterMod', 'Omnivamp_MinionMod', 'Suppress_Duration'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					const attackRange = readAbilityVar(self.champion.value!, 'passive', 'Attack_Range_Amount', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (attackRange !== undefined) {
						championPassiveStats.attackRange = attackRange;
					}
				}
			},
		},
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					const attackSpeed = readAbilityVar(self.champion.value!, 'passive', 'Calc_Attack_Speed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (attackSpeed !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = attackSpeed;
					}
				}

				if (self.abilityLevels.value.r) {
					const armorPen = readAbilityVar(self.champion.value!, 'r', 'Armor_Penetration', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.r });
					if (armorPen !== undefined) {
						championPassiveStats.percentArmorPen = armorPen;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Ambessa'>;
