import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IFiora from '@lolcalc/data/files/champion/Fiora.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { defineChampionVariables } from './shared.ts';

/* doesn't seem to be in e's data */
const eBonusRange = 25;

function calculatePassiveMS(progress: number, champion: IChampion, abilityLevel: number) {
	const bonusMS = championAbilityVariableValue('PercentMS', {
		abilityKey: 'r',
		abilityVariant: champion.abilities.r.variants[0]!,
		abilityLevel,
		forceAbilityLevel: true,
	});

	if (typeof bonusMS.value === 'number') {
		return bonusMS.value * progress;
	}

	console.warn('[CHAMPION_SPECIFICS fiora] failed to calculate passive bonus MS', bonusMS);
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveMSProgress: clamp(0, Math.round(self.internalData.value.passiveMSProgress ?? 0), 100),
			isEActive: clamp(0, Math.round(self.internalData.value.isEActive ?? 0), 1),
			applyW: clamp(0, Math.round(self.internalData.value.applyW ?? 0), 1),
		};
	},
	passive: {
		derivedMS: ((progress, self): number => {
			return self?.stats.value.championPassive.moveSpeed ?? calculatePassiveMS(progress, self.champion.value!, self.abilityLevels.value.r);
		}) satisfies IDeriveProgressFn,
		/* PercentMS is from R */
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'passive', 'PercentMS'>()({
			known: {
				VitalDamage: [],
				BonusMS: [],
			},
			calculate(self, target) {
				const vitalDamagePercent = championAbilityVariableValue('PassiveDamageTotal', {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				});

				return {
					VitalDamage: {
						value: (vitalDamagePercent.value as number) * (target?.stats.value.total.hp ?? 0),
					},
					BonusMS: {
						value: self.stats.value.variables.fioraPassiveBonusMS,
					},
				};
			},
			meta: {
				VitalDamage: {
					isCustom: true,
					type: VariableType.true,
				},
				PercentMS: {
					displayedName: 'MaxBonusMS',
				},
				PassiveHealAmount: {
					type: VariableType.heal,
				},
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['MovementSpeedDuration'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['CDRefundPercent'],
		}),
	},
	w: {
		calculateAttackSpeedSlow(champion: IChampion): number {
			const asSlow = championAbilityVariableValue('AttackSlowPercent', {
				abilityKey: 'w',
				abilityVariant: champion.abilities.w.variants[0]!,
			});
			if (typeof asSlow.value === 'number') {
				return -asSlow.value;
			}
			console.warn('[CHAMPION_SPECIFICS fiora] failed to calculate w attack speed slow', asSlow);
			return Number.NaN;
		},
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'w'>()({
			meta: {
				StabDamage: {
					type: VariableType.magic,
				},
				MSSlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				CCDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['ParryDuration', 'AttackSlowPercent'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'e'>()({
			known: {
				SecondAttackDamage: [],
			},
			calculate(self) {
				const secondAttackMult = championAbilityVariableValue('AttackTwoPercentTAD', {
					abilityKey: 'e',
					abilityVariant: self.champion.value!.abilities.e.variants[0]!,
					damageSource: self,
				});
				let SecondAttackDamage = Number.NaN;
				if (typeof secondAttackMult.value === 'number') {
					SecondAttackDamage = self.stats.value.total.attackDamage * secondAttackMult.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS fiora] failed to calculate e second attack damage', secondAttackMult);
				}
				return {
					SecondAttackDamage: {
						value: SecondAttackDamage,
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
				SecondAttackDamage: {
					type: VariableType.physical,
					isCustom: true,
					/* fixed rank-based forced crit that ignores IE and 100% crit chance; see `packages/core/docs/special_mechanics.md#fiora`. */
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
				},
			},
		}),
	},
	r: {
		/* RDamageTotal is from passive */
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'r', 'RDamageTotal'>()({
			meta: {
				RDamageTotal: {
					displayedName: 'RDamageTotal',
				},
				HealPerSecondCalc: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['MarkDuration', 'HealDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { calculatedVariables }) {
				const bonusMS = calculatePassiveMS(self.internalData.value.passiveMSProgress, self.champion.value!, self.abilityLevels.value.r);
				if (!Number.isNaN(bonusMS)) {
					calculatedVariables.fioraPassiveBonusMS = bonusMS;
					calculatedVariables.totalBonusPercentMoveSpeed += calculatedVariables.fioraPassiveBonusMS / 100;
				}

				if (self.internalData.value.isEActive) {
					championPassiveStats.attackRange = eBonusRange;

					const bonusAS = championAbilityVariableValue('ASPercent', {
						abilityKey: 'e',
						abilityVariant: self.champion.value!.abilities.e.variants[0]!,
						allAbilitiesVariants: self.allAbilityVariants.value,
						abilityLevel: self.abilityLevels.value.e,
					});
					if (typeof bonusAS.value === 'number') {
						championPassiveStats.bonusAttackSpeedPercent = bonusAS.value;
					} else {
						console.warn('[CHAMPION_SPECIFICS fiora] failed to calculate e bonus as', bonusAS);
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Fiora'>;
