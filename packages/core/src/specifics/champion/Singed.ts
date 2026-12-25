import type ISinged from '@lolcalc/data/files/champion/Singed.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = 9;

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks),
			isRActive: clampInt(self.internalData.value.isRActive, 1),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Singed', typeof ISinged, 'passive'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.variables.singedPassiveBonusMS ?? 0,
					},
				};
			},
			meta: {
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['MSPercent', 'MSDuration', 'PerTargetCD'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Singed', typeof ISinged, 'q'>()({
			meta: {
				DamagePerSecond: {
					type: VariableType.magic,
				},
				ApproximateTotalDamageTooltip: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['CloudDuration', 'PoisonDuration'],
		}),
	},
	w: {
		dataOverrides: {
			isImmobilizing: true,
		},
		variables: defineChampionVariables<'Singed', typeof ISinged, 'w'>()({
			meta: {
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['WDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Singed', typeof ISinged, 'e'>()({
			known: {
				TotalDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'e', 'BaseDamage');
				const damagePercent = readAbilityVar(self, 'e', 'MaxHPDamage');
				return {
					TotalDamage: {
						value: baseDamage !== undefined && damagePercent !== undefined ? baseDamage + damagePercent * 0.01 * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				BaseDamage: {
					type: VariableType.magic,
				},
				RootDuration: {
					type: VariableType.affectedByTenacity,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Singed', typeof ISinged, 'r'>()({
			uninteresting: ['Duration', 'GrievousAmount', 'GrievousDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				if (self.internalData.value.passiveStacks) {
					const ms = readAbilityVar(self.champion.value!, 'passive', 'MSPercent', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						variables.singedPassiveBonusMS = ms * self.internalData.value.passiveStacks;
						pipeline.totalBonusPercentMoveSpeed += variables.singedPassiveBonusMS;
					}
				}

				if (self.internalData.value.isRActive) {
					const statAmount = readAbilityVar(self.champion.value!, 'r', 'StatAmount', {
						allAbilitiesVariants: self.allAbilityVariants.value,
						abilityLevel: self.abilityLevels.value.r,
					});
					if (statAmount !== undefined) {
						championPassiveStats.abilityPower = statAmount;
						pipeline.apMultipliersBase += statAmount;
						championPassiveStats.armor = statAmount;
						championPassiveStats.magicResist = statAmount;
						championPassiveStats.moveSpeed = statAmount;
						championPassiveStats.hpRegen = statAmount;
						championPassiveStats.manaRegen = statAmount;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Singed'>;
