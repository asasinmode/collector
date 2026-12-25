import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type ISion from '@lolcalc/data/files/champion/Sion.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionAbilitySpecific, IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn, IExtraInactiveFn } from '../index.ts';
import { clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

const deathPassiveCommonAttrs: IChampionAbilitySpecific<'Sion'> = {
	additionalVariantsObjectNames: ['SionPassiveSpeed'],
	modifyVariantData(abilityVariant) {
		if (abilityVariant.objectName === 'SionPassiveSpeed') {
			abilityVariant.effectAmount = undefined;
			abilityVariant.cooldownTime = null;
			abilityVariant.mana = null;
		}
	},
};

const passiveBonusMS: IDeriveProgressFn = (progress) => {
	/* doesn't seem to be in a variable */
	return 0.67 * progress;
};

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
			wStacks: nonNegInt(self.internalData.value.wStacks),
		};
	},
	passive: {
		deathSurgeComponentInactive: ((self) => {
			const { q, w, e } = self.abilityVariantsIndexes.value;
			return !(q & w & e);
		}) satisfies IExtraInactiveFn,
		bonusMS: passiveBonusMS,
		variables: defineChampionVariables<'Sion', typeof ISion, 'passive'>()({
			known: {
				MaxHPDamage: [],
			},
			calculate(self, target) {
				const damagePercent = readAbilityVar(self, 'passive', 'PercentMaxHP');
				return {
					MaxHPDamage: {
						value: damagePercent !== undefined ? damagePercent * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				MaxHPDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['Lifesteal', 'PercentMaxHP', 'NonChampCap', 'StructureMod'],
		}),
	},
	q: {
		...deathPassiveCommonAttrs,
	},
	w: {
		...deathPassiveCommonAttrs,
		variables: defineChampionVariables<'Sion', typeof ISion, 'w'>()({
			known: {
				f1: [],
				TotalDamageWithPercent: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'w', 'TotalDamage');
				const damagePercent = readAbilityVar(self, 'w', 'MaxHPDamageRatio');
				const TotalDamageWithPercent = baseDamage !== undefined && damagePercent !== undefined ? baseDamage + damagePercent * 0.01 * (target?.stats.value.total.hp ?? 0) : Number.NaN;

				return {
					f1: {
						value: self.internalData.value.wStacks,
					},
					TotalDamageWithPercent: {
						value: TotalDamageWithPercent,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'Stacks',
				},
				TotalShield: {
					type: VariableType.shield,
				},
				TotalDamage: {
					type: VariableType.magic,
					displayedName: 'BaseDamage',
				},
				TotalDamageWithPercent: {
					type: VariableType.magic,
					displayedName: 'TotalDamage',
					isCustom: true,
				},
			},
			uninteresting: ['HPPerKill', 'HPPerChampKill', 'DetonateRecastCooldown', 'MaxHPDamageRatio'],
		}),
	},
	e: {
		...deathPassiveCommonAttrs,
	},
	r: {
		...deathPassiveCommonAttrs,
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline, debug }) {
				championPassiveStats.hp = self.internalData.value.wStacks;

				const { q, w, e } = self.abilityVariantsIndexes.value;
				if (q & w & e) {
					const bonusMS = passiveBonusMS(self.internalData.value.passiveMSProgress, {} as DamageSource);
					debug.sionPassiveBonusMS = bonusMS;
					pipeline.totalBonusPercentMoveSpeed += bonusMS / 100;

					const ls = readAbilityVar(self.champion.value!, 'passive', 'Lifesteal');
					if (ls !== undefined) {
						championPassiveStats.lifeSteal = ls;
					}
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { totalPreMultipliersStats, bonusStats }, { variables, debuffs }) {
				const { q, w, e } = self.abilityVariantsIndexes.value;
				if (q & w & e) {
					/* doesn't seem to be in a variable */
					totalPreMultipliersStats.attackSpeed = 1.75;
					/* set a bonus so that it's styled as having some, the game shows it being changed */
					variables.preCrippleBonusAS = 0.00001;
					bonusStats.bonusAttackSpeedPercent = 0.00001;
					/* 26.21 as tested to not change */
					debuffs.totalCrippledAttackSpeed = 0;
				}
			},
		},
		postHealMults: {
			handler(self, { totalStats, totalMultipliersStats, baseOnLevelStats, bonusStats }) {
				const { q, w, e } = self.abilityVariantsIndexes.value;
				if (q & w & e) {
					const originalBase = baseOnLevelStats.hpRegen;
					const originalBonus = bonusStats.hpRegen;
					totalStats.hpRegen = totalMultipliersStats.hpRegen;

					/** as of 26.21 the values in game seem to fill up with the new health regen up to their original values */
					let remainingNewRegen = totalStats.hpRegen;
					baseOnLevelStats.hpRegen = Math.min(originalBase, remainingNewRegen);
					remainingNewRegen -= baseOnLevelStats.hpRegen;
					bonusStats.hpRegen = Math.min(originalBonus, remainingNewRegen);
				}
			},
		},
	},
} satisfies IChampionSpecific<'Sion'>;
