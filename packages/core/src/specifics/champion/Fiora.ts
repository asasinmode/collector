import type IFiora from '@lolcalc/data/files/champion/Fiora.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

/* doesn't seem to be in e's data */
const eBonusRange = 25;

function calculatePassiveMS(progress: number, champion: IChampion, abilityLevel: number) {
	const bonusMS = readAbilityVar(champion, 'r', 'PercentMS', { abilityLevel, forceAbilityLevel: true });
	return bonusMS !== undefined ? bonusMS * progress : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
			isEActive: clampInt(self.internalData.value.isEActive, 1),
			applyW: clampInt(self.internalData.value.applyW, 1),
		};
	},
	passive: {
		derivedMS: ((progress, self): number => {
			return self?.stats.value.variables.fioraPassiveBonusMS ?? calculatePassiveMS(progress, self.champion.value!, self.abilityLevels.value.r);
		}) satisfies IDeriveProgressFn,
		/* PercentMS is from R */
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'passive', 'PercentMS'>()({
			known: {
				VitalDamage: [],
				BonusMS: [],
			},
			calculate(self, target) {
				const vitalDamagePercent = readAbilityVar(self, 'passive', 'PassiveDamageTotal');

				return {
					VitalDamage: {
						value: vitalDamagePercent !== undefined ? vitalDamagePercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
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
			const asSlow = readAbilityVar(champion, 'w', 'AttackSlowPercent');
			return asSlow !== undefined ? -asSlow : Number.NaN;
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
				const secondAttackMult = readAbilityVar(self, 'e', 'AttackTwoPercentTAD');
				return {
					SecondAttackDamage: {
						value: secondAttackMult !== undefined ? self.stats.value.total.attackDamage * secondAttackMult : Number.NaN,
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
		variables: defineChampionVariables<'Fiora', typeof IFiora, 'r'>()({
			meta: {
				HealPerSecondCalc: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['MarkDuration', 'HealDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				const bonusMS = calculatePassiveMS(self.internalData.value.passiveMSProgress, self.champion.value!, self.abilityLevels.value.r);
				if (!Number.isNaN(bonusMS)) {
					variables.fioraPassiveBonusMS = bonusMS;
					pipeline.totalBonusPercentMoveSpeed += variables.fioraPassiveBonusMS / 100;
				}

				if (self.internalData.value.isEActive) {
					championPassiveStats.attackRange = eBonusRange;

					const bonusAS = readAbilityVar(self.champion.value!, 'e', 'ASPercent', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.e });
					if (bonusAS !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = bonusAS;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Fiora'>;
