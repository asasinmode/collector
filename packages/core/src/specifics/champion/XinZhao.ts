import type { IChampionAbilityVariableParams } from '@lolcalc/core/variables/game.ts';
import type IXinZhao from '@lolcalc/data/files/champion/XinZhao.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalAttackSpeed, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function calculateEBonusAS(champion: IChampion, abilityLevel: number, permanentBonusASPercent: number, totalAP: number, allAbilitiesVariants?: IChampionAbilityVariableParams['allAbilitiesVariants']): number {
	const opts = { abilityLevel, allAbilitiesVariants };
	const baseAS = readAbilityVar(champion, 'e', 'ASMod', opts);
	const asPerBonusPercent = readAbilityVar(champion, 'e', 'PermanentASToASRatio', opts);
	const apPerAS = readAbilityVar(champion, 'e', 'APToASRatio', opts);
	if (baseAS !== undefined && asPerBonusPercent !== undefined && apPerAS !== undefined) {
		return baseAS + permanentBonusASPercent / asPerBonusPercent + apPerAS * totalAP;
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
				TotalDamage: VariableType.physical,
				TotalHealing: VariableType.heal,
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'XinZhao', typeof IXinZhao, 'e'>()({
			known: {
				f1: [],
			},
			calculate(self) {
				const permanentBonusASPercent = self.stats.value.bonus.bonusAttackSpeedPercent - self.stats.value.effect.bonusAttackSpeedPercent - (self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0);
				return {
					f1: calculateEBonusAS(self.champion.value!, self.abilityLevels.value.e, permanentBonusASPercent, self.stats.value.total.abilityPower, self.allAbilityVariants.value),
				};
			},
			meta: {
				f1: {
					displayedName: 'BonusAS',
					multiplier: 100,
				},
				ChargeDamage: VariableType.magic,
				SlowAmount: VariableType.affectedBySlowResist,
				SlowDuration: VariableType.affectedByTenacity,
			},
			uninteresting: ['ASDuration', 'PermanentASToASRatio', 'APToASRatio'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { baseOnLevelStats, championPassiveStats, bonusStats, effectStats, totalPreMultipliersStats, totalStats }, { debuffs }) {
				if (!self.internalData.value.isEASActive) return;

				const permanentBonusASPercent = bonusStats.bonusAttackSpeedPercent - effectStats.bonusAttackSpeedPercent - (championPassiveStats.bonusAttackSpeedPercent ?? 0);
				const as = calculateEBonusAS(self.champion.value!, self.abilityLevels.value.e, permanentBonusASPercent, totalStats.abilityPower, self.allAbilityVariants.value);
				if (!Number.isNaN(as)) {
					applyPostTotalAttackSpeed(as, { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats }, debuffs);
				}
			},
			priority: HOOK_PRIORITIES.postTotal.XinZhao,
		},
	},
} satisfies IChampionSpecific<'XinZhao'>;
