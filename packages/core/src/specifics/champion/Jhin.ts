import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IJhin from '@lolcalc/data/files/champion/Jhin.json';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { beforeOnHitDisclaimer, defineChampionVariables } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clamp(0, Math.round(self.internalData.value.isPassiveMSActive ?? 0), 1),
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
				const executePercent = championAbilityVariableValue('FourthShotExecutePercent', {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				});
				if (typeof executePercent.value === 'number') {
					const targetMaxHP = target?.stats.value.total.hp ?? 0;
					const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
					const targetMissingHP = targetMaxHP - targetCurrentHP;
					FourthShotExecuteDamage = executePercent.value * targetMissingHP;
				} else {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate passive fourth shot execute damage', executePercent);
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
				const qParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'q',
					abilityVariant: self.champion.value!.abilities.q.variants[0]!,
					damageSource: self,
				};
				const totalDamage = championAbilityVariableValue('TotalDamage', qParams);
				const percentAmpOnKill = championAbilityVariableValue('PercentAmpOnKill', qParams);
				const numberOfBounces = championAbilityVariableValue('NumberOfBounces', qParams);
				if (typeof totalDamage.value === 'number' && typeof percentAmpOnKill.value === 'number' && typeof numberOfBounces.value === 'number') {
					BonusDamagePerBounce = totalDamage.value * percentAmpOnKill.value;
					/* additive +35% per kill (1.00x / 1.35x / 1.70x / 2.05x) in Stage 1; see packages/core/docs/special_mechanics.md#jhin */
					MaxDamage = totalDamage.value + BonusDamagePerBounce * numberOfBounces.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate q max damage', { totalDamage, percentAmpOnKill, numberOfBounces });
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
				const rParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'r',
					abilityVariant: self.champion.value!.abilities.r.variants[0]!,
					damageSource: self,
				};
				const damageMin = championAbilityVariableValue('DamageCalc', rParams);
				const damageMax = championAbilityVariableValue('MaxIncreaseCalc', rParams);
				const fourthShotMultiplier = championAbilityVariableValue('FourthShotMultiplier', rParams);
				if (typeof damageMin.value === 'number' && typeof damageMax.value === 'number' && typeof fourthShotMultiplier.value === 'number') {
					const targetMaxHP = target?.stats.value.total.hp ?? 0;
					const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
					const targetMissingHPPercent = targetMaxHP > 0 ? (targetMaxHP - targetCurrentHP) / targetMaxHP : 0;
					ShotDamage = damageMin.value + (damageMax.value - damageMin.value) * targetMissingHPPercent;
					/* 4th shot ignores Jhin's -25% passive crit penalty on both base (200%) and IE (+30% -> 230%); see `packages/core/docs/special_mechanics.md#jhin`. */
					const fourthShotCritMult = 1 + (fourthShotMultiplier.value - 1) * (1 + self.stats.value.bonus.critDamageMultiplier);
					FourthShotDamage = ShotDamage * fourthShotCritMult;
				} else {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate r damage', { damageMin, damageMax, fourthShotMultiplier });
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
			handler(self, { bonusStats, baseStats }, { calculatedVariables }) {
				const params: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};
				const asPerLevel = championAbilityVariableValue('PercentAttackSpeedPerLevel', params);

				if (typeof asPerLevel.value === 'number') {
					const bonusASPercent = asPerLevel.value * (self.level.value - 1);
					bonusStats.attackSpeed += bonusASPercent * baseStats.attackSpeed;
				} else {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate passive attack speed per level', asPerLevel);
				}

				const critDamageReduction = championAbilityVariableValue('CritReductionPercent', params);
				if (typeof critDamageReduction.value === 'number') {
					calculatedVariables.critMultiplierMod = 1 - critDamageReduction.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate passive attack speed per level', critDamageReduction);
				}
			},
		},
		preBonus: {
			handler(_self, _stats, { debuffs }) {
				debuffs.cripple = 1;
			},
		},
		postBonus: {
			handler(self, { bonusStats }, { calculatedVariables }) {
				if (self.internalData.value.isPassiveMSActive) {
					const msPercent = championAbilityVariableValue('CritMoveSpeedPercent', {
						abilityKey: 'passive',
						abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
						allAbilitiesVariants: self.allAbilityVariants.value,
						damageSource: {
							level: { value: self.level.value },
							stats: {
								value: { bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent } },
							},
						} as DamageSource,
					});

					if (typeof msPercent.value === 'number') {
						calculatedVariables.totalBonusPercentMoveSpeed += msPercent.value;
					} else {
						console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate passive bonus ms', msPercent);
					}
				}
			},
		},
		postTotal: {
			handler(self, { adaptiveForceMeta, totalStats, championPassiveStats, dragonStats, bonusStats, totalMultipliersStats, totalPreMultipliersStats }, { calculatedVariables }) {
				const adPercent = championAbilityVariableValue('TotalADPercent', {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					allAbilitiesVariants: self.allAbilityVariants.value,
					damageSource: {
						level: { value: self.level.value },
						stats: {
							value: {
								total: { attackDamage: totalStats.attackDamage, critChance: totalStats.critChance },
								bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent },
							},
						},
					} as DamageSource,
				});

				if (typeof adPercent.value !== 'number') {
					console.warn('[CHAMPION_SPECIFICS jhin] failed to calculate passive total ad percent', adPercent);
					return;
				}

				/* need to add swiftmarch adaptive since it's not in `totalPreMultipliersStats` - it's added to `totalMultipliersStats` */
				const passiveAd = (totalPreMultipliersStats.attackDamage + (calculatedVariables.swiftmarchAdaptive ?? 0) * adaptiveForceMeta[2]) * adPercent.value;

				if (calculatedVariables.midQuestMultiplier) {
					const preMultiplierBonusAd = bonusStats.attackDamage - (dragonStats.attackDamage ?? 0) - (calculatedVariables.midQuestAd ?? 0);
					const midQuestAd = preMultiplierBonusAd * calculatedVariables.midQuestMultiplier * adPercent.value;

					calculatedVariables.midQuestAd = (calculatedVariables.midQuestAd ?? 0) + midQuestAd;
					totalMultipliersStats.attackDamage += midQuestAd;
					totalStats.attackDamage += midQuestAd;
					bonusStats.attackDamage += midQuestAd;
					calculatedVariables.bloodmailRetributionExcludedAd += midQuestAd;
				}

				championPassiveStats.attackDamage = passiveAd;
				totalMultipliersStats.attackDamage += passiveAd;
				totalStats.attackDamage += passiveAd;
				bonusStats.attackDamage += passiveAd;

				calculatedVariables.bloodmailRetributionExcludedAd += passiveAd;
			},
			priority: HOOK_PRIORITIES.postTotal.Jhin,
		},
	},
} satisfies IChampionSpecific<'Jhin'>;
