import type INasus from '@lolcalc/data/files/champion/Nasus.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function wCalculateMS(champion: IChampion, progress: number, wLevel: number): number {
	const minMSSlow = readAbilityVar(champion, 'w', 'SlowBase', { abilityLevel: wLevel });
	const maxMSSlow = readAbilityVar(champion, 'w', 'MaxSlowTooltipOnly', { abilityLevel: wLevel });

	if (minMSSlow !== undefined && maxMSSlow !== undefined) {
		return progress === 1 ? minMSSlow : progress ? minMSSlow + ((maxMSSlow - minMSSlow) * progress) / 100 : 0;
	}
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			wProgress: clampInt(self.internalData.value.wProgress, 100),
		};
	},
	w: {
		derivedSlow: ((progress, self) => {
			return self?.effectsOntoTargetVars.value.nasusWSlow ?? wCalculateMS(self.champion.value!, progress, self.abilityLevels.value.w);
		}) satisfies IDeriveProgressFn,
		calculateSlow: wCalculateMS,
		variables: defineChampionVariables<'Nasus', typeof INasus, 'w'>()({
			known: {
				AttackSpeedSlow: [],
				MoveSpeedSlow: [],
			},
			calculate(self) {
				return {
					MoveSpeedSlow: {
						value: self.effectsOntoTargetVars.value.nasusWSlow ?? 0,
					},
					AttackSpeedSlow: {
						value: self.effectsOntoTargetVars.value.nasusWCripple ?? 0,
					},
				};
			},
			meta: {
				MaxSlowTooltipOnly: {
					type: VariableType.affectedBySlowResist,
				},
				MoveSpeedSlow: {
					isCustom: true,
					resultsIsPercentage: true,
					type: VariableType.affectedBySlowResist,
				},
				AttackSpeedSlow: {
					isCustom: true,
					resultsIsPercentage: true,
				},
				Duration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['SlowBase', 'AttackSpeedSlowMult'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const lifeSteal = readAbilityVar(self, 'passive', 'LifestealTooltip', { level: self.level.value });
				if (lifeSteal !== undefined) {
					championPassiveStats.lifeSteal = lifeSteal / 100;
				}
			},
		},
	},
	effectOntoTargetVars(self, vars) {
		vars.nasusWSlow = wCalculateMS(self.champion.value!, self.internalData.value.wProgress, self.abilityLevels.value.w);
		const msToASSlowRatio = readAbilityVar(self.champion.value!, 'w', 'AttackSpeedSlowMult', { abilityLevel: self.abilityLevels.value.w });
		if (msToASSlowRatio !== undefined) {
			vars.nasusWCripple = vars.nasusWSlow * msToASSlowRatio;
		}
	},
} satisfies IChampionSpecific<'Nasus'>;
