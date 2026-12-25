import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type IShaco from '@lolcalc/data/files/champion/Shaco.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { beforeOnHitDisclaimer, defineChampionVariables, readAbilityVar } from './shared.ts';

function getPassiveBasicAttackDamage(self: DamageSource<'Shaco'>): number {
	return readAbilityVar(self, 'passive', 'BasicAttackDamage') ?? Number.NaN;
}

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

				const qBonus = readAbilityVar(self, 'q', 'TotalDamage');
				const qCritMod = readAbilityVar(self, 'q', 'QCritDamageMod');
				const passiveBonus = getPassiveBasicAttackDamage(self);
				const ad = self.stats.value.total.attackDamage;
				const critMult = self.stats.value.total.critDamageMultiplier;

				if (qBonus !== undefined) {
					const frontRaw = ad + qBonus;
					FrontAttackDamage = frontRaw;
					FrontCritDamage = frontRaw * critMult;

					if (!Number.isNaN(passiveBonus)) {
						const backstabRaw = frontRaw + passiveBonus;
						BackstabCritDamage = backstabRaw * critMult;

						if (qCritMod !== undefined) {
							BackstabAttackDamage = backstabRaw * qCritMod;
						}
					}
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
					/* non-natural Q backstab crits intentionally omit `isNativeCrit` because they ignore Randuin's Omen; see `packages/core/docs/special_mechanics.md#shaco`. */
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
