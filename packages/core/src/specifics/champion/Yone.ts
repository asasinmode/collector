import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IYone from '@lolcalc/data/files/champion/Yone.json';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, windBrotherCalculateHooks, windBrotherCritDamageCalculatesFrom, beforeOnHitDisclaimer } from './shared.ts';

const passiveBladeOptions = {
	average: 0,
	physical: 1,
	mixed: 2,
};

function getMagicDamageSplit(self: DamageSource<'Yone'>): number {
	const split = championAbilityVariableValue('MagicDamageSplit', {
		abilityKey: 'passive',
		abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
		damageSource: self,
	});
	if (typeof split.value === 'number') {
		return split.value;
	}
	console.warn('[CHAMPION_SPECIFICS yone] failed to calculate passive magic damage split', split);
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveBlade: clamp(0, Math.round(self.internalData.value.passiveBlade ?? 0), passiveBladeOptions.mixed),
		};
	},
	passive: {
		bladeOptions: passiveBladeOptions,
		variables: defineChampionVariables<'Yone', typeof IYone, 'passive'>()({
			known: {
				f2: [],
				f3: [],
				MixedBladePhysicalDamage: [],
				MixedBladeMagicDamage: [],
			},
			calculate(self) {
				const magicSplit = getMagicDamageSplit(self);
				const ad = self.stats.value.total.attackDamage;
				return {
					f2: {
						value: self.stats.value.championPassive.critChance ?? 0,
					},
					f3: {
						value: self.stats.value.championPassive.attackDamage,
					},
					MixedBladePhysicalDamage: {
						value: ad * (1 - magicSplit),
					},
					MixedBladeMagicDamage: {
						value: ad * magicSplit,
					},
				};
			},
			meta: {
				f2: {
					displayedName: 'BonusCritChance',
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				f3: {
					displayedName: 'BonusAD',
				},
				CurrentCritDamage: {
					calculatesFrom: windBrotherCritDamageCalculatesFrom('Yone'),
				},
				MixedBladePhysicalDamage: {
					isCustom: true,
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
					additionalInfo: `Physical half of Yone's <u>2nd</u> basic attack ${beforeOnHitDisclaimer}`,
				},
				MixedBladeMagicDamage: {
					isCustom: true,
					type: VariableType.magic,
					/* 2nd AA magic half takes Steelcaps and skips Shadowflame and Warden's Mail; see `packages/core/docs/special_mechanics.md#yone`. */
					modifyMeta: {
						source: 'basicAttack',
					},
					additionalInfo: `Magic half of Yone's <u>2nd</u> basic attack (reduced by ${linkedFormattedItemImage('platedSteelcaps')}; doesn't benefit from ${linkedFormattedItemImage('shadowflame')})`,
				},
			},
			uninteresting: ['YoneCritToAD', 'CritChanceMultiplier', 'MagicDamageSplit'],
		}),
	},
	q: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: defineChampionVariables<'Yone', typeof IYone, 'q'>()({
			known: {
				SubsequentDamage: [],
				SubsequentCritDamage: [],
			},
			calculate(self) {
				const qParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'q',
					abilityVariant: self.champion.value!.abilities.q.variants[0]!,
					damageSource: self,
				};
				const qDamage = championAbilityVariableValue('QDamage', qParams);
				const totalDamageCrit = championAbilityVariableValue('TotalDamageCrit', qParams);

				let SubsequentDamage = Number.NaN;
				let SubsequentCritDamage = Number.NaN;
				if (typeof qDamage.value === 'number') {
					SubsequentDamage = qDamage.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS yone] failed to calculate q damage', qDamage);
				}
				if (typeof totalDamageCrit.value === 'number') {
					SubsequentCritDamage = totalDamageCrit.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS yone] failed to calculate q total crit damage', totalDamageCrit);
				}

				return {
					SubsequentDamage: { value: SubsequentDamage },
					SubsequentCritDamage: { value: SubsequentCritDamage },
				};
			},
			meta: {
				QDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
					/* this and other Q variables' `additionalMeta` must be kept in sync with the corresponding ones of Yasuo */
					additionalInfo: `Damage to the <u>first</u> target struck - acts like a basic attack ${beforeOnHitDisclaimer}`,
				},
				TotalDamageCrit: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
					additionalInfo: `Critical strike damage to the <u>first</u> target struck - acts like a basic attack ${beforeOnHitDisclaimer}`,
				},
				SubsequentDamage: {
					isCustom: true,
					type: VariableType.physical,
					modifyMeta: {
						source: 'ability',
					},
					additionalInfo: `Damage to <u>subsequent</u> targets struck - acts like an ability (benefits from ${linkedFormattedItemImage('shojin')} and ignores ${linkedFormattedItemImage('platedSteelcaps')} or ${linkedFormattedItemImage('wardensMail')})`,
				},
				SubsequentCritDamage: {
					isCustom: true,
					type: VariableType.physical,
					modifyMeta: {
						source: 'ability',
						isNativeCrit: true,
					},
					additionalInfo: `Critical strike damage to <u>subsequent</u> targets struck (acts like an ability, still reduced by ${linkedFormattedItemImage('randuinsOmen')})`,
				},
			},
			uninteresting: ['BuffDuration', 'Q3KnockupDuration'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Yone', typeof IYone, 'w'>()({
			known: {
				PhysicalDamage: [],
				MagicDamage: [],
			},
			calculate(self, target) {
				const wParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'w',
					abilityVariant: self.champion.value!.abilities.w.variants[0]!,
					damageSource: self,
				};
				const baseDamage = championAbilityVariableValue('BaseDamage', wParams);
				const maxHealthDamage = championAbilityVariableValue('MaxHealthDamage', wParams);

				let halfDamage = Number.NaN;
				if (typeof baseDamage.value === 'number' && typeof maxHealthDamage.value === 'number') {
					halfDamage = baseDamage.value * 0.5 + maxHealthDamage.value * 0.5 * (target?.stats.value.total.hp ?? 0);
				} else {
					console.warn('[CHAMPION_SPECIFICS yone] failed to calculate w split damage', baseDamage, maxHealthDamage);
				}

				return {
					PhysicalDamage: { value: halfDamage },
					MagicDamage: { value: halfDamage },
				};
			},
			meta: {
				PhysicalDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
				MagicDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				WShield: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['ShieldDuration', 'FirstChampShieldMultiplier', 'SecondChampShieldMultiplier', 'MinimumDamageMinions'],
		}),
	},
	basicAttackVars(self, vars) {
		const { passiveBlade: blade } = self.internalData.value;
		if (blade === passiveBladeOptions.physical) {
			return;
		}
		const magicSplit = getMagicDamageSplit(self);
		if (Number.isNaN(magicSplit)) {
			return;
		}
		const mixedHit = {
			physical: vars.attack.physical * (1 - magicSplit),
			magic: vars.attack.magic + vars.attack.physical * magicSplit,
			true: vars.attack.true,
		};
		if (blade === passiveBladeOptions.mixed) {
			vars.attack.physical = mixedHit.physical;
			vars.attack.magic = mixedHit.magic;
		} else {
			vars.attacks = [{ ...vars.attack }, mixedHit];
		}
	},
	calculateHooks: windBrotherCalculateHooks('Yone'),
} satisfies IChampionSpecific<'Yone'>;
