import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IVarus from '@lolcalc/data/files/champion/Varus.json';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import type { IVariableValueResult } from '../index.ts';
import { defineChampionVariables } from './shared.ts';

const passiveOptions = {
	none: 0,
	generic: 1,
	champion: 2,
};

export default {
	setupData(self) {
		return {
			passiveVariantActive: clamp(0, Math.round(self.internalData.value.passiveVariantActive ?? 0), passiveOptions.champion),
		};
	},
	passive: {
		options: passiveOptions,
		variables: defineChampionVariables<'Varus', typeof IVarus, 'passive'>()({
			uninteresting: ['ASDuration'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Varus', typeof IVarus, 'q'>()({
			meta: {
				TotalDamageMin: {
					type: VariableType.physical,
				},
				TotalDamageMax: {
					type: VariableType.physical,
				},
				MoveSpeedMod: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['MaxChannelDuration', 'ManaRefund', 'FalloffPercent', 'MinDamagePercent', 'MaxChannelAmp'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Varus', typeof IVarus, 'w'>()({
			known: {
				PercentHPDamagePerStack: [],
				MaxPercentHPDamage: [],
				QEmpowerDamage: [],
				MaxQEmpowerDamage: [],
			},
			calculate(self, target) {
				let PercentHPDamagePerStack = Number.NaN;
				let MaxPercentHPDamage = Number.NaN;
				let QEmpowerDamage = Number.NaN;
				let MaxQEmpowerDamage = Number.NaN;

				const wParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'w',
					abilityVariant: self.champion.value!.abilities.w.variants[0]!,
					damageSource: self,
				};
				const targetMaxHP = target?.stats.value.total.hp ?? 0;
				const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
				const targetMissingHP = targetMaxHP - targetCurrentHP;

				const percentHPPerStack = championAbilityVariableValue('PercentHPPerStack', wParams);
				if (typeof percentHPPerStack.value === 'number') {
					PercentHPDamagePerStack = percentHPPerStack.value * targetMaxHP;
				} else {
					console.warn('[CHAMPION_SPECIFICS varus] failed to calculate w percent hp per stack', percentHPPerStack);
				}

				const maxPercentHPPerStack = championAbilityVariableValue('MaxPercentHPPerStack', wParams);
				if (typeof maxPercentHPPerStack.value === 'number') {
					MaxPercentHPDamage = maxPercentHPPerStack.value * targetMaxHP;
				} else {
					console.warn('[CHAMPION_SPECIFICS varus] failed to calculate w max percent hp', maxPercentHPPerStack);
				}

				const qEmpowerPercentHP = championAbilityVariableValue('QEmpowerPercentHP', wParams);
				if (typeof qEmpowerPercentHP.value === 'number') {
					QEmpowerDamage = qEmpowerPercentHP.value * targetMissingHP;
				} else {
					console.warn('[CHAMPION_SPECIFICS varus] failed to calculate w q empower percent hp', qEmpowerPercentHP);
				}

				const maxQEmpowerPercentHP = championAbilityVariableValue('MaxQEmpowerPercentHP', wParams);
				if (typeof maxQEmpowerPercentHP.value === 'number') {
					MaxQEmpowerDamage = maxQEmpowerPercentHP.value * targetMissingHP;
				} else {
					console.warn('[CHAMPION_SPECIFICS varus] failed to calculate w max q empower percent hp', maxQEmpowerPercentHP);
				}

				return {
					PercentHPDamagePerStack: {
						value: PercentHPDamagePerStack,
					},
					MaxPercentHPDamage: {
						value: MaxPercentHPDamage,
					},
					QEmpowerDamage: {
						value: QEmpowerDamage,
					},
					MaxQEmpowerDamage: {
						value: MaxQEmpowerDamage,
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
				PercentHPDamagePerStack: {
					isCustom: true,
					type: VariableType.magic,
				},
				MaxPercentHPDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				QEmpowerDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				MaxQEmpowerDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['DebuffDuration', 'MaxStacks', 'CDRPerBlightStack', 'MaxMonsterDamage'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Varus', typeof IVarus, 'e'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['GroundDuration', 'GrievousAmount'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Varus', typeof IVarus, 'r'>()({
			meta: {
				RootDuration: {
					type: VariableType.affectedByTenacity,
				},
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveStacks'],
		}),
	},
	basicAttackVars(self, { onHit }) {
		if (self.abilityLevels.value.w <= 0) {
			return;
		}
		const variant = self.champion.value?.abilities.w.variants[0];
		if (!variant) {
			return;
		}
		const onHitDamage = championAbilityVariableValue('OnHitDamage', {
			abilityKey: 'w',
			abilityVariant: variant,
			damageSource: self,
		});
		if (typeof onHitDamage.value === 'number') {
			onHit.push({ type: VariableType.magic, value: onHitDamage.value, modifyMeta: { source: 'abilityOnHit' } });
		} else {
			console.warn('[CHAMPION_SPECIFICS varus] failed to calculate w on-hit damage', onHitDamage);
		}
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { calculatedVariables }) {
				const { passiveVariantActive } = self.internalData.value;
				const passiveParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};

				let bonusAS: IVariableValueResult | undefined;

				if (passiveVariantActive === passiveOptions.champion) {
					bonusAS = championAbilityVariableValue('PassiveAS', passiveParams);

					const asCap = championAbilityVariableValue('NewASCap', passiveParams);
					if (typeof asCap.value === 'number') {
						calculatedVariables.attackSpeedCap = asCap.value;
					} else {
						console.warn('[CHAMPION_SPECIFICS varus] failed to calculate passive as cap', asCap);
					}
				} else if (passiveVariantActive) {
					bonusAS = championAbilityVariableValue('PassiveASMinion', passiveParams);
				}

				if (bonusAS) {
					if (typeof bonusAS.value === 'number') {
						championPassiveStats.bonusAttackSpeedPercent = bonusAS.value;
					} else {
						console.warn('[CHAMPION_SPECIFICS varus] failed to calculate passive bonus as', bonusAS);
					}
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { bonusStats, totalPreMultipliersStats, championPassiveStats, itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
				const { passiveVariantActive } = self.internalData.value;
				const passiveParams: IGameVariableValueParameters['championAbility'] = {
					abilityKey: 'passive',
					abilityVariant: self.champion.value!.abilities.passive.variants[0]!,
					damageSource: self,
				};

				let asToAD: IVariableValueResult | undefined;
				let asToAP: IVariableValueResult | undefined;

				if (passiveVariantActive === passiveOptions.champion) {
					asToAD = championAbilityVariableValue('AStoADChampion', passiveParams);
					asToAP = championAbilityVariableValue('AStoAPChampion', passiveParams);
				} else if (passiveVariantActive) {
					asToAD = championAbilityVariableValue('AStoADMinion', passiveParams);
					asToAP = championAbilityVariableValue('AStoAPMinion', passiveParams);
				}

				const bonusASPercent = bonusStats.bonusAttackSpeedPercent - (championPassiveStats.bonusAttackSpeedPercent ?? 0);
				if (asToAD) {
					if (typeof asToAD.value === 'number') {
						const value = asToAD.value * bonusASPercent;
						championPassiveStats.attackDamage = value;
						bonusStats.attackDamage += value;
						totalPreMultipliersStats.attackDamage += value;
					} else {
						console.warn('[CHAMPION_SPECIFICS varus] failed to calculate passive bonus ad', asToAD);
					}
				}
				if (asToAP) {
					if (typeof asToAP.value === 'number') {
						const value = asToAP.value * bonusASPercent;
						calculatedVariables.apMultipliersBase += value;
						championPassiveStats.abilityPower = value;
						bonusStats.abilityPower += value;
						totalPreMultipliersStats.abilityPower += value;

						if (calculatedVariables.rabadonApMultiplier) {
							const rabadonAP = calculatedVariables.rabadonApMultiplier * value;
							itemPassivesStats.abilityPower += rabadonAP;
							itemTotalStats.abilityPower += rabadonAP;
							totalPreMultipliersStats.abilityPower += rabadonAP;
							calculatedVariables.rabadonMagicalOpus! += rabadonAP;
						}

						if (calculatedVariables.blackfireTorchBBlazeMultiplier) {
							const rabadonAP = calculatedVariables.blackfireTorchBBlazeMultiplier * value;
							itemPassivesStats.abilityPower += rabadonAP;
							itemTotalStats.abilityPower += rabadonAP;
							totalPreMultipliersStats.abilityPower += rabadonAP;
							calculatedVariables.blackfireTorchBBlazeAP! += rabadonAP;
						}
					} else {
						console.warn('[CHAMPION_SPECIFICS varus] failed to calculate passive bonus ap', asToAP);
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Varus'>;
