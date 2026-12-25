import type IJhin from '@lolcalc/data/files/champion/Jhin.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalPercentAD, beforeOnHitDisclaimer, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Jhin', typeof IJhin, 'passive'>()({
			known: {
				BonusAD: [],
				FourthShotExecuteDamage: [],
				FourthShotDamage: [],
			},
			calculate(self, target) {
				let FourthShotExecuteDamage = Number.NaN;
				const executePercent = readAbilityVar(self, 'passive', 'FourthShotExecutePercent');
				if (executePercent !== undefined) {
					const targetMaxHP = target?.stats.value.total.hp ?? 0;
					const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
					const targetMissingHP = targetMaxHP - targetCurrentHP;
					FourthShotExecuteDamage = executePercent * targetMissingHP;
				}

				const FourthShotDamage = Number.isNaN(FourthShotExecuteDamage) ? Number.NaN : self.stats.value.total.attackDamage * self.stats.value.total.critDamageMultiplier + FourthShotExecuteDamage;

				return {
					BonusAD: {
						value: self.stats.value.championPassive.attackDamage,
					},
					FourthShotExecuteDamage: {
						value: FourthShotExecuteDamage,
					},
					FourthShotDamage: {
						value: FourthShotDamage,
					},
				};
			},
			meta: {
				BonusAD: {
					isCustom: true,
				},
				FourthShotExecuteDamage: {
					isCustom: true,
					type: VariableType.physical,
					/* missing-HP execute is added after crit directly into the physical basic attack crit; see `packages/core/docs/special_mechanics.md#jhin`. */
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
				},
				FourthShotDamage: {
					isCustom: true,
					type: VariableType.physical,
					/* 4th shot adds missing-HP execute after crit into the physical basic attack crit; see `packages/core/docs/special_mechanics.md#jhin`. */
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
					additionalInfo: `Total damage of the 4th shot with the execute based on the <i>target's</i> missing <scalehealth>health</scalehealth> ${beforeOnHitDisclaimer}`,
				},
			},
			uninteresting: ['MaxAmmo', 'CritReductionPercent', 'HasteDuration'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Jhin', typeof IJhin, 'q'>()({
			known: {
				BonusDamagePerBounce: [],
				MaxDamage: [],
			},
			calculate(self) {
				let BonusDamagePerBounce = Number.NaN;
				let MaxDamage = Number.NaN;
				const totalDamage = readAbilityVar(self, 'q', 'TotalDamage');
				const percentAmpOnKill = readAbilityVar(self, 'q', 'PercentAmpOnKill');
				const numberOfBounces = readAbilityVar(self, 'q', 'NumberOfBounces');
				if (totalDamage !== undefined && percentAmpOnKill !== undefined && numberOfBounces !== undefined) {
					BonusDamagePerBounce = totalDamage * percentAmpOnKill;
					/* additive +35% per kill (1.00x / 1.35x / 1.70x / 2.05x) in Stage 1; see packages/core/docs/special_mechanics.md#jhin */
					MaxDamage = totalDamage + BonusDamagePerBounce * numberOfBounces;
				}

				return {
					BonusDamagePerBounce: {
						value: BonusDamagePerBounce,
					},
					MaxDamage: {
						value: MaxDamage,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				BonusDamagePerBounce: {
					isCustom: true,
					type: VariableType.physical,
					additionalInfo: 'Damage added onto the next bounce if the previous kills its target',
				},
				MaxDamage: {
					isCustom: true,
					type: VariableType.physical,
					additionalInfo: 'Damage on the 4th bounce after 3 kills',
				},
			},
			uninteresting: ['TooltipMaxTargetsHit', 'PercentAmpOnKill'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Jhin', typeof IJhin, 'w'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				RootDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['SpottingDuration', 'MinionMod'],
		}),
	},
	e: {
		cdIsAmmo: true,
		variables: defineChampionVariables<'Jhin', typeof IJhin, 'e'>()({
			meta: {
				TrapSlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				TotalDamage: {
					type: VariableType.magic,
				},
				AmmoRechargeRateTooltip: {
					roundReplaced: 2,
				},
			},
			uninteresting: ['TrapDuration', 'TrapDetonationTime', 'ReducedDamagePercent'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Jhin', typeof IJhin, 'r'>()({
			known: {
				ShotDamage: [],
				FourthShotDamage: [],
			},
			calculate(self, target) {
				let ShotDamage = Number.NaN;
				let FourthShotDamage = Number.NaN;
				const damageMin = readAbilityVar(self, 'r', 'DamageCalc');
				const damageMax = readAbilityVar(self, 'r', 'MaxIncreaseCalc');
				const fourthShotMultiplier = readAbilityVar(self, 'r', 'FourthShotMultiplier');
				if (damageMin !== undefined && damageMax !== undefined && fourthShotMultiplier !== undefined) {
					const targetMaxHP = target?.stats.value.total.hp ?? 0;
					const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
					const targetMissingHPPercent = targetMaxHP > 0 ? (targetMaxHP - targetCurrentHP) / targetMaxHP : 0;
					ShotDamage = damageMin + (damageMax - damageMin) * targetMissingHPPercent;
					/* 4th shot ignores Jhin's -25% passive crit penalty on both base (200%) and IE (+30% -> 230%); see `packages/core/docs/special_mechanics.md#jhin`. */
					const fourthShotCritMult = 1 + (fourthShotMultiplier - 1) * (1 + self.stats.value.bonus.critDamageMultiplier);
					FourthShotDamage = ShotDamage * fourthShotCritMult;
				}

				return {
					ShotDamage: {
						value: ShotDamage,
					},
					FourthShotDamage: {
						value: FourthShotDamage,
					},
				};
			},
			meta: {
				DamageCalc: {
					type: VariableType.physical,
				},
				MaxIncreaseCalc: {
					type: VariableType.physical,
				},
				ShotDamage: {
					isCustom: true,
					type: VariableType.physical,
					additionalInfo: "Damage of shots 1-3 based on the <u>target's</u> missing health",
				},
				FourthShotDamage: {
					isCustom: true,
					type: VariableType.physical,
					modifyMeta: {
						isNativeCrit: true,
					},
					additionalInfo: "Damage of the 4th shot based on the <u>target's</u> missing health",
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['FourthShotMultiplier'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { bonusStats, baseStats }, { pipeline }) {
				const asPerLevel = readAbilityVar(self, 'passive', 'PercentAttackSpeedPerLevel');
				if (asPerLevel !== undefined) {
					const bonusASPercent = asPerLevel * (self.level.value - 1);
					bonusStats.attackSpeed += bonusASPercent * baseStats.attackSpeed;
				}

				const critDamageReduction = readAbilityVar(self, 'passive', 'CritReductionPercent');
				if (critDamageReduction !== undefined) {
					pipeline.critMultiplierMod = 1 - critDamageReduction;
				}
			},
		},
		preBonus: {
			handler(_self, _stats, { debuffs }) {
				debuffs.cripple = 1;
			},
		},
		postBonus: {
			handler(self, { bonusStats }, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const msPercent = readAbilityVar(self, 'passive', 'CritMoveSpeedPercent', {
						level: self.level.value,
						stats: { bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent } },
					});
					if (msPercent !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += msPercent;
					}
				}
			},
		},
		postTotal: {
			handler(self, { adaptiveForceMeta, totalStats, championPassiveStats, dragonStats, bonusStats, totalMultipliersStats, totalPreMultipliersStats }, { variables, pipeline }) {
				const adPercent = readAbilityVar(self, 'passive', 'TotalADPercent', {
					level: self.level.value,
					stats: {
						total: { attackDamage: totalStats.attackDamage, critChance: totalStats.critChance },
						bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent },
					},
				});
				if (adPercent === undefined) {
					return;
				}

				/* need to add swiftmarch adaptive since it's not in `totalPreMultipliersStats` - it's added to `totalMultipliersStats` */
				const baseAd = totalPreMultipliersStats.attackDamage + (pipeline.swiftmarchAdaptive ?? 0) * adaptiveForceMeta[2];
				applyPostTotalPercentAD(baseAd, adPercent, { championPassiveStats, totalMultipliersStats, totalStats, bonusStats, dragonStats }, { variables, pipeline });
			},
			priority: HOOK_PRIORITIES.postTotal.Jhin,
		},
	},
} satisfies IChampionSpecific<'Jhin'>;
