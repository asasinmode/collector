import type IZeri from '@lolcalc/data/files/champion/Zeri.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			rActive: clampInt(self.internalData.value.rActive, 1),
			rStacks: nonNegInt(self.internalData.value.rStacks),
		};
	},
	passive: {
		/* MinDamage and PassiveMaxDamage are from Q */
		variables: defineChampionVariables<'Zeri', typeof IZeri, 'passive', 'MinDamage' | 'PassiveMaxDamage'>()({
			known: {
				TotalFullChargeDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'q', 'PassiveMaxDamage');
				const percentHPDmg = readAbilityVar(self, 'q', 'PassiveMaxChargePercentHealth');
				return {
					TotalFullChargeDamage: {
						value: baseDamage !== undefined && percentHPDmg !== undefined ? baseDamage + (target?.stats.value.total.hp ?? 0) * percentHPDmg : Number.NaN,
					},
				};
			},
			meta: {
				TotalFullChargeDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				MinDamage: {
					type: VariableType.magic,
				},
				PassiveMaxDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
	q: {
		variables: defineChampionVariables<'Zeri', typeof IZeri, 'q'>()({
			known: {
				BonusAD: [],
			},
			calculate(self) {
				return {
					BonusAD: {
						value: self.stats.value.championPassive.attackDamage ?? 0,
					},
				};
			},
			meta: {
				ActiveDamageThatCanCrit: {
					type: VariableType.physical,
				},
				BonusAD: {
					isCustom: true,
				},
			},
			uninteresting: ['NumberOfMissiles', 'ExcessAttackSpeedToADMult', 'AttackSpeedCap'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Zeri', typeof IZeri, 'w'>()({
			staticKnown: {
				WallCritDamage: ['TODO'],
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				WallDamage: {
					type: VariableType.physical,
					modifyMeta: {
						isNativeCrit: true,
					},
				},
				WallCritDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						isNativeCrit: true,
					},
				},
			},
			uninteresting: ['CriticalEffectiveness'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Zeri', typeof IZeri, 'e'>()({
			meta: {
				BonusDamageTotal: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['BuffDuration', 'CDReductionPerHit', 'CritCDReductionPerHit', 'CritScalingMod'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Zeri', typeof IZeri, 'r'>()({
			meta: {
				TotalActiveDamage: {
					type: VariableType.magic,
				},
				ChainPhysicalDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['BaseASPercent', 'BaseBonusMS', 'RDuration', 'MaxHyperchargeDuration', 'MSPercent'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (!self.internalData.value.rActive) {
					return;
				}

				const ultBonusMS = readAbilityVar(self, 'r', 'BaseBonusMS');
				if (ultBonusMS !== undefined) {
					pipeline.totalBonusPercentMoveSpeed += ultBonusMS;
				}

				if (self.internalData.value.rStacks) {
					const stackMS = readAbilityVar(self, 'r', 'MSPercent');
					if (stackMS !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += self.internalData.value.rStacks * stackMS;
					}
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { totalPreMultipliersStats, baseStats, championPassiveStats, bonusStats }, { pipeline, debug }) {
				let excessAS = 0;

				const passiveASCap = readAbilityVar(self, 'q', 'AttackSpeedCap');
				if (passiveASCap !== undefined) {
					pipeline.attackSpeedCap = passiveASCap;
					excessAS = Math.max(0, totalPreMultipliersStats.attackSpeed - passiveASCap);
				}
				debug.zeriExcessAS = excessAS;

				const asToAD = readAbilityVar(self, 'q', 'ExcessAttackSpeedToADMult');
				if (asToAD !== undefined) {
					const excessASPercent = excessAS / baseStats.attackSpeedRatio;
					debug.zeriExcessASPercent = excessASPercent;
					/* passive calculates off of excess bonus % attack speed, so convert raw excess as to it */
					championPassiveStats.attackDamage = excessASPercent * asToAD * 100;
					bonusStats.attackDamage += championPassiveStats.attackDamage;
					totalPreMultipliersStats.attackDamage += championPassiveStats.attackDamage;

					pipeline.bloodmailRetributionExcludedAd += championPassiveStats.attackDamage * pipeline.midQuestMultiplier;
				}

				if (!self.internalData.value.rActive) {
					return;
				}

				const ultASPercent = readAbilityVar(self, 'r', 'BaseASPercent');
				if (ultASPercent !== undefined) {
					pipeline.attackSpeedCap += ultASPercent * baseStats.attackSpeedRatio;
					championPassiveStats.bonusAttackSpeedPercent = ultASPercent;
					championPassiveStats.attackSpeed = baseStats.attackSpeedRatio * ultASPercent;
					totalPreMultipliersStats.attackSpeed += championPassiveStats.attackSpeed;
					totalPreMultipliersStats.bonusAttackSpeedPercent += ultASPercent;
					bonusStats.bonusAttackSpeedPercent = ultASPercent;
					bonusStats.attackSpeed += championPassiveStats.attackSpeed;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Zeri'>;
