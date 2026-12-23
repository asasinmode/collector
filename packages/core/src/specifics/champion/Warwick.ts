import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import { linkedFormattedChampionImage, linkedFormattedItemImage, simpleFormattingGameAbilityImage } from '@lolcalc/core/misc.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { STAT_ICON } from '@lolcalc/data';
import type IWarwick from '@lolcalc/data/files/champion/Warwick.json';
import { AbilityType, VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { applyModifyVarFns } from '../index.ts';
import { defineChampionVariables } from './shared.ts';

/* doesn't seem to be in the data, tested on 26.24 */
const rDamageTicks = 6;
const rOnHitCount = 3;

const wOptions = {
	none: 0,
	normal: 1,
	enhanced: 2,
};

export default {
	setupData(self) {
		return {
			wVariantActive: clamp(0, Math.round(self.internalData.value.wVariantActive ?? 0), wOptions.enhanced),
			isEActive: clamp(0, Math.round(self.internalData.value.isEActive ?? 0), 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Warwick', typeof IWarwick, 'passive'>()({
			known: {
				Healing: [],
				EmpoweredHealing: [],
			},
			calculate(self) {
				/* scales off post-mitigation passive damage and still benefits from Actualizer on the heal; see `packages/core/docs/special_mechanics.md#warwick`. */
				let Healing = Number.NaN;
				let EmpoweredHealing = Number.NaN;

				const passiveParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};
				const baseDamage = championAbilityVariableValue('OnHitDamage', passiveParams);
				const healRatio = championAbilityVariableValue('HealingRatio', passiveParams);
				const mitigatedDamage = typeof baseDamage.value === 'number' ? applyModifyVarFns(baseDamage.value, self, VariableType.magic, { source: 'abilityOnHit' }) : Number.NaN;
				if (typeof baseDamage.value === 'number' && typeof healRatio.value === 'number') {
					Healing = mitigatedDamage * healRatio.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate passive damage & healing ratio', baseDamage, healRatio);
				}

				const empoweredHealRatio = championAbilityVariableValue('EmpoweredHealingRatio', passiveParams);
				if (typeof baseDamage.value === 'number' && typeof empoweredHealRatio.value === 'number') {
					EmpoweredHealing = mitigatedDamage * empoweredHealRatio.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate passive empowered healing ratio', empoweredHealRatio);
				}

				return {
					Healing: {
						value: Healing,
					},
					EmpoweredHealing: {
						value: EmpoweredHealing,
					},
				};
			},
			meta: {
				OnHitDamage: {
					type: VariableType.magic,
					modifyMeta: {
						source: 'abilityOnHit',
					},
				},
				Healing: {
					type: VariableType.heal,
					isCustom: true,
				},
				EmpoweredHealing: {
					type: VariableType.heal,
					isCustom: true,
				},
			},
			uninteresting: ['HealingThreshold', 'HealingRatio', 'EmpoweredHealingThreshold', 'EmpoweredHealingRatio'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Warwick', typeof IWarwick, 'q'>()({
			known: {
				TotalDamage: [],
				DamageHeal: [],
			},
			calculate(self, target) {
				let TotalDamage = Number.NaN;
				let DamageHeal = Number.NaN;

				const qParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'q',
					abilityVariant: self.champion.value!.abilities.q.variants[0]!,
					damageSource: self,
				};
				const baseDamage = championAbilityVariableValue('BaseBiteDamage', qParams);
				const damagePercent = championAbilityVariableValue('TargetPercentHPDamage', qParams);
				if (typeof baseDamage.value === 'number' && typeof damagePercent.value === 'number') {
					TotalDamage = baseDamage.value + damagePercent.value * 0.01 * (target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) : 0);
				} else {
					console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate q damage vars', baseDamage, damagePercent);
				}

				const healPercent = championAbilityVariableValue('LifestealPercent', qParams);
				if (typeof healPercent.value === 'number') {
					DamageHeal = applyModifyVarFns(TotalDamage, self, VariableType.magic, { source: 'ability' }) * healPercent.value * 0.01;
				} else {
					console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate q damage heal percent', healPercent);
				}

				return {
					TotalDamage: { value: TotalDamage },
					DamageHeal: { value: DamageHeal },
				};
			},
			meta: {
				BaseBiteDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				DamageHeal: {
					isCustom: true,
					type: VariableType.heal,
				},
			},
			uninteresting: [],
		}),
	},
	w: {
		options: wOptions,
	},
	e: {
		variables: defineChampionVariables<'Warwick', typeof IWarwick, 'e'>()({
			meta: {
				FearDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['DRDuration'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Warwick', typeof IWarwick, 'r'>()({
			known: {
				DamageHeal: [],
				TotalOnHitDamage: [],
			},
			calculate(self) {
				const rawDamage = championAbilityVariableValue('DamageCumulative', {
					abilityKey: 'r',
					abilityVariant: self.champion.value!.abilities.r.variants[0]!,
					damageSource: self,
				});
				const TotalOnHitDamage = (self.basicAttackVars.value.onHit.total + self.basicAttackVars.value.onHit.periodicTotal) * rOnHitCount;
				let DamageHeal = Number.NaN;
				if (typeof rawDamage.value === 'number') {
					DamageHeal = applyModifyVarFns(rawDamage.value, self, VariableType.magic, { source: 'ability', ticks: rDamageTicks }) + TotalOnHitDamage;
				} else {
					console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate r damage heal', rawDamage);
				}

				return {
					DamageHeal: {
						value: DamageHeal,
					},
					TotalOnHitDamage: {
						value: TotalOnHitDamage,
					},
				};
			},
			meta: {
				DamageCumulative: {
					type: VariableType.magic,
					modifyMeta: {
						ticks: rDamageTicks,
					},
				},
				DamageHeal: {
					isCustom: true,
					type: VariableType.heal,
					additionalInfo: `Calculated for the <i>target's</i> current <scalehealth>HP</scalehealth> - as if all of the ult's damage happened in an instant. Most likely inaccurate when there are any effects that kick in as the target's <scalehealth>health</scalehealth> changes over the duration, or for something like ${linkedFormattedItemImage('krakenSlayer')} (its %i:${STAT_ICON.OnHit}% <onhit>On-Hit</onhit> damage proc is factored in, but in-game it will happen with different <i>target's</i> current <scalehealth>HP</scalehealth>).<br> <rules>Not included in this number are also the 3 hits of ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Warwick', 'passive', 0))} <b>Eternal Hunger</b> that proc over the duration, further <healing>healing</healing> ${linkedFormattedChampionImage('Warwick')} if he's below 50% <scalehealth>health</scalehealth></rules>`,
				},
				TotalOnHitDamage: {
					isCustom: true,
					additionalInfo: `3x the <b>basic attack</b> section's <b>total on-hit</b> plus a single ${linkedFormattedItemImage('krakenSlayer')} proc if present. Similarly to the <var>DamageHeal</var>, in-game the number will be slightly different if any effects that depend on <i>target</i> <scalehealth>health</scalehealth> (like ${linkedFormattedItemImage('botrk')})`,
				},
			},
			uninteresting: ['RDuration'],
		}),
	},
	basicAttackVars(self, { onHit }) {
		const variant = self.champion.value?.abilities.passive.variants[0];
		if (!variant) {
			return;
		}
		const onHitDamage = championAbilityVariableValue('OnHitDamage', {
			abilityKey: 'passive',
			abilityVariant: variant,
			damageSource: self,
		});
		if (typeof onHitDamage.value === 'number') {
			onHit.push({ type: VariableType.magic, value: onHitDamage.value, modifyMeta: { source: 'abilityOnHit' } });
		} else {
			console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate passive on-hit damage', onHitDamage);
		}
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { calculatedVariables }) {
				if (self.internalData.value.wVariantActive) {
					const wParams: IGameVariableValueParameters['championAbility'] = {
						abilityKey: 'w',
						abilityVariant: self.champion.value!.abilities.w.variants[0]!,
						allAbilitiesVariants: self.allAbilityVariants.value,
					};
					/* doesn't seem to be in a variable */
					const mult = self.internalData.value.wVariantActive === wOptions.enhanced ? 2 : 1;
					const ms = championAbilityVariableValue('MoveSpeedBonus', wParams);
					if (typeof ms.value === 'number') {
						calculatedVariables.totalBonusPercentMoveSpeed += ms.value * 0.01 * mult;
					} else {
						console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate W ms', ms);
					}
					const as = championAbilityVariableValue('PassiveASBonus', wParams);
					if (typeof as.value === 'number') {
						championPassiveStats.bonusAttackSpeedPercent = as.value * 0.01 * mult;
					} else {
						console.warn('[CHAMPION_SPECIFICS warwick] failed to calculate W as', as);
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Warwick'>;
