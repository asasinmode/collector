import type IKindred from '@lolcalc/data/files/champion/Kindred.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	variables: defineChampionVariables<'Kindred', typeof IKindred, 'passive'>()({
		known: {
			'{64290302}': [],
		},
		calculate(self) {
			return {
				'{64290302}': {
					value: self.internalData.value.passiveStacks,
				},
			};
		},
		meta: {
			'{64290302}': {
				displayedName: 'Marks',
			},
		},
	}),
	passive: {
		variables: defineChampionVariables<'Kindred', typeof IKindred, 'passive'>()({
			known: {
				f1: [],
				Marks: [],
				FirstTierRangeIncreaseTT: [75],
			},
			calculate(self) {
				const rangePerStack = readAbilityVar(self.champion.value!, 'passive', 'RangeIncrease', { allAbilitiesVariants: self.allAbilityVariants.value });
				const firstTierMult = readAbilityVar(self.champion.value!, 'passive', 'FirstTierMultiplier', { allAbilitiesVariants: self.allAbilityVariants.value });
				const FirstTierRangeIncreaseTT = rangePerStack !== undefined && firstTierMult !== undefined ? rangePerStack * firstTierMult : Number.NaN;

				return {
					f1: {
						value: self.stats.value.championPassive.attackRange ?? 0,
					},
					FirstTierRangeIncreaseTT: {
						value: FirstTierRangeIncreaseTT,
					},
					Marks: {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'BonusRange',
				},
				Marks: {
					isCustom: true,
				},
			},
			uninteresting: ['InitialMarkThreshold', 'AdditionalMarkThreshold', 'RangeIncrease', 'FirstTierRangeIncreaseTT'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const { passiveStacks } = self.internalData.value;
				if (!passiveStacks) return;

				const champion = self.champion.value!;
				const allAbilitiesVariants = self.allAbilityVariants.value;
				const firstMarksThreshold = readAbilityVar(champion, 'passive', 'InitialMarkThreshold', { allAbilitiesVariants });
				const subsequentThresholds = readAbilityVar(champion, 'passive', 'AdditionalMarkThreshold', { allAbilitiesVariants });
				const rangePerStep = readAbilityVar(champion, 'passive', 'RangeIncrease', { allAbilitiesVariants });
				const firstTierMult = readAbilityVar(champion, 'passive', 'FirstTierMultiplier', { allAbilitiesVariants });
				if (rangePerStep !== undefined && firstTierMult !== undefined && firstMarksThreshold !== undefined && subsequentThresholds !== undefined) {
					let stacksRemaining = passiveStacks - firstMarksThreshold;
					let totalRange = 0;
					while (stacksRemaining >= 0) {
						if (!totalRange) {
							totalRange += rangePerStep * firstTierMult;
						} else {
							totalRange += rangePerStep;
						}
						stacksRemaining -= subsequentThresholds;
					}
					championPassiveStats.attackRange = totalRange;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Kindred'>;
