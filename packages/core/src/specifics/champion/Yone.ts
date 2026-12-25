import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type IYone from '@lolcalc/data/files/champion/Yone.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { beforeOnHitDisclaimer, clampInt, defineChampionVariables, readAbilityVar, windBrotherCalculateHooks, windBrotherCritDamageCalculatesFrom, windBrotherQVariables } from './shared.ts';

const passiveBladeOptions = {
	average: 0,
	physical: 1,
	mixed: 2,
};

function getMagicDamageSplit(self: DamageSource<'Yone'>): number {
	return readAbilityVar(self, 'passive', 'MagicDamageSplit') ?? Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveBlade: clampInt(self.internalData.value.passiveBlade, passiveBladeOptions.mixed),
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
		variables: windBrotherQVariables<'Yone', typeof IYone>('QDamage', ['BuffDuration', 'Q3KnockupDuration']),
	},
	w: {
		variables: defineChampionVariables<'Yone', typeof IYone, 'w'>()({
			known: {
				PhysicalDamage: [],
				MagicDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'w', 'BaseDamage');
				const maxHealthDamage = readAbilityVar(self, 'w', 'MaxHealthDamage');
				const halfDamage = baseDamage !== undefined && maxHealthDamage !== undefined ? baseDamage * 0.5 + maxHealthDamage * 0.5 * (target?.stats.value.total.hp ?? 0) : Number.NaN;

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
