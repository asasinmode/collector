import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { ITEMS_BY_NAME, STAT_ICON } from '@lolcalc/data';
import type IAkali from '@lolcalc/data/files/champion/Akali.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import { computed } from 'vue';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn, IEffectControlsProps, IInternalItemDataOf } from '../index.ts';
import { clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

function passivePreSnapshotRange(self: DamageSource<'Akali'>): number {
	const preMultipliersNoPassive = self.stats.value.totalPreMultipliers.attackRange - (self.internalData.value.passiveSnapshotRange ?? 0);

	let rfcWithoutPassive = 0;
	if ((self.internalItemData.value as IInternalItemDataOf<'rfc'>)?.sharpshooter) {
		rfcWithoutPassive = Math.min(ITEMS_BY_NAME.rfc?.dataValues.MaxRangeIncrease, Math.floor(preMultipliersNoPassive * ITEMS_BY_NAME.rfc?.dataValues.RangePercentIncrease));
	}

	return preMultipliersNoPassive + rfcWithoutPassive;
}

function calculateWMS(progress: number, champion: IChampion, abilityLevel: number) {
	const msPercent = readAbilityVar(champion, 'w', 'MovementSpeed', { abilityLevel });
	return msPercent !== undefined ? msPercent * progress * 0.01 : Number.NaN;
}

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
			passiveSnapshotRange: nonNegInt(self.internalData.value.passiveSnapshotRange),
			wMSProgress: clampInt(self.internalData.value.wMSProgress, 100),
		};
	},
	passive: {
		variables: defineChampionVariables<'Akali', typeof IAkali, 'passive'>()({
			meta: {
				Damage: {
					type: VariableType.magic,
				},
			},
		}),
		extraControls: {
			model: (self) =>
				computed({
					get() {
						return self.internalData.value.passiveSnapshotRange ? 1 : 0;
					},
					set(value) {
						if (value) {
							self.internalData.value.passiveSnapshotRange = passivePreSnapshotRange(self);
						} else {
							self.internalData.value.passiveSnapshotRange = undefined;
						}
					},
				}),
			refresh(self) {
				self.internalData.value.passiveSnapshotRange = passivePreSnapshotRange(self);
			},
			currentlySnapshot(_effectData, self) {
				return `currently snapshot: <const>%i:${STAT_ICON.attackRange}% ${Math.floor(self.internalData.value.passiveSnapshotRange ?? 0)}</const>`;
			},
		} satisfies IEffectControlsProps<[], 'Akali'>,
	},
	q: {
		variables: defineChampionVariables<'Akali', typeof IAkali, 'q'>()({
			meta: {
				Damage: {
					type: VariableType.magic,
				},
				SlowPercentage: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	w: {
		derivedMS: ((progress, self) => self?.stats.value.variables.akaliWBonusMS ?? calculateWMS(progress, self.champion.value!, self.abilityLevels.value.w)) satisfies IDeriveProgressFn,
		variables: defineChampionVariables<'Akali', typeof IAkali, 'w'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.variables.akaliWBonusMS ?? 0,
					},
				};
			},
			meta: {
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['MovementSpeedDuration', 'EnergyRestore'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Akali', typeof IAkali, 'e'>()({
			meta: {
				E1Damage: {
					type: VariableType.magic,
				},
				E2DamageCalc: {
					type: VariableType.magic,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Akali', typeof IAkali, 'r'>()({
			known: {
				Cast2Damage: [],
			},
			calculate(self, target) {
				let Cast2Damage = Number.NaN;

				const dmgMin = readAbilityVar(self, 'r', 'Cast2DamageMin');
				const dmgMax = readAbilityVar(self, 'r', 'Cast2DamageMax');
				const executeThreshold = readAbilityVar(self, 'r', 'MaxExecuteThreshold');
				if (dmgMin !== undefined && dmgMax !== undefined && executeThreshold !== undefined) {
					const currentHPPercent = target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) / target.stats.value.total.hp : 0;
					const dmgDiffMult = Math.min(1, (1 - currentHPPercent) / (1 - executeThreshold));
					Cast2Damage = dmgMin + dmgDiffMult * (dmgMax - dmgMin);
				}

				return {
					Cast2Damage: {
						value: Cast2Damage,
					},
				};
			},
			meta: {
				Cast1Damage: {
					type: VariableType.magic,
				},
				Cast2DamageMin: {
					type: VariableType.magic,
				},
				Cast2DamageMax: {
					type: VariableType.magic,
				},
				Cast2Damage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['CooldownBetweenCasts', 'MaxExecuteThreshold'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				championPassiveStats.attackRange = self.internalData.value.passiveSnapshotRange;
			},
		},
		onChampionPassive: {
			handler(self, _stats, { variables, pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const msPercent = readAbilityVar(self, 'passive', 'PassiveSpeedBonus', { level: self.level.value });
					if (msPercent !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += msPercent;
					}
				}
				if (self.internalData.value.wMSProgress) {
					const ms = calculateWMS(self.internalData.value.wMSProgress, self.champion.value!, self.abilityLevels.value.w);
					if (!Number.isNaN(ms)) {
						variables.akaliWBonusMS = ms;
						pipeline.totalBonusPercentMoveSpeed += ms * 0.01;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Akali'>;
