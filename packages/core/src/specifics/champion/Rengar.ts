import type IRengar from '@lolcalc/data/files/champion/Rengar.json';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = 6;

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks),
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Rengar', typeof IRengar, 'passive'>()({
			known: {
				BonusADPercent: [],
				BonusAD: [],
			},
			calculate(self) {
				return {
					BonusADPercent: {
						value: self.internalData.value.passiveStacks ** 2,
					},
					BonusAD: {
						value: self.stats.value.championPassive.attackDamage ?? 0,
					},
				};
			},
			meta: {
				BonusADPercent: {
					isCustom: true,
					resultsIsPercentage: true,
				},
				BonusAD: {
					isCustom: true,
				},
			},
			uninteresting: ['MaxFerocity', 'EmpoweredMSDuration', 'InCombatTimer'],
		}),
	},
	e: {
		omittedVariantObjectNames: ['RengarEEmp'],
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const bonusMS = readAbilityVar(self, 'passive', 'EmpoweredMS');
					if (bonusMS !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += bonusMS;
					}
				}
			},
		},
		postTotal: {
			handler(self, { championPassiveStats, dragonStatMultipliers, itemPassivesStats, itemTotalStats, dragonStats, totalStats, bonusStats, totalMultipliersStats }, { variables, pipeline }) {
				const bonusADPercent = self.internalData.value.passiveStacks ** 2 / 100;
				if (!bonusADPercent) {
					return;
				}

				const dragonMult = dragonStatMultipliers?.attackDamage ?? 0;
				const midQuestMult = pipeline.midQuestMultiplier;
				const bloodmailMult = pipeline.bloodmailRetributionPercentage ?? 0;

				const dDragon = dragonMult;
				const dMidQuest = (1 + dragonMult) * midQuestMult;
				const dBloodmail = (1 + midQuestMult) * bloodmailMult;

				const K1 = dDragon + dMidQuest + dBloodmail;
				const denominator = 1 - bonusADPercent * K1;
				const passiveAd = (bonusADPercent * bonusStats.attackDamage) / (denominator > 0 ? denominator : 1);

				championPassiveStats.attackDamage = passiveAd;
				totalMultipliersStats.attackDamage += passiveAd;
				totalStats.attackDamage += passiveAd;
				bonusStats.attackDamage += passiveAd;

				if (midQuestMult) {
					const midQuestDiff = passiveAd * dMidQuest;
					variables.midQuestAd = (variables.midQuestAd ?? 0) + midQuestDiff;
					totalMultipliersStats.attackDamage += midQuestDiff;
					bonusStats.attackDamage += midQuestDiff;
					totalStats.attackDamage += midQuestDiff;
				}

				if (dragonMult) {
					const dragonDiff = passiveAd * dDragon;
					dragonStats.attackDamage! += dragonDiff;
					totalMultipliersStats.attackDamage += dragonDiff;
					bonusStats.attackDamage += dragonDiff;
					totalStats.attackDamage += dragonDiff;
				}

				if (bloodmailMult) {
					const bloodmailDiff = passiveAd * dBloodmail;
					variables.bloodmailRetribution! += bloodmailDiff;
					itemPassivesStats.attackDamage += bloodmailDiff;
					itemTotalStats.attackDamage += bloodmailDiff;
					totalMultipliersStats.attackDamage += bloodmailDiff;
					bonusStats.attackDamage += bloodmailDiff;
					totalStats.attackDamage += bloodmailDiff;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Rengar,
		},
	},
} satisfies IChampionSpecific<'Rengar'>;
