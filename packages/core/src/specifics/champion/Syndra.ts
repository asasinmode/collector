import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ISyndra from '@lolcalc/data/files/champion/Syndra.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Syndra', typeof ISyndra>('passive', 'MaxStackAmount');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Syndra', typeof ISyndra, 'passive'>()({
			known: {
				AbilityPower: [],
			},
			calculate(self) {
				return {
					AbilityPower: {
						value: self.stats.value.championPassive.abilityPower ?? 0,
					},
				};
			},
			meta: {
				AbilityPower: {
					isCustom: true,
				},
			},
			uninteresting: ['MaxStackAmount', 'MarkDuration', 'PassiveMarkCooldown', 'PassiveStacksPerLevel', 'StackPerSiege', 'CapstoneAPPerc'],
		}),
	},
	q: {
		/* Q1UpgradeThreshold is from passive */
		variables: defineChampionVariables<'Syndra', typeof ISyndra, 'q', 'Q1UpgradeThreshold'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['SphereDuration', 'Q1UpgradeThreshold', 'Upgrade1MaxAmmo'],
		}),
	},
	w: {
		/* WUpgradeThreshold is from passive */
		variables: defineChampionVariables<'Syndra', typeof ISyndra, 'w', 'WUpgradeThreshold'>()({
			known: {
				f2: [],
				f3: [0, 1],
				EvolvedBonusTrueDamage: [],
			},
			calculate(self) {
				const wUpgradeThreshold = readAbilityVar(self, 'passive', 'WUpgradeThreshold');
				const f3 = wUpgradeThreshold !== undefined ? (self.internalData.value.passiveStacks >= wUpgradeThreshold ? 1 : 0) : Number.NaN;

				const baseDmg = readAbilityVar(self, 'w', 'ThrowDamage');
				const bonusTruePercent = readAbilityVar(self, 'w', 'TOOLTIPONLYPassiveBonusPercent');
				const EvolvedBonusTrueDamage = baseDmg !== undefined && bonusTruePercent !== undefined ? baseDmg * bonusTruePercent : Number.NaN;

				return {
					f2: championAbilityVariableValue('SlowDuration', {
						abilityKey: 'w',
						abilityVariant: self.champion.value!.abilities.w.variants[0]!,
						damageSource: self,
					}),
					f3: {
						value: f3,
					},
					EvolvedBonusTrueDamage: {
						value: EvolvedBonusTrueDamage,
					},
				};
			},
			meta: {
				f2: {
					displayedName: 'SlowDuration',
					type: VariableType.affectedByTenacity,
					roundReplaced: 2,
				},
				ThrowDamage: {
					type: VariableType.magic,
				},
				TotalSlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				EvolvedBonusTrueDamage: {
					type: VariableType.true,
					isCustom: true,
				},
				TOOLTIPONLYPassiveBonusPercent: {
					displayedName: 'BonusTruePercent',
				},
			},
			uninteresting: ['WUpgradeThreshold'],
		}),
	},
	e: {
		/* EUpgradeThreshold is from passive */
		variables: defineChampionVariables<'Syndra', typeof ISyndra, 'e', 'EUpgradeThreshold'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
				UpgradedSlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				UpgradedSlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['EUpgradeThreshold'],
		}),
	},
	r: {
		/* RUpgradeThreshold is from passive */
		variables: defineChampionVariables<'Syndra', typeof ISyndra, 'r', 'RUpgradeThreshold'>()({
			known: {
				ExecutesBelowHP: [],
			},
			calculate(self, target) {
				const thresholdPercent = readAbilityVar(self, 'r', 'UpgradeExecuteThreshold');
				return {
					ExecutesBelowHP: {
						value: thresholdPercent !== undefined ? thresholdPercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				DamageCalc: {
					type: VariableType.magic,
				},
				MaxDamageCalc: {
					type: VariableType.magic,
				},
				ExecutesBelowHP: {
					isCustom: true,
				},
			},
			uninteresting: ['QHastePerRank', 'RUpgradeThreshold', 'UpgradeExecuteThreshold'],
		}),
	},
	calculateHooks: {
		onTotalPreMultipliers: {
			handler(self, { championPassiveStats, totalMultipliersStats }, { pipeline }) {
				if (self.internalData.value.passiveStacks === passiveMaxStacks(self)) {
					const apIncrease = readAbilityVar(self.champion.value!, 'passive', 'CapstoneAPPerc', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (apIncrease !== undefined) {
						championPassiveStats.abilityPower = pipeline.apMultipliersBase * apIncrease;
						totalMultipliersStats.abilityPower += championPassiveStats.abilityPower;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Syndra'>;
