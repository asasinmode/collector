import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import { simpleFormattingGameAbilityImage } from '@lolcalc/core/misc.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import { imgUrl, ITEMS_BY_NAME } from '@lolcalc/data';
import type IBelveth from '@lolcalc/data/files/champion/Belveth.json';
import { formatImagePath } from '@lolcalc/data/meta.ts';
import { AbilityType, ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import type { IChampionRole } from '@lolcalc/shared/types.js';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { clampInt, cooldownReductionPercentageFromHaste, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

function calculateDevourMaxHP(self: DamageSource<'Belveth'>, bonusAD: number, totalAP: number) {
	const maxHP = championAbilityVariableValue('MaxHealthOnDevour', {
		abilityKey: 'r',
		abilityVariant: self.champion.value!.abilities.r.variants[0]!,
		allAbilitiesVariants: self.allAbilityVariants.value,
		abilityLevel: self.abilityLevels.value.r,
		damageSource: {
			stats: {
				value: {
					total: { abilityPower: totalAP },
					bonus: { attackDamage: bonusAD },
				},
			},
		} as DamageSource,
	});
	if (typeof maxHP.value !== 'number') {
		console.warn('[CHAMPION_SPECIFICS Belveth] failed to calculate true form max hp', maxHP);
		return undefined;
	}
	return { value: maxHP.value, calculatesFrom: maxHP.calculatesFrom };
}

export default {
	abilityResourceStartAt: 0,
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Belveth', typeof IBelveth, 'passive'>()({
			known: {
				'{7f3c01cf}': [],
			},
			calculate(self) {
				return {
					'{7f3c01cf}': {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				'{7f3c01cf}': {
					isCustom: true,
					displayedName: 'Stacks',
				},
				TotalAttackSpeedFromStacks: {
					/* game doesn't show any of these */
					extendedEquals: undefined,
					calculatesFrom: [],
				},
			},
			uninteresting: ['SheenSpeedPerStack', 'SheenDuration', 'MonsterStacks', 'ChampionStacks'],
		}),
	},
	q: {
		modifyVariantData(abillityVariant, _binData, variantData) {
			if (variantData.mSpell?.mImgIconName) {
				abillityVariant.image = formatImagePath(variantData.mSpell.mImgIconName.at(-1));
			}
		},
		variables: defineChampionVariables<'Belveth', typeof IBelveth, 'q'>()({
			known: {
				f1: [],
				TotalMonsterDamage: [],
			},
			calculate(self) {
				let f1 = readAbilityVar(self, 'q', 'PerSideCooldown') ?? Number.NaN;
				const perSideASToAHRatio = readAbilityVar(self, 'q', 'PerSideCDAttackSpeedMultiplier');
				if (perSideASToAHRatio !== undefined) {
					const haste = (self.stats.value.total.bonusAttackSpeedPercent - (self.stats.value.variables.belvethPostAbilityBonusAS ?? 0)) * perSideASToAHRatio * 100;
					const cdr = cooldownReductionPercentageFromHaste(haste);
					f1 *= 1 - cdr / 100;
				}
				const baseDamage = readAbilityVar(self, 'q', 'BaseDamage');
				const monsterMod = readAbilityVar(self, 'q', 'MonsterMod');

				return {
					f1: {
						value: f1,
						roundReplaced: 1,
					},
					TotalMonsterDamage: {
						value: baseDamage !== undefined && monsterMod !== undefined ? baseDamage + monsterMod : Number.NaN,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'PerSideCD',
				},
				BaseDamage: {
					type: VariableType.physical,
				},
				TotalMonsterDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['PerSideCDAttackSpeedMultiplier', 'MonsterMod'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Belveth', typeof IBelveth, 'w'>()({
			meta: {
				Damage: {
					type: VariableType.magic,
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['Duration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Belveth', typeof IBelveth, 'e'>()({
			known: {
				'f2.0': [],
			},
			calculate(self) {
				return {
					'f2.0': {
						value: readAbilityVar(self, 'e', 'TotalStrikes'),
					},
				};
			},
			meta: {
				'f2.0': {
					displayedName: 'TotalStrikes',
				},
				DamagePerStrike: {
					type: VariableType.physical,
				},
				MaxDamagePerStrikeTooltip: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['TotalDuration', 'OnHitRatio', 'MonsterMod'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Belveth', typeof IBelveth, 'r'>()({
			known: {
				TotalComputedExplosionDamage: [],
				ComputedMaxHealthDevour: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'r', 'TotalExplosionDamage');
				const missingHealthPercent = readAbilityVar(self, 'r', 'MissingHealthDamage');
				const TotalComputedExplosionDamage =
					baseDamage !== undefined && missingHealthPercent !== undefined ? baseDamage + Math.max(0, (target?.stats.value.total.hp ?? 0) - (target?.currentHealth.value ?? 0)) * missingHealthPercent : Number.NaN;

				return {
					TotalComputedExplosionDamage: {
						value: TotalComputedExplosionDamage,
					},
					ComputedMaxHealthDevour: {
						value: self.stats.value.variables.belvethDevourBonusHP ?? 0,
					},
				};
			},
			meta: {
				FinalOnHitDamage: {
					type: VariableType.true,
				},
				TotalExplosionDamage: {
					type: VariableType.true,
					displayedName: 'ExplosionDamage',
				},
				TotalComputedExplosionDamage: {
					isCustom: true,
					type: VariableType.true,
					displayedName: 'TotalDamage',
				},
				MaxMonsterOnHitTooltip: {
					type: VariableType.true,
				},
				BaseMaxHealth: {
					type: VariableType.heal,
				},
				MaxHealthOnDevour: {
					displayedName: 'TooltipMaxHealthOnDevour',
				},
				ComputedMaxHealthDevour: {
					isCustom: true,
					displayedName: 'MaxHealthOnDevour',
					additionalInfo: `The in game tooltip <var>TooltipMaxHealthOnDevour</var> shows an incorrect value. <scalehealth>HP</scalehealth> from Belveth's true form doesn't actually scale with <scalead>attack damage</scalead> and <scaleap>ability power</scaleap> from adaptive force shards, [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.swiftmarch))} Swiftmarch](https://wiki.leagueoflegends.com/en-us/Swiftmarch), [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.riftmaker))}Riftmaker's](https://wiki.leagueoflegends.com/en-us/Riftmaker) [Void Infusion](https://wiki.leagueoflegends.com/en-us/Named_item_effect#Void_Infusion), [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.dragon, 'Infernal', 'stack'))}Infernal Might](https://wiki.leagueoflegends.com/en-us/Dragon_Slayer), or [<img src="${imgUrl(`game/assets/ux/lol/rolequest_icon${'mid' satisfies IChampionRole}_complete.png`)}" width="64" height="64" alt="mid quest completed icon">mid quest's](https://wiki.leagueoflegends.com/en-us/Role_Quests#Quests) multipliers.`,
				},
			},
			uninteresting: ['PassiveStacksOnDevour', 'MissingHealthDamage', 'SteroidDuration', 'SteroidDurationUpgrade', 'StackThresholdForUpgrade', 'StackThresholdForPermanent', 'TotalASMod', 'VoidlingHPScale', 'VoidlingADScale'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { baseStats, championPassiveStats }, { pipeline }) {
				pipeline.attackSpeedCap = Number.POSITIVE_INFINITY;

				const firstDurationIncreaseThreshold = readAbilityVar(self, 'r', 'StackThresholdForUpgrade');
				const firstDurationIncrease = readAbilityVar(self, 'r', 'SteroidDurationUpgrade');
				const secondDurationIncreaseThreshold = readAbilityVar(self, 'r', 'StackThresholdForPermanent');
				if (firstDurationIncreaseThreshold !== undefined && secondDurationIncreaseThreshold !== undefined && firstDurationIncrease !== undefined) {
					if (self.internalData.value.passiveStacks >= secondDurationIncreaseThreshold) {
						baseStats.mana = 1;
					} else if (self.internalData.value.passiveStacks >= firstDurationIncreaseThreshold) {
						baseStats.mana = firstDurationIncrease;
					}
				}

				if (self.currentAbilityResource.value && self.abilityLevels.value.r) {
					const trueFormRange = readAbilityVar(self, 'r', 'BonusAARange');
					if (trueFormRange !== undefined) {
						championPassiveStats.attackRange = trueFormRange;
					}
				}
			},
		},
		postItemTotal: {
			handler(self, { itemTotalStats }, { variables, pipeline }) {
				if (!self.currentAbilityResource.value || !self.abilityLevels.value.r || !pipeline.riftmakerBonusHPToAP) {
					return;
				}
				const apMult = (pipeline.rabadonApMultiplier ?? 0) + (pipeline.blackfireTorchBBlazeMultiplier ?? 0);
				if (!apMult) {
					return;
				}

				const ultUsedBonusAD = itemTotalStats.attackDamage;
				const ultUsedTotalAP = itemTotalStats.abilityPower - (variables.riftmakerVoidInfusion ?? 0) * pipeline.totalItemApMultipliers;
				const maxHP = calculateDevourMaxHP(self, ultUsedBonusAD, ultUsedTotalAP);
				if (maxHP === undefined) {
					return;
				}

				let devourHP = maxHP.value;
				const hpADScaling = maxHP.calculatesFrom?.[1]?.value;
				if (pipeline.bloodmailTyrannyBonusHpToAd && typeof hpADScaling === 'number') {
					devourHP /= 1 - hpADScaling * pipeline.bloodmailTyrannyBonusHpToAd;
				}

				/*
				 * Bel'Veth R bonus HP -> Riftmaker -> Rabadon/Blackfire Torch AP counts toward adaptive force check (only the multiplied portion, not Riftmaker's base AP)
				 * this is a slight approximation that misses a few things but they are so small it should be ok to not cover them
				 */
				pipeline.additionalAdaptiveForceCheckAp += devourHP * pipeline.riftmakerBonusHPToAP * apMult;
			},
			priority: HOOK_PRIORITIES.postItemTotal.Belveth,
		},
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				const { passiveStacks, hasPassiveStack } = self.internalData.value;
				championPassiveStats.bonusAttackSpeedPercent = 0;

				if (hasPassiveStack) {
					const sheenBonusAS = readAbilityVar(self, 'passive', 'SheenSpeedPerStack');
					if (sheenBonusAS !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent += sheenBonusAS;
						variables.belvethPostAbilityBonusAS = sheenBonusAS;
					}
				}

				const asPerStack = readAbilityVar(self, 'passive', 'AttackSpeedPerStack');
				if (asPerStack !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent += (passiveStacks * asPerStack) / 100;
				}

				if (self.currentAbilityResource.value && self.abilityLevels.value.r) {
					const totalASMult = readAbilityVar(self, 'r', 'TotalASMod');
					if (totalASMult !== undefined) {
						pipeline.totalAttackSpeedMult = totalASMult;
					}
				}
			},
		},
		postTotal: {
			handler(self, { itemPassivesStats, itemTotalStats, dragonStats, runeShardStats, totalStats, totalPreMultipliersStats, totalMultipliersStats, dragonStatMultipliers, bonusStats, championPassiveStats }, { variables, pipeline }) {
				if (!self.currentAbilityResource.value || !self.abilityLevels.value.r) {
					return;
				}

				/* the actual values used in belveth's true form hp scaling - stats from some sources are ignored */
				const ultUsedBonusAD = bonusStats.attackDamage - totalMultipliersStats.attackDamage /* infernal, mid quest & swiftmarch excluded */ - (runeShardStats.attackDamage ?? 0); /* adaptive force shards excluded */
				const ultUsedTotalAP =
					totalStats.abilityPower -
					totalMultipliersStats.abilityPower /* infernal, mid quest & swiftmarch excluded */ -
					((variables.riftmakerVoidInfusion ?? 0) + (runeShardStats.abilityPower ?? 0)) * pipeline.totalItemApMultipliers; /* riftmaker & adaptive force shards excluded */

				const maxHP = calculateDevourMaxHP(self, ultUsedBonusAD, ultUsedTotalAP);
				if (maxHP === undefined) {
					return;
				}

				let devourHP = maxHP.value;
				const hpADScaling = maxHP.calculatesFrom?.[1]?.value;
				if (pipeline.bloodmailTyrannyBonusHpToAd && typeof hpADScaling === 'number') {
					/*
					 * Overlord's Bloodmail Tyranny loops into Bel'Veth R bonus HP, and Retribution also contributes via `(ultUsedBonusAD + tyrannyFromUlt + 25) * retributionPercent`
					 * the +25 ad offset is a magic number that was empirically isolated across 26.18/26.23 in-game tests
					 */
					const { MissingHealthAD: maxRetribution, MissingHealthThreshold: missingHealthThreshold } = ITEMS_BY_NAME.overlordsBloodmail?.dataValues;
					const preUltHP = totalStats.hp;
					const baseDevourHP = maxHP.value;

					for (let i = 0; i < 10; i++) {
						const totalHP = Math.max(preUltHP + devourHP, 1);
						const currentHealthP = Math.min(1, self.currentHealth.value / totalHP);
						const retributionPercent = maxRetribution * Math.min(1, (1 - currentHealthP) / missingHealthThreshold);
						const tyrUltAD = devourHP * pipeline.bloodmailTyrannyBonusHpToAd;
						const retributionAD = (ultUsedBonusAD + tyrUltAD + 25) * retributionPercent;
						const nextDevourHP = baseDevourHP + hpADScaling * (tyrUltAD + retributionAD);
						if (Math.abs(nextDevourHP - devourHP) < 1e-9) {
							devourHP = nextDevourHP;
							break;
						}
						devourHP = nextDevourHP;
					}
				}

				variables.belvethDevourBonusHP = devourHP;

				championPassiveStats.hp = devourHP;
				totalStats.hp += devourHP;
				bonusStats.hp += devourHP;

				if (pipeline.riftmakerBonusHPToAP) {
					let infusion = championPassiveStats.hp * pipeline.riftmakerBonusHPToAP;

					totalPreMultipliersStats.abilityPower += infusion;
					variables.riftmakerVoidInfusion! += infusion;
					if (pipeline.apMultipliersBase) {
						pipeline.apMultipliersBase += infusion;
					}

					let multValue = 0;
					if (pipeline.rabadonApMultiplier) {
						const value = infusion * pipeline.rabadonApMultiplier;
						variables.rabadonMagicalOpus! += value;
						multValue += value;
					}
					if (pipeline.blackfireTorchBBlazeMultiplier) {
						const value = infusion * pipeline.blackfireTorchBBlazeMultiplier;
						multValue += value;
					}
					if (dragonStatMultipliers.abilityPower) {
						const value = infusion * dragonStatMultipliers.abilityPower;
						dragonStats.abilityPower! += value;
						multValue += value;
					}
					if (pipeline.midQuestMultiplier) {
						const value = infusion * pipeline.midQuestMultiplier;
						variables.midQuestAp! += value;
						multValue += value;
					}
					infusion += multValue;

					itemPassivesStats.abilityPower += infusion;
					itemTotalStats.abilityPower += infusion;
					totalStats.abilityPower += infusion;
					bonusStats.abilityPower += infusion;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Belveth,
		},
	},
} satisfies IChampionSpecific<'Belveth'>;
