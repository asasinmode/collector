import type IDraven from '@lolcalc/data/files/champion/Draven.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

function wCalculateMS(progress: number, champion: IChampion, abilityLevel: number): number {
	const bonusMS = readAbilityVar(champion, 'w', 'Temp_MSMod', { abilityLevel });
	return bonusMS !== undefined ? bonusMS * progress * 0.01 : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
			wMSProgress: clampInt(self.internalData.value.wMSProgress, 100),
			applyWAS: clampInt(self.internalData.value.applyWAS, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Draven', typeof IDraven, 'passive'>()({
			staticKnown: {
				DravenPassiveGoldEarned: [],
				DravenPassiveHighestBounty: [],
			},
			known: {
				Stacks: [],
			},
			calculate(self) {
				return {
					Stacks: {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				Stacks: {
					isCustom: true,
				},
			},
			uninteresting: ['StackGain', 'PassiveGoldBase', 'PassiveGoldPerStack', 'PercentOfStacksLost', 'DravenPassiveGoldEarned', 'DravenPassiveHighestBounty'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Draven', typeof IDraven, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['DurationTOOLTIP'],
		}),
	},
	w: {
		derivedMS: ((progress, self) => self?.stats.value.variables.dravenWBonusMS ?? wCalculateMS(progress, self.champion.value!, self.abilityLevels.value.w)) satisfies IDeriveProgressFn,
		variables: defineChampionVariables<'Draven', typeof IDraven, 'w'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.variables.dravenWBonusMS ?? 0,
					},
				};
			},
			meta: {
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['Temp_MSDuration', 'Temp_ASDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Draven', typeof IDraven, 'e'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Draven', typeof IDraven, 'r'>()({
			staticKnown: {
				f1: [],
			},
			known: {
				'{577427b5}': [],
			},
			calculate(self) {
				return {
					'{577427b5}': { value: self.internalData.value.passiveStacks },
				};
			},
			meta: {
				RCalculatedDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['f1', 'RDamageReductionPerHit', 'RMinDamagePercent', 'RPassiveStacksCoefficient'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				const bonusMS = wCalculateMS(self.internalData.value.wMSProgress, self.champion.value!, self.abilityLevels.value.w);
				if (!Number.isNaN(bonusMS)) {
					variables.dravenWBonusMS = bonusMS;
					pipeline.totalBonusPercentMoveSpeed += variables.dravenWBonusMS * 0.01;
				}

				if (self.internalData.value.applyWAS) {
					const bonusAS = readAbilityVar(self.champion.value!, 'w', 'Temp_AS', { abilityLevel: self.abilityLevels.value.w, allAbilitiesVariants: self.allAbilityVariants.value });
					if (bonusAS !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = bonusAS * 0.01;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Draven'>;
