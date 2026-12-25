import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type ISenna from '@lolcalc/data/files/champion/Senna.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

function getPassiveBonusOnHitDamage(self: DamageSource<'Senna'>): number {
	return readAbilityVar(self, 'passive', 'BonusOnHitDamage') ?? Number.NaN;
}

export default {
	statsDependOnTarget: true,
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
			passiveStealTargetMS: clampInt(self.internalData.value.passiveStealTargetMS, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Senna', typeof ISenna, 'passive'>()({
			known: {
				'{e88568f8}': [0],
				SiphonCurrentHealthDamage: [],
				MoveSpeedFromTarget: [],
				SoulsAD: [],
				SoulsRange: [],
				SoulsLifesteal: [],
				BonusOnHitDamageOnCrit: [],
			},
			calculate(self, target) {
				const siphonHpPercent = readAbilityVar(self, 'passive', 'BonusCurentHealthDamage');
				const SiphonCurrentHealthDamage = siphonHpPercent !== undefined ? (siphonHpPercent / 100) * (target?.stats.value.total.hp ?? 0) : Number.NaN;

				return {
					'{e88568f8}': {
						value: self.internalData.value.passiveStacks,
					},
					SiphonCurrentHealthDamage: {
						value: SiphonCurrentHealthDamage,
					},
					MoveSpeedFromTarget: {
						value: self.stats.value.championPassive.moveSpeed ?? 0,
					},
					SoulsAD: {
						value: self.stats.value.championPassive.attackDamage ?? 0,
					},
					SoulsRange: {
						value: self.stats.value.championPassive.attackRange ?? 0,
					},
					SoulsLifesteal: {
						value: self.stats.value.championPassive.lifeSteal ?? 0,
					},
					BonusOnHitDamageOnCrit: {
						value: getPassiveBonusOnHitDamage(self),
					},
				};
			},
			meta: {
				SiphonCurrentHealthDamage: {
					type: VariableType.physical,
					isCustom: true,
				},
				MoveSpeedFromTarget: {
					isCustom: true,
				},
				SoulsAD: {
					isCustom: true,
				},
				SoulsRange: {
					isCustom: true,
				},
				SoulsLifesteal: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				BonusOnHitDamage: {
					type: VariableType.physical,
					/* ability/passive-based on-hit (boosted by Shojin, ignores Hexoptics/Steelcaps/Warden's Mail); see `packages/core/docs/special_mechanics.md#senna` */
					modifyMeta: {
						source: 'abilityOnHit',
					},
				},
				BonusOnHitDamageOnCrit: {
					isCustom: true,
					type: VariableType.physical,
					/* does not crit, but Randuin's Omen still cuts it on crits (including Sundered Sky); see `packages/core/docs/special_mechanics.md#senna` */
					modifyMeta: {
						source: 'abilityOnHit',
						isNativeCrit: true,
					},
					additionalInfo: `Same as <var>BonusOnHitDamage</var> but reduced by ${linkedFormattedItemImage('randuinsOmen')} (the damage it deals when the basic attack crits)`,
				},
				'{e88568f8}': {
					isCustom: true,
					displayedName: 'Stacks',
				},
			},
			uninteresting: ['ADPerStack', 'StacksForBonus', 'BonusRange', 'BonusCritChance', 'CritToLifestealConversionPercent'],
		}),
	},
	basicAttackVars(self, vars) {
		const bonusOnHit = getPassiveBonusOnHitDamage(self);
		if (!Number.isNaN(bonusOnHit)) {
			/* see `packages/core/docs/special_mechanics.md#senna` */
			vars.onHit.push({
				type: VariableType.physical,
				value: bonusOnHit,
				modifyMeta: { source: 'abilityOnHit' },
				affectedByCritDamageReduction: true,
			});
		}
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }, { pipeline }) {
				const critDamageMod = readAbilityVar(self, 'passive', 'CritDamageMod');
				if (critDamageMod !== undefined) {
					/* base crit damage uses `CritDamageMod` (`0.80`), while bonus crit damage (IE) scales at `0.75` (`182.5%`); see `packages/core/docs/special_mechanics.md#senna`.
					 * suspected bug - if it's fixed, make sure to update the https://wiki.leagueoflegends.com/en-us/Senna */
					pipeline.critMultiplierMod = critDamageMod;
					pipeline.bonusCritMultiplierMod = 0.75;
				}

				const stacksStep = readAbilityVar(self, 'passive', 'StacksForBonus');
				if (stacksStep === undefined) {
					return;
				}

				const sennaPassiveStacksStep = Math.floor(self.internalData.value.passiveStacks / stacksStep);

				const rangePerStep = readAbilityVar(self, 'passive', 'BonusRange');
				if (rangePerStep !== undefined) {
					championPassiveStats.attackRange = rangePerStep * sennaPassiveStacksStep;
				}

				const critPerStep = readAbilityVar(self, 'passive', 'BonusCritChance');
				if (critPerStep !== undefined) {
					championPassiveStats.critChance = (critPerStep * sennaPassiveStacksStep) / 100;
				}

				const adPerStack = readAbilityVar(self, 'passive', 'ADPerStack');
				if (adPerStack !== undefined) {
					championPassiveStats.attackDamage = adPerStack * self.internalData.value.passiveStacks;
				}

				if (self.internalData.value.passiveStealTargetMS && self.calculationDamageTarget.value) {
					const msSteal = readAbilityVar(self, 'passive', 'MSSteal');
					if (msSteal !== undefined) {
						championPassiveStats.moveSpeed = msSteal * self.calculationDamageTarget.value.stats.value.total.moveSpeed;
					}
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { bonusStats, totalPreMultipliersStats, championPassiveStats }) {
				const excessCritToLifesteal = readAbilityVar(self, 'passive', 'CritToLifestealConversionPercent');
				if (excessCritToLifesteal !== undefined) {
					championPassiveStats.lifeSteal = excessCritToLifesteal * Math.max(0, bonusStats.critChance - 1);
					bonusStats.lifeSteal += championPassiveStats.lifeSteal;
					totalPreMultipliersStats.lifeSteal += championPassiveStats.lifeSteal;
				}
			},
		},
		postTotal: {
			handler(_self, { championPassiveStats }, { pipeline }) {
				if (pipeline.midQuestMultiplier) {
					const passiveMidQuestAd = championPassiveStats.attackDamage! * pipeline.midQuestMultiplier;
					pipeline.bloodmailRetributionExcludedAd += passiveMidQuestAd;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Senna'>;
