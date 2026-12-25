import type IVarus from '@lolcalc/data/files/champion/Varus.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveOptions = {
	none: 0,
	generic: 1,
	champion: 2,
};

export default {
	setupData(self) {
		return {
			passiveVariantActive: clampInt(self.internalData.value.passiveVariantActive, passiveOptions.champion),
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
				const targetMaxHP = target?.stats.value.total.hp ?? 0;
				const targetCurrentHP = target ? Math.min(targetMaxHP, target.currentHealth.value) : 0;
				const targetMissingHP = targetMaxHP - targetCurrentHP;

				const percentHPPerStack = readAbilityVar(self, 'w', 'PercentHPPerStack');
				const maxPercentHPPerStack = readAbilityVar(self, 'w', 'MaxPercentHPPerStack');
				const qEmpowerPercentHP = readAbilityVar(self, 'w', 'QEmpowerPercentHP');
				const maxQEmpowerPercentHP = readAbilityVar(self, 'w', 'MaxQEmpowerPercentHP');

				return {
					PercentHPDamagePerStack: {
						value: percentHPPerStack !== undefined ? percentHPPerStack * targetMaxHP : Number.NaN,
					},
					MaxPercentHPDamage: {
						value: maxPercentHPPerStack !== undefined ? maxPercentHPPerStack * targetMaxHP : Number.NaN,
					},
					QEmpowerDamage: {
						value: qEmpowerPercentHP !== undefined ? qEmpowerPercentHP * targetMissingHP : Number.NaN,
					},
					MaxQEmpowerDamage: {
						value: maxQEmpowerPercentHP !== undefined ? maxQEmpowerPercentHP * targetMissingHP : Number.NaN,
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
		if (self.abilityLevels.value.w <= 0 || !self.champion.value?.abilities.w.variants[0]) {
			return;
		}
		const onHitDamage = readAbilityVar(self, 'w', 'OnHitDamage');
		if (onHitDamage !== undefined) {
			onHit.push({ type: VariableType.magic, value: onHitDamage, modifyMeta: { source: 'abilityOnHit' } });
		}
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline }) {
				const { passiveVariantActive } = self.internalData.value;
				let bonusAS: number | undefined;

				if (passiveVariantActive === passiveOptions.champion) {
					bonusAS = readAbilityVar(self, 'passive', 'PassiveAS');
					const asCap = readAbilityVar(self, 'passive', 'NewASCap');
					if (asCap !== undefined) {
						pipeline.attackSpeedCap = asCap;
					}
				} else if (passiveVariantActive) {
					bonusAS = readAbilityVar(self, 'passive', 'PassiveASMinion');
				}

				if (bonusAS !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = bonusAS;
				}
			},
		},
		onTotalPreMultipliers: {
			handler(self, { bonusStats, totalPreMultipliersStats, championPassiveStats, itemPassivesStats, itemTotalStats }, { variables, pipeline }) {
				const { passiveVariantActive } = self.internalData.value;
				let asToAD: number | undefined;
				let asToAP: number | undefined;

				if (passiveVariantActive === passiveOptions.champion) {
					asToAD = readAbilityVar(self, 'passive', 'AStoADChampion');
					asToAP = readAbilityVar(self, 'passive', 'AStoAPChampion');
				} else if (passiveVariantActive) {
					asToAD = readAbilityVar(self, 'passive', 'AStoADMinion');
					asToAP = readAbilityVar(self, 'passive', 'AStoAPMinion');
				}

				const bonusASPercent = bonusStats.bonusAttackSpeedPercent - (championPassiveStats.bonusAttackSpeedPercent ?? 0);
				if (asToAD !== undefined) {
					const value = asToAD * bonusASPercent;
					championPassiveStats.attackDamage = value;
					bonusStats.attackDamage += value;
					totalPreMultipliersStats.attackDamage += value;
				}
				if (asToAP !== undefined) {
					const value = asToAP * bonusASPercent;
					pipeline.apMultipliersBase += value;
					championPassiveStats.abilityPower = value;
					bonusStats.abilityPower += value;
					totalPreMultipliersStats.abilityPower += value;

					if (pipeline.rabadonApMultiplier) {
						const rabadonAP = pipeline.rabadonApMultiplier * value;
						itemPassivesStats.abilityPower += rabadonAP;
						itemTotalStats.abilityPower += rabadonAP;
						totalPreMultipliersStats.abilityPower += rabadonAP;
						variables.rabadonMagicalOpus! += rabadonAP;
					}

					if (pipeline.blackfireTorchBBlazeMultiplier) {
						const rabadonAP = pipeline.blackfireTorchBBlazeMultiplier * value;
						itemPassivesStats.abilityPower += rabadonAP;
						itemTotalStats.abilityPower += rabadonAP;
						totalPreMultipliersStats.abilityPower += rabadonAP;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Varus'>;
