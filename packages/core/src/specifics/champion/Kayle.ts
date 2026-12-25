import type IKayle from '@lolcalc/data/files/champion/Kayle.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Kayle', typeof IKayle>('passive', 'EnrageMaxStacks');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Kayle', typeof IKayle, 'passive'>()({
			known: {
				AttackSpeedPercent: [],
			},
			calculate(self) {
				return {
					AttackSpeedPercent: {
						value: self.stats.value.championPassive.bonusAttackSpeedPercent,
					},
				};
			},
			meta: {
				PassiveWaveDamage: {
					type: VariableType.magic,
				},
				AttackSpeedPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['LevelForPassiveRank0', 'LevelForPassiveRank1', 'LevelForPassiveRank2', 'LevelForPassiveRank3', 'MSTowardsEnemy', 'EnrageDuration', 'UpgradedAttackRange', 'FinalAttackRange', 'EnrageTotalASPerStack'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { baseStats, championPassiveStats }) {
				const { LevelForPassiveRank1, LevelForPassiveRank3, UpgradedAttackRange, FinalAttackRange } = (self.champion.value! as typeof IKayle).abilities.passive.variants[0]!.dataValues;

				if (self.level.value >= LevelForPassiveRank3[1]!) {
					championPassiveStats.attackRange = FinalAttackRange[1]! - baseStats.attackRange;
				} else if (self.level.value >= LevelForPassiveRank1[1]!) {
					championPassiveStats.attackRange = UpgradedAttackRange[1]! - baseStats.attackRange;
				}
			},
		},
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline }) {
				const attackSpeedPerStack = readAbilityVar(self, 'passive', 'EnrageTotalASPerStack', { level: self.level.value });
				if (attackSpeedPerStack !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = (self.internalData.value.passiveStacks * attackSpeedPerStack) / 100;
				}

				if (self.internalData.value.passiveStacks === passiveMaxStacks(self)) {
					const { MSTowardsEnemy } = (self.champion.value! as typeof IKayle).abilities.passive.variants[0]!.dataValues;
					pipeline.totalBonusPercentMoveSpeed += MSTowardsEnemy[1]!;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Kayle'>;
