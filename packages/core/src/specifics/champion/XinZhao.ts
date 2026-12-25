import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type IXinZhao from '@lolcalc/data/files/champion/XinZhao.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalAttackSpeed, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function calculateEBonusAS(self: DamageSource): number {
	const baseAS = readAbilityVar(self, 'e', 'ASMod');
	const asPerBonusPercent = readAbilityVar(self, 'e', 'PermanentASToASRatio');
	const apPerAS = readAbilityVar(self, 'e', 'APToASRatio');
	if (baseAS !== undefined && asPerBonusPercent !== undefined && apPerAS !== undefined) {
		return (
			baseAS +
			(self.stats.value.bonus.bonusAttackSpeedPercent - self.stats.value.effect.bonusAttackSpeedPercent - (self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0)) / asPerBonusPercent +
			apPerAS * self.stats.value.total.abilityPower
		);
	}
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			isEASActive: clampInt(self.internalData.value.isEASActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'XinZhao', typeof IXinZhao, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				TotalHealing: {
					type: VariableType.heal,
				},
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'XinZhao', typeof IXinZhao, 'e'>()({
			known: {
				f1: [],
			},
			calculate(self) {
				return {
					f1: {
						value: calculateEBonusAS(self),
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'BonusAS',
					multiplier: 100,
				},
				ChargeDamage: {
					type: VariableType.magic,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['ASDuration', 'PermanentASToASRatio', 'APToASRatio'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { baseOnLevelStats, championPassiveStats, bonusStats, effectStats, totalPreMultipliersStats, totalStats }, { debuffs }) {
				if (!self.internalData.value.isEASActive) return;

				const as = calculateEBonusAS({
					champion: self.champion,
					stats: {
						value: {
							bonus: { bonusAttackSpeedPercent: bonusStats.bonusAttackSpeedPercent },
							effect: { bonusAttackSpeedPercent: effectStats.bonusAttackSpeedPercent },
							total: { abilityPower: totalStats.abilityPower },
							championPassive: championPassiveStats,
						},
					},
					abilityLevels: self.abilityLevels,
				} as DamageSource);
				if (!Number.isNaN(as)) {
					applyPostTotalAttackSpeed(as, { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats }, debuffs);
				}
			},
			priority: HOOK_PRIORITIES.postTotal.XinZhao,
		},
	},
} satisfies IChampionSpecific<'XinZhao'>;
