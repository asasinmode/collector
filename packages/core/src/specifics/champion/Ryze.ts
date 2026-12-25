import type { DetectChampionVariables } from '@lolcalc/core/types.js';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IRyze from '@lolcalc/data/files/champion/Ryze.json';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Ryze', typeof IRyze, 'passive'>()({
			known: {
				PassiveMana: [],
			},
			calculate(self) {
				return {
					PassiveMana: {
						value: self.stats.value.variables.ryzePMana ?? 0,
					},
				};
			},
			meta: {
				PassiveMana: {
					isCustom: true,
				},
			},
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalStats, bonusStats, itemPassivesStats, itemTotalStats, championPassiveStats, dragonStats, dragonStatMultipliers }, { variables, pipeline, debug }) {
				const apToMana = championAbilityVariableValue('PercentManaIncrease' satisfies DetectChampionVariables<typeof IRyze, 'passive'>, {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					allAbilitiesVariants: self.allAbilityVariants.value,
					damageSource: self,
				});

				if (typeof apToMana.value !== 'number') {
					console.warn('[CHAMPION_SPECIFICS ryze] failed to resolve PercentManaIncrease variable', apToMana);
					return;
				}

				const seraphManaToAp = pipeline.archangelSeraphManaToAp ?? 0;
				const approachFimbulManaToHp = pipeline.approachFimbulManaToHp ?? 0;
				const riftmakerBonusHPToAP = pipeline.riftmakerBonusHPToAP ?? 0;

				const totalApMultiplier = (pipeline.totalItemApMultipliers ?? 1) + (dragonStatMultipliers?.abilityPower ?? 0) + (pipeline.midQuestMultiplier ?? 0);

				const effectiveManaToAp = seraphManaToAp + approachFimbulManaToHp * riftmakerBonusHPToAP;

				const apToManaRatio = apToMana.value / 10_000;
				const loopDivisor = 1 - totalStats.mana * apToManaRatio * effectiveManaToAp * totalApMultiplier;

				const percentManaIncrease = (totalStats.abilityPower / loopDivisor) * apToManaRatio;
				debug.ryzePassivePercentManaIncrease = percentManaIncrease;
				const passiveMana = totalStats.mana * percentManaIncrease;
				variables.ryzePMana = passiveMana;

				const passiveHp = passiveMana * approachFimbulManaToHp;
				const basePassiveAp = passiveMana * seraphManaToAp + passiveHp * riftmakerBonusHPToAP;
				let passiveAd = passiveMana * (pipeline.manaMuraManaToAd ?? 0);

				totalStats.mana += passiveMana;
				bonusStats.mana += passiveMana;
				championPassiveStats.mana = passiveMana;

				if (passiveHp > 0) {
					championPassiveStats.hp = passiveHp;
					totalStats.hp += passiveHp;
					bonusStats.hp += passiveHp;

					variables.approachFimbulAwe = (variables.approachFimbulAwe ?? 0) + passiveHp;
				}

				if (passiveAd) {
					const dragonAd = passiveAd * dragonStatMultipliers.attackDamage;
					dragonStats.attackDamage = (dragonStats.attackDamage ?? 0) + dragonAd;
					passiveAd += dragonAd;

					if (pipeline.midQuestMultiplier) {
						const midQuestAd = passiveAd * pipeline.midQuestMultiplier;
						variables.midQuestAd! += midQuestAd;
						passiveAd += midQuestAd;
					}

					championPassiveStats.attackDamage = passiveAd;
					totalStats.attackDamage += passiveAd;
					bonusStats.attackDamage += passiveAd;

					if (pipeline.manaMuraManaToAd) {
						variables.manaMuraAwe! += passiveMana * pipeline.manaMuraManaToAd;
					}
					if (pipeline.bloodmailTyrannyBonusHpToAd) {
						variables.bloodmailTyranny! += passiveHp * pipeline.bloodmailTyrannyBonusHpToAd;
					}
				}

				if (basePassiveAp > 0) {
					const multipliedPassiveAp = basePassiveAp * totalApMultiplier;

					totalStats.abilityPower += multipliedPassiveAp;
					bonusStats.abilityPower += multipliedPassiveAp;
					championPassiveStats.abilityPower = multipliedPassiveAp;

					pipeline.apMultipliersBase += basePassiveAp;

					if (seraphManaToAp > 0) {
						const seraphBaseAp = passiveMana * seraphManaToAp;
						variables.archangelSeraphAwe = (variables.archangelSeraphAwe ?? 0) + seraphBaseAp;
						itemPassivesStats.abilityPower += seraphBaseAp;
						itemTotalStats.abilityPower += seraphBaseAp;
					}

					if (riftmakerBonusHPToAP > 0) {
						const riftmakerBaseAp = passiveHp * riftmakerBonusHPToAP;
						variables.riftmakerVoidInfusion = (variables.riftmakerVoidInfusion ?? 0) + riftmakerBaseAp;
						itemPassivesStats.abilityPower += riftmakerBaseAp;
						itemTotalStats.abilityPower += riftmakerBaseAp;
					}

					if (pipeline.rabadonApMultiplier) {
						const rabadonBonusAp = basePassiveAp * pipeline.rabadonApMultiplier;
						variables.rabadonMagicalOpus = (variables.rabadonMagicalOpus ?? 0) + rabadonBonusAp;
						itemPassivesStats.abilityPower += rabadonBonusAp;
						itemTotalStats.abilityPower += rabadonBonusAp;
					}

					if (pipeline.blackfireTorchBBlazeMultiplier) {
						const bBlazeBonusAp = basePassiveAp * pipeline.blackfireTorchBBlazeMultiplier;
						itemPassivesStats.abilityPower += bBlazeBonusAp;
						itemTotalStats.abilityPower += bBlazeBonusAp;
					}
					if (pipeline.midQuestMultiplier) {
						variables.midQuestAp! += basePassiveAp * pipeline.midQuestMultiplier;
					}
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Ryze,
		},
	},
} satisfies IChampionSpecific<'Ryze'>;
