import type IVi from '@lolcalc/data/files/champion/Vi.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			applyWPen: clampInt(self.internalData.value.applyWPen, 1),
			isWASActive: clampInt(self.internalData.value.isWASActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Vi', typeof IVi, 'passive'>()({
			meta: {
				TotalShield: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['ShieldDuration', 'CDReductionOn3Hit'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Vi', typeof IVi, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				MaxDamageTooltip: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['SelfSlow'],
		}),
	},
	w: {
		calculateArmorReduction(champion: IChampion): number {
			const rv = readAbilityVar(champion, 'w', 'ShredAmount');
			return rv !== undefined ? rv * 0.01 : Number.NaN;
		},
		/* CDReductionOn3Hit is from passive */
		variables: defineChampionVariables<'Vi', typeof IVi, 'w', 'CDReductionOn3Hit'>()({
			known: {
				AdditionalPercentDamage: [],
				ArmorRemoved: [],
			},
			calculate(self, target) {
				const thirdHitPercent = readAbilityVar(self, 'w', 'TotalDamageTooltip');

				return {
					AdditionalPercentDamage: {
						value: thirdHitPercent !== undefined ? thirdHitPercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
					ArmorRemoved: {
						value: (self.internalData.value.applyWPen && target?.stats.value.effectVars.viWArmorReduced) ?? 0,
					},
				};
			},
			meta: {
				AdditionalPercentDamage: {
					type: VariableType.physical,
					isCustom: true,
				},
				ArmorRemoved: {
					isCustom: true,
				},
			},
			uninteresting: ['ShredAmount', 'SharedBuffsDuration', 'CDReductionOn3Hit', 'MonsterDamageCap'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Vi', typeof IVi, 'e'>()({
			meta: {
				TotalDamageTooltip: {
					type: VariableType.physical,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Vi', typeof IVi, 'r'>()({
			meta: {
				SecondaryTargetStunDuration: {
					type: VariableType.affectedByTenacity,
				},
				Damage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['RStunDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isWASActive) {
					const attackSpeed = readAbilityVar(self.champion.value!, 'w', 'AttackSpeed', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.w });
					if (attackSpeed !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = attackSpeed * 0.01;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Vi'>;
