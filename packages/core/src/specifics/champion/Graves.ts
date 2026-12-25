import type IGraves from '@lolcalc/data/files/champion/Graves.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { applyPostTotalResists, clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const eMaxStacks = dataValueMaxStacks<'Graves', typeof IGraves, 'e'>('e', 'MaxStacks');

export default {
	setupData(self) {
		return {
			eStacks: clampInt(self.internalData.value.eStacks, eMaxStacks(self)),
		};
	},
	passive: {
		variables: defineChampionVariables<'Graves', typeof IGraves, 'passive'>()({
			meta: {
				SingleBulletDamage: {
					type: VariableType.physical,
				},
				MultiBulletDamage: {
					type: VariableType.physical,
				},
				CritDamageMult: {
					/* game doesn't show anything there */
					calculatesFrom({ abilityVariant, damageSource }) {
						const critRatio = (abilityVariant as (typeof IGraves)['abilities']['passive']['variants'][0]).dataValues.CritDamageRatio[1]!;
						return [
							{
								stat: 'const',
								/* recreate CritDamageMult */
								value: ((damageSource?.stats.value.baseOnLevel.critDamageMultiplier ?? 2) - 1) * critRatio * 100,
							},
							{
								stat: 'critDamageMultiplier',
								value: critRatio,
								isPercentage: true,
							},
						];
					},
				},
			},
			uninteresting: ['StructureDamageReduction'],
		}),
	},
	e: {
		maxStacks: eMaxStacks,
		variables: defineChampionVariables<'Graves', typeof IGraves, 'e'>()({
			known: {
				BonusArmor: [],
				BonusMR: [],
			},
			calculate(self) {
				return {
					BonusArmor: {
						value: self.stats.value.championPassive.armor ?? 0,
					},
					BonusMR: {
						value: self.stats.value.championPassive.magicResist ?? 0,
					},
				};
			},
			meta: {
				BonusArmor: {
					isCustom: true,
				},
				BonusMR: {
					isCustom: true,
				},
			},
			uninteresting: ['BuffDuration', 'MaxStacks', 'CooldownPerHit'],
		}),
	},
	calculateHooks: {
		/* normally mountain multiplies jakSho value but for graves armor these 2 stack additively */
		postTotal: {
			handler(self, { championPassiveStats, bonusStats, totalStats, totalPreMultipliersStats, itemPassivesStats, itemTotalStats, totalMultipliersStats, dragonStatMultipliers, dragonStats }, { variables, pipeline }) {
				const { eStacks } = self.internalData.value;
				if (!eStacks) {
					return;
				}
				const eArmor = readAbilityVar(self.champion.value!, 'e', 'ArmorPerStack', { abilityLevel: self.abilityLevels.value.e, allAbilitiesVariants: self.allAbilityVariants.value });
				const eMR = readAbilityVar(self.champion.value!, 'e', 'MRGrant', { abilityLevel: self.abilityLevels.value.e, allAbilitiesVariants: self.allAbilityVariants.value });
				applyPostTotalResists(
					eArmor !== undefined ? eArmor * eStacks : undefined,
					eMR !== undefined ? eMR * eStacks : undefined,
					{ championPassiveStats, totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, bonusStats, totalStats },
					{ variables, pipeline },
				);
			},
		},
	},
} satisfies IChampionSpecific<'Graves'>;
