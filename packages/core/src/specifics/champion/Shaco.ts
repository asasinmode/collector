import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import { STAT_ICON } from '@lolcalc/data';
import type IShaco from '@lolcalc/data/files/champion/Shaco.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

function getPassiveBasicAttackDamage(self: DamageSource<'Shaco'>): number {
	const passiveDamage = championAbilityVariableValue('BasicAttackDamage', {
		abilityKey: 'passive',
		abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
		damageSource: self,
	});
	if (typeof passiveDamage.value === 'number') {
		return passiveDamage.value;
	}
	console.warn('[CHAMPION_SPECIFICS shaco] failed to calculate passive basic attack damage', passiveDamage);
	return Number.NaN;
}

const beforeOnHitDisclaimer = `(before <onhit>%i:${STAT_ICON.OnHit}% On-Hit</onhit> and <keywordmajor>Spellblade</keywordmajor> effects)`;

export default {
	passive: {
		variables: defineChampionVariables<'Shaco', typeof IShaco, 'passive'>()({
			known: {
				TotalAttackDamage: [],
				TotalAttackCritDamage: [],
			},
			calculate(self) {
				const passiveBonus = getPassiveBasicAttackDamage(self);
				const totalRaw = self.stats.value.total.attackDamage + passiveBonus;
				return {
					TotalAttackDamage: {
						value: totalRaw,
					},
					TotalAttackCritDamage: {
						value: totalRaw * self.stats.value.total.critDamageMultiplier,
					},
				};
			},
			meta: {
				BasicAttackDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
				},
				ShivDamage: {
					type: VariableType.magic,
				},
				ShivDamageExecute: {
					type: VariableType.magic,
				},
				TotalAttackDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
					},
					additionalInfo: `Total physical damage of a <u>non-crit</u> basic attack from behind ${beforeOnHitDisclaimer}`,
				},
				TotalAttackCritDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
					additionalInfo: `Total physical damage of a <u>critical</u> basic attack from behind ${beforeOnHitDisclaimer}`,
				},
			},
			uninteresting: [],
		}),
	},
	q: {
		variables: defineChampionVariables<'Shaco', typeof IShaco, 'q'>()({
			known: {
				FrontAttackDamage: [],
				FrontCritDamage: [],
				BackstabAttackDamage: [],
				BackstabCritDamage: [],
			},
			calculate(self) {
				let FrontAttackDamage = Number.NaN;
				let FrontCritDamage = Number.NaN;
				let BackstabAttackDamage = Number.NaN;
				let BackstabCritDamage = Number.NaN;

				const qParams = {
					abilityKey: 'q' as const,
					abilityVariant: self.champion.value!.abilities.q.variants[0]!,
					damageSource: self,
				};
				const qBonus = championAbilityVariableValue('TotalDamage', qParams);
				const qCritMod = championAbilityVariableValue('QCritDamageMod', qParams);
				const passiveBonus = getPassiveBasicAttackDamage(self);
				const ad = self.stats.value.total.attackDamage;
				const critMult = self.stats.value.total.critDamageMultiplier;

				if (typeof qBonus.value === 'number') {
					const frontRaw = ad + qBonus.value;
					FrontAttackDamage = frontRaw;
					FrontCritDamage = frontRaw * critMult;

					if (!Number.isNaN(passiveBonus)) {
						const backstabRaw = frontRaw + passiveBonus;
						BackstabCritDamage = backstabRaw * critMult;

						if (typeof qCritMod.value === 'number') {
							BackstabAttackDamage = backstabRaw * qCritMod.value;
						} else {
							console.warn('[CHAMPION_SPECIFICS shaco] failed to calculate q backstab crit damage mod', qCritMod);
						}
					}
				} else {
					console.warn('[CHAMPION_SPECIFICS shaco] failed to calculate q total damage', qBonus);
				}

				return {
					FrontAttackDamage: { value: FrontAttackDamage },
					FrontCritDamage: { value: FrontCritDamage },
					BackstabAttackDamage: { value: BackstabAttackDamage },
					BackstabCritDamage: { value: BackstabCritDamage },
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
				},
				FrontAttackDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
					},
					additionalInfo: `Total physical damage of a <u>non-crit</u> Q attack from the front ${beforeOnHitDisclaimer}`,
				},
				FrontCritDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
					additionalInfo: `Total physical damage of a <u>critting</u> Q attack from the front ${beforeOnHitDisclaimer}`,
				},
				BackstabAttackDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
					},
					additionalInfo: `Total physical damage of a <u>non-crit</u> Q attack from behind ${beforeOnHitDisclaimer}`,
				},
				BackstabCritDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
					additionalInfo: `Total physical damage of a <u>critting</u> Q attack from behind ${beforeOnHitDisclaimer}`,
				},
			},
			uninteresting: ['StealthDuration'],
		}),
	},
} satisfies IChampionSpecific<'Shaco'>;
