import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ISenna from '@lolcalc/data/files/champion/Senna.json';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

function getPassiveBonusOnHitDamage(self: DamageSource<'Senna'>): number {
	const bonusOnHit = championAbilityVariableValue('BonusOnHitDamage', {
		abilityKey: 'passive',
		abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
		damageSource: self,
	});
	if (typeof bonusOnHit.value === 'number') {
		return bonusOnHit.value;
	}
	console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive bonus on-hit damage', bonusOnHit);
	return Number.NaN;
}

export default {
	statsDependOnTarget: true,
	setupData(self) {
		return {
			passiveStacks: Math.max(0, Math.round(self.internalData.value.passiveStacks ?? 0)),
			passiveStealTargetMS: clamp(0, self.internalData.value.passiveStealTargetMS ?? 0, 1),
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
				const passiveVarParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};

				const siphonHpPercent = championAbilityVariableValue('BonusCurentHealthDamage', passiveVarParams);
				let SiphonCurrentHealthDamage = Number.NaN;
				if (typeof siphonHpPercent.value === 'number') {
					SiphonCurrentHealthDamage = (siphonHpPercent.value / 100) * (target?.stats.value.total.hp ?? 0);
				}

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
			handler(self, { championPassiveStats }, { calculatedVariables }) {
				const params: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};

				const critDamageMod = championAbilityVariableValue('CritDamageMod', params);
				if (typeof critDamageMod.value === 'number') {
					/* base crit damage uses `CritDamageMod` (`0.80`), while bonus crit damage (IE) scales at `0.75` (`182.5%`); see `packages/core/docs/special_mechanics.md#senna`.
					 * Suspected bug - if it's fixed, make sure to update the https://wiki.leagueoflegends.com/en-us/Senna */
					calculatedVariables.critMultiplierMod = critDamageMod.value;
					calculatedVariables.bonusCritMultiplierMod = 0.75;
				} else {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate crit damage multiplier', critDamageMod);
				}

				const stacksStep = championAbilityVariableValue('StacksForBonus', params);
				if (typeof stacksStep.value !== 'number') {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive stacks step', stacksStep);
					return;
				}

				const sennaPassiveStacksStep = Math.floor(self.internalData.value.passiveStacks / stacksStep.value);

				const rangePerStep = championAbilityVariableValue('BonusRange', params);
				if (typeof rangePerStep.value === 'number') {
					championPassiveStats.attackRange = rangePerStep.value * sennaPassiveStacksStep;
				} else {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive range per step', rangePerStep);
				}

				const critPerStep = championAbilityVariableValue('BonusCritChance', params);
				if (typeof critPerStep.value === 'number') {
					championPassiveStats.critChance = (critPerStep.value * sennaPassiveStacksStep) / 100;
				} else {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive crit per step', critPerStep);
				}

				const adPerStack = championAbilityVariableValue('ADPerStack', params);
				if (typeof adPerStack.value === 'number') {
					championPassiveStats.attackDamage = adPerStack.value * self.internalData.value.passiveStacks;
				} else {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive ad per stack', adPerStack);
				}

				if (self.internalData.value.passiveStealTargetMS && self.calculationDamageTarget.value) {
					const msSteal = championAbilityVariableValue('MSSteal', params);
					if (typeof msSteal.value === 'number') {
						championPassiveStats.moveSpeed = msSteal.value * self.calculationDamageTarget.value.stats.value.total.moveSpeed;
					} else {
						console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive ms steal', msSteal);
					}
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { bonusStats, totalPreMultipliersStats, championPassiveStats }) {
				const params: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};

				const excessCritToLifesteal = championAbilityVariableValue('CritToLifestealConversionPercent', params);
				if (typeof excessCritToLifesteal.value === 'number') {
					championPassiveStats.lifeSteal = excessCritToLifesteal.value * Math.max(0, bonusStats.critChance - 1);
					bonusStats.lifeSteal += championPassiveStats.lifeSteal;
					totalPreMultipliersStats.lifeSteal += championPassiveStats.lifeSteal;
				} else {
					console.warn('[CHAMPION_SPECIFICS senna] failed to calculate passive ad per stack', excessCritToLifesteal);
				}
			},
		},
		postTotal: {
			handler(_self, { championPassiveStats }, { calculatedVariables }) {
				if (calculatedVariables.midQuestMultiplier) {
					const passiveMidQuestAd = championPassiveStats.attackDamage! * calculatedVariables.midQuestMultiplier;
					calculatedVariables.bloodmailRetributionExcludedAd += passiveMidQuestAd;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Senna'>;
