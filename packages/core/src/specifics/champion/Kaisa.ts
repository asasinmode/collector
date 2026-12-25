import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { calculatesFromPartExtendedEquals, championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IKaisa from '@lolcalc/data/files/champion/Kaisa.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Kaisa', typeof IKaisa>('passive', 'PMaxStacks');

const eBuffOptions = {
	none: 0,
	attackSpeed: 1,
	moveSpeed: 2,
	both: 3,
};

export default {
	setupData(self) {
		return {
			passiveStacksOnTarget: clampInt(self.internalData.value.passiveStacksOnTarget, passiveMaxStacks(self)),
			eBuff: clampInt(self.internalData.value.eBuff, eBuffOptions.both),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		/* Effect2Amount and Effect6Amount are from other spells */
		variables: defineChampionVariables<'Kaisa', typeof IKaisa, 'passive', 'Effect2Amount' | 'Effect6Amount'>()({
			staticKnown: {
				MaxStacksConsumeDamage: ['TODO'],
			},
			known: {
				'f1.1': [0],
				'f2.1': [0],
				'f3.1': [0],
				TotalStackDamage: [],
			},
			calculate(self) {
				const stackBaseDmg = readAbilityVar(self, 'passive', 'PBaseDamage');
				const perStackDmg = readAbilityVar(self, 'passive', 'PCurrentPerStackDamage');
				const TotalStackDamage = stackBaseDmg !== undefined && perStackDmg !== undefined ? stackBaseDmg + perStackDmg * self.internalData.value.passiveStacksOnTarget : Number.NaN;

				return {
					'f1.1': {
						value: self.stats.value.bonus.attackDamage,
					},
					'f2.1': {
						value: self.stats.value.total.abilityPower,
					},
					'f3.1': {
						value: self.stats.value.bonus.bonusAttackSpeedPercent,
					},
					TotalStackDamage: {
						value: TotalStackDamage,
					},
				};
			},
			meta: {
				'f1.1': {
					displayedName: 'EvolveAD',
				},
				'f2.1': {
					displayedName: 'EvolveAP',
				},
				'f3.1': {
					displayedName: 'EvolveAS',
					multiplier: 100,
					roundReplaced: 1,
				},
				PBaseDamage: {
					type: VariableType.magic,
				},
				PCurrentPerStackDamage: {
					type: VariableType.magic,
				},
				TotalStackDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				MaxStacksConsumeDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['PDuration', 'PDamageCap', 'PMaxStacks', 'PAllyStacks', 'Effect2Amount', 'Effect6Amount'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Kaisa', typeof IKaisa, 'q'>()({
			known: {
				'f11.1': [0],
			},
			calculate(self) {
				return {
					'f11.1': {
						value: self.stats.value.bonus.attackDamage,
					},
				};
			},
			meta: {
				'f11.1': {
					displayedName: 'EvolveAttackDamage',
				},
				TotalIndividualMissileDamage: {
					type: VariableType.physical,
				},
				MaxDamageDisplay: {
					type: VariableType.physical,
					calculatesFrom: [],
				},
			},
			uninteresting: ['Effect2Amount', 'Effect4Amount', 'Effect5Amount', 'Effect6Amount', 'Effect7Amount', 'ExtraHitReduction'],
		}),
	},
	w: {
		/* PDuration is from passive */
		variables: defineChampionVariables<'Kaisa', typeof IKaisa, 'w', 'PDuration'>()({
			known: {
				'f2.1': [0],
			},
			calculate(self) {
				return {
					'f2.1': {
						value: self.stats.value.total.abilityPower,
					},
				};
			},
			meta: {
				'f2.1': {
					displayedName: 'EvolveAbilityPower',
				},
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['Effect2Amount', 'Effect4Amount', 'Effect3Amount', 'Effect5Amount', 'PDuration'],
		}),
	},
	e: {
		buffOptions: eBuffOptions,
		variables: defineChampionVariables<'Kaisa', typeof IKaisa, 'e'>()({
			known: {
				'f10.1': [0],
			},
			calculate(self) {
				return {
					TotalCastTime: championAbilityVariableValue('TotalCastTime', {
						abilityKey: 'e',
						abilityVariant: self.champion.value!.abilities.e.variants[0]!,
						allAbilitiesVariants: self.allAbilityVariants.value,
						abilityLevel: self.abilityLevels.value.e,
						damageSource: {
							stats: {
								value: { total: { bonusAttackSpeedPercent: self.stats.value.total.attackSpeed } },
							},
						} as DamageSource,
					}),
					'f10.1': {
						value: self.stats.value.bonus.bonusAttackSpeedPercent - (self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0),
					},
				};
			},
			meta: {
				TotalMovespeed: {
					extendedEquals(variableValueParams) {
						const mult = championAbilityVariableValue('Effect1Amount', variableValueParams);
						if (typeof mult.value === 'number') {
							const asPart = calculatesFromPartExtendedEquals(
								{
									value: mult.value,
									stat: 'bonusAttackSpeedPercent',
									type: 'bonus',
									isPercentage: true,
								},
								true,
							);
							const constPart = calculatesFromPartExtendedEquals(
								{
									value: mult.value,
									stat: 'const',
									isPercentage: true,
								},
								true,
							);
							return `${asPart} + ${constPart}`;
						}
						return '';
					},
				},
				'f10.1': {
					displayedName: 'EvolveAttackSpeed',
					multiplier: 100,
					roundReplaced: 1,
				},
				TotalCastTime: {
					scalesWithStatIcon: undefined,
					extendedEquals: undefined,
				},
				Effect5Amount: {
					displayedName: 'ChargedAttackSpeed',
				},
			},
			uninteresting: ['Effect2Amount', 'Effect4Amount', 'Effect6Amount', 'Effect7Amount'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Kaisa', typeof IKaisa, 'r'>()({
			meta: {
				RCalculatedShieldValue: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['RShieldDuration'],
		}),
	},
	calculateHooks: {
		postBonus: {
			handler(self, { baseOnLevelStats, championPassiveStats, totalPreMultipliersStats, bonusStats }, { pipeline }) {
				const eOpts = {
					level: self.level.value,
					stats: {
						bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent },
					},
				};

				if (self.internalData.value.eBuff & eBuffOptions.moveSpeed) {
					const msPercent = readAbilityVar(self, 'e', 'TotalMoveSpeed', eOpts);
					if (msPercent !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += msPercent;
					}
				}

				if (self.internalData.value.eBuff & eBuffOptions.attackSpeed) {
					const asPercent = readAbilityVar(self, 'e', 'Effect5Amount', eOpts);
					if (asPercent !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = asPercent;
						bonusStats.bonusAttackSpeedPercent += asPercent;
						totalPreMultipliersStats.bonusAttackSpeedPercent += asPercent;

						championPassiveStats.attackSpeed = championPassiveStats.bonusAttackSpeedPercent * baseOnLevelStats.attackSpeedRatio;
						bonusStats.attackSpeed += championPassiveStats.attackSpeed;
						totalPreMultipliersStats.attackSpeed += championPassiveStats.attackSpeed;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Kaisa'>;
