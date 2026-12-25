import type ILocke from '@lolcalc/data/files/champion/Locke.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			rStacks: nonNegInt(self.internalData.value.rStacks),
		};
	},
	passive: {
		variables: defineChampionVariables<'Locke', typeof ILocke, 'passive'>()({
			known: {
				OnHitDamage: [],
			},
			calculate(self, target) {
				const minDamage = readAbilityVar(self, 'passive', 'MinOnHitDamage');
				const maxDamage = readAbilityVar(self, 'passive', 'MaxOnHitDamage');
				let OnHitDamage = 0;

				if (minDamage !== undefined && maxDamage !== undefined) {
					/** not saved in an actual variable? */
					const maxThreshold = 0.3;
					const targetPercentHealth = target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) / target.stats.value.total.hp || 1 : 0;
					const damagePercent = Math.max(0, Math.min(1, (1 - targetPercentHealth) / (1 - maxThreshold)));
					OnHitDamage = minDamage + (maxDamage - minDamage) * damagePercent;
				}

				return {
					OnHitDamage,
				};
			},
			meta: {
				MinOnHitDamage: VariableType.magic,
				MaxOnHitDamage: VariableType.magic,
				OnHitDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
		}),
	},
	q: {
		variables: defineChampionVariables<'Locke', typeof ILocke, 'q'>()({
			meta: {
				MissileDamage: VariableType.magic,
				NailDamage: VariableType.magic,
			},
			uninteresting: ['SlowAmount1', 'SlowAmount2', 'SlowAmount3', 'SlowDuration1', 'SlowDuration2', 'SlowDuration3', 'TwoMarkBonusPercent', 'ThreeMarkBonusPercent'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Locke', typeof ILocke, 'w'>()({
			meta: {
				DamageRestoreAmount: VariableType.heal,
				AdditionalHeal: VariableType.heal,
				MaxHealingThreshold: VariableType.heal,
			},
			uninteresting: ['DecayTimeHelper', 'BaseDuration', 'HealthCost'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Locke', typeof ILocke, 'r'>()({
			known: {
				'{b5c3348f}': [],
			},
			calculate(self) {
				return {
					'{b5c3348f}': self.internalData.value.rStacks,
				};
			},
			meta: {
				Damage: VariableType.magic,
				SlowAmount: VariableType.affectedBySlowResist,
				SlowDuration: VariableType.affectedByTenacity,
				'{b5c3348f}': {
					isCustom: true,
					displayedName: 'EnemiesSealed',
				},
			},
			uninteresting: ['Duration', 'ExecuteThresholdPerStack', 'CooldownReduction'],
		}),
	},
} satisfies IChampionSpecific<'Locke'>;
