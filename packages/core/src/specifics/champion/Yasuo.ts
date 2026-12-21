import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IYasuo from '@lolcalc/data/files/champion/Yasuo.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, windBrotherCalculateHooks, windBrotherCritDamageCalculatesFrom, beforeOnHitDisclaimer } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Yasuo', typeof IYasuo, 'passive'>()({
			known: {
				f2: [],
				f3: [],
			},
			calculate(self) {
				return {
					f2: {
						value: self.stats.value.championPassive.critChance ?? 0,
					},
					f3: {
						value: self.stats.value.championPassive.attackDamage,
					},
				};
			},
			meta: {
				ShieldValue: {
					type: VariableType.shield,
				},
				f2: {
					displayedName: 'BonusCritChance',
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				f3: {
					displayedName: 'BonusAD',
				},
				CurrentCritDamage: {
					calculatesFrom: windBrotherCritDamageCalculatesFrom('Yasuo'),
				},
			},
			uninteresting: ['YasuoCritToAD', 'CritChanceMultiplier'],
		}),
	},
	q: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: defineChampionVariables<'Yasuo', typeof IYasuo, 'q'>()({
			known: {
				SubsequentDamage: [],
				SubsequentCritDamage: [],
			},
			calculate(self) {
				const qParams = {
					abilityKey: 'q' as const,
					abilityVariant: self.champion.value!.abilities.q.variants[0]!,
					damageSource: self,
				};
				const totalDamage = championAbilityVariableValue('TotalDamage', qParams);
				const totalDamageCrit = championAbilityVariableValue('TotalDamageCrit', qParams);

				let SubsequentDamage = Number.NaN;
				let SubsequentCritDamage = Number.NaN;
				if (typeof totalDamage.value === 'number') {
					SubsequentDamage = totalDamage.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS yasuo] failed to calculate q total damage', totalDamage);
				}
				if (typeof totalDamageCrit.value === 'number') {
					SubsequentCritDamage = totalDamageCrit.value;
				} else {
					console.warn('[CHAMPION_SPECIFICS yasuo] failed to calculate q total crit damage', totalDamageCrit);
				}

				return {
					SubsequentDamage: { value: SubsequentDamage },
					SubsequentCritDamage: { value: SubsequentCritDamage },
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
					/* this and other Q variables' `additionalMeta` must be kept in sync with the corresponding ones of Yone */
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
			uninteresting: ['GatheringStormDuration', 'KnockUpDurationTOOLTIPONLY'],
		}),
	},
	e: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: defineChampionVariables<'Yasuo', typeof IYasuo, 'e'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				BonusDamagePerStack: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['StackDuration', 'MaxStacks', 'PerTargetCooldown'],
		}),
	},
	calculateHooks: windBrotherCalculateHooks('Yasuo'),
} satisfies IChampionSpecific<'Yasuo'>;
