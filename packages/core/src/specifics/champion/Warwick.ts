import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import { linkedFormattedChampionImage, linkedFormattedItemImage, simpleFormattingGameAbilityImage } from '@lolcalc/core/misc.ts';
import { STAT_ICON } from '@lolcalc/data';
import type IWarwick from '@lolcalc/data/files/champion/Warwick.json';
import { AbilityType, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { applyModifyVarFns } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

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
			wVariantActive: clampInt(self.internalData.value.wVariantActive, wOptions.enhanced),
			isEActive: clampInt(self.internalData.value.isEActive, 1),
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
				const baseDamage = readAbilityVar(self, 'passive', 'OnHitDamage');
				const healRatio = readAbilityVar(self, 'passive', 'HealingRatio');
				const empoweredHealRatio = readAbilityVar(self, 'passive', 'EmpoweredHealingRatio');
				const mitigatedDamage = baseDamage !== undefined ? applyModifyVarFns(baseDamage, self, VariableType.magic, { source: 'abilityOnHit' }) : Number.NaN;

				return {
					Healing: {
						value: baseDamage !== undefined && healRatio !== undefined ? mitigatedDamage * healRatio : Number.NaN,
					},
					EmpoweredHealing: {
						value: baseDamage !== undefined && empoweredHealRatio !== undefined ? mitigatedDamage * empoweredHealRatio : Number.NaN,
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
				const baseDamage = readAbilityVar(self, 'q', 'BaseBiteDamage');
				const damagePercent = readAbilityVar(self, 'q', 'TargetPercentHPDamage');
				const TotalDamage = baseDamage !== undefined && damagePercent !== undefined ? baseDamage + damagePercent * 0.01 * (target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) : 0) : Number.NaN;

				const healPercent = readAbilityVar(self, 'q', 'LifestealPercent');
				const DamageHeal = healPercent !== undefined ? applyModifyVarFns(TotalDamage, self, VariableType.magic, { source: 'ability' }) * healPercent * 0.01 : Number.NaN;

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
				const rawDamage = readAbilityVar(self, 'r', 'DamageCumulative');
				const TotalOnHitDamage = (self.basicAttackVars.value.onHit.total + self.basicAttackVars.value.onHit.periodicTotal) * rOnHitCount;
				const DamageHeal = rawDamage !== undefined ? applyModifyVarFns(rawDamage, self, VariableType.magic, { source: 'ability', ticks: rDamageTicks }) + TotalOnHitDamage : Number.NaN;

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
		if (!self.champion.value?.abilities.passive.variants[0]) {
			return;
		}
		const onHitDamage = readAbilityVar(self, 'passive', 'OnHitDamage');
		if (onHitDamage !== undefined) {
			onHit.push({ type: VariableType.magic, value: onHitDamage, modifyMeta: { source: 'abilityOnHit' } });
		}
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline }) {
				if (self.internalData.value.wVariantActive) {
					/* doesn't seem to be in a variable */
					const mult = self.internalData.value.wVariantActive === wOptions.enhanced ? 2 : 1;
					const ms = readAbilityVar(self.champion.value!, 'w', 'MoveSpeedBonus', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms * 0.01 * mult;
					}
					const as = readAbilityVar(self.champion.value!, 'w', 'PassiveASBonus', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as * 0.01 * mult;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Warwick'>;
