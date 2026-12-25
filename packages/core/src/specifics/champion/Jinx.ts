import type IJinx from '@lolcalc/data/files/champion/Jinx.json';
import { formatImagePath } from '@lolcalc/data/meta.ts';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IAbilityImgIndexGetter, IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

/* doesn't seem to be in passive's data */
const passiveMaxStacks = 5;
const qBuffOptions = {
	minigun0: 0,
	minigun1: 1,
	minigun2: 2,
	minigun3: 3,
	fishbones: 4,
};

function calculatePassiveMS(champion: IChampion, progress: number, passiveStacks: number): number {
	const ms = readAbilityVar(champion, 'passive', 'MSBuff');
	return ms !== undefined ? ms * progress * passiveStacks * 0.0001 : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks),
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100, 100),
			qBuff: clampInt(self.internalData.value.qBuff, 4),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		derivedMS: ((progress, self): number => {
			return (self?.stats.value.variables.jinxPassiveMS ?? calculatePassiveMS(self.champion.value!, progress, self.internalData.value.passiveStacks)) * 100;
		}) satisfies IDeriveProgressFn<false, 'Jinx'>,
		variables: defineChampionVariables<'Jinx', typeof IJinx, 'passive'>()({
			known: {
				BonusMSPercent: [],
				BonusAS: [],
			},
			calculate(self) {
				return {
					BonusMSPercent: {
						value: self.stats.value.variables.jinxPassiveMS ?? 0,
					},
					BonusAS: {
						value: self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0,
					},
				};
			},
			meta: {
				BonusMSPercent: {
					isCustom: true,
					resultsMultiplier: 100,
					resultsIsPercentage: true,
				},
				BonusAS: {
					isCustom: true,
					resultsMultiplier: 100,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['BuffDuration', 'ASBuff', 'MSBuff', 'AssistMarkerDuration'],
		}),
	},
	q: {
		buffOptions: qBuffOptions,
		modifyVariantData(abillityVariant, _binData, variantData) {
			if (variantData.mSpell?.mImgIconName) {
				abillityVariant.image = variantData.mSpell.mImgIconName.map(formatImagePath);
			}
		},
		abilityImgVariantIndex: [(self) => self.internalData.value.qBuff, (qBuff) => (qBuff === qBuffOptions.fishbones ? 0 : 1)] as IAbilityImgIndexGetter<number, 'Jinx'>,
		variables: defineChampionVariables<'Jinx', typeof IJinx, 'q'>()({
			known: {
				MinigunAS: [],
			},
			calculate(self) {
				return {
					MinigunAS: {
						value: self.stats.value.variables.jinxQAS ?? 0,
					},
				};
			},
			meta: {
				MinigunAS: {
					isCustom: true,
					resultsMultiplier: 100,
					resultsIsPercentage: true,
				},
				RocketDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['RocketASPDPenalty', 'MinigunAttackSpeedDuration', 'MinigunAttackSpeedStacks'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Jinx', typeof IJinx, 'w'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				SlowPercent: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'Jinx', typeof IJinx, 'e'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				RootDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['GrenadeDuration'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Jinx', typeof IJinx, 'r'>()({
			known: {
				CalculatedPercentDamage: [],
			},
			calculate(self, target) {
				const percentDamage = readAbilityVar(self, 'r', 'PercentDamage');
				return {
					CalculatedPercentDamage: {
						value: percentDamage !== undefined ? percentDamage * 0.01 * (target ? (target.stats.value.total.hp ?? 0) - Math.min(target.stats.value.total.hp, target.currentHealth.value) : 0) : Number.NaN,
					},
				};
			},
			meta: {
				DamageFloor: {
					type: VariableType.physical,
				},
				DamageMax: {
					type: VariableType.physical,
				},
				PercentDamage: {
					displayedName: 'MissingHPPercent',
				},
				CalculatedPercentDamage: {
					isCustom: true,
					displayedName: 'PercentDamage',
					type: VariableType.physical,
				},
			},
			uninteresting: ['AoEDamageMult', 'MonsterExecuteMax'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				const { passiveStacks, passiveMSProgress, qBuff } = self.internalData.value;
				const champion = self.champion.value!;
				const allAbilitiesVariants = self.allAbilityVariants.value;
				if (passiveStacks) {
					pipeline.attackSpeedCap = 90;

					variables.jinxPassiveMS = calculatePassiveMS(champion, passiveMSProgress, passiveStacks);
					pipeline.totalBonusPercentMoveSpeed += variables.jinxPassiveMS;

					const as = readAbilityVar(champion, 'passive', 'ASBuff', { allAbilitiesVariants });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as * passiveStacks * 0.01;
					}
				}

				if (qBuff === qBuffOptions.fishbones) {
					const range = readAbilityVar(champion, 'q', 'RocketBonusRange', { allAbilitiesVariants, abilityLevel: self.abilityLevels.value.q });
					if (range !== undefined) {
						championPassiveStats.attackRange = range;
					}
				} else if (qBuff) {
					const maxAS = readAbilityVar(champion, 'q', 'MinigunAttackSpeedMax', { allAbilitiesVariants, abilityLevel: self.abilityLevels.value.q });
					if (maxAS !== undefined) {
						const firstStackAS = maxAS / 2;
						championPassiveStats.bonusAttackSpeedPercent = (championPassiveStats.bonusAttackSpeedPercent ?? 0) + (firstStackAS + firstStackAS * 0.5 * (qBuff - 1)) * 0.01;
						variables.jinxQAS = championPassiveStats.bonusAttackSpeedPercent;
					}
				}
			},
		},
		postBonus: {
			handler(self, { totalPreMultipliersStats, bonusStats, baseOnLevelStats }) {
				if (self.internalData.value.qBuff === qBuffOptions.fishbones) {
					const asPenalty = readAbilityVar(self.champion.value!, 'q', 'RocketASPDPenalty', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.q });
					if (asPenalty !== undefined) {
						const penaltyPercent = bonusStats.bonusAttackSpeedPercent * asPenalty;
						const penalty = baseOnLevelStats.attackSpeedRatio * penaltyPercent;
						totalPreMultipliersStats.bonusAttackSpeedPercent -= penaltyPercent;
						totalPreMultipliersStats.attackSpeed -= penalty;
						bonusStats.bonusAttackSpeedPercent -= penaltyPercent;
						bonusStats.attackSpeed -= penalty;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Jinx'>;
