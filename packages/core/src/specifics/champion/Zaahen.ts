import type IZaahen from '@lolcalc/data/files/champion/Zaahen.json';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalPercentAD, clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Zaahen', typeof IZaahen>('passive', 'MaxStacks');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Zaahen', typeof IZaahen, 'passive'>()({
			known: {
				BonusADPercent: [],
				BonusAD: [],
			},
			calculate(self) {
				return {
					BonusADPercent: {
						value: self.stats.value.variables.zaahenPassiveAdMultiplier ?? 0,
					},
					BonusAD: {
						value: self.stats.value.championPassive.attackDamage ?? 0,
					},
				};
			},
			meta: {
				BonusADPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				BonusAD: {
					isCustom: true,
				},
			},
			uninteresting: ['MaxStacks', 'ReviveDuration'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalPreMultipliersStats, totalMultipliersStats, championPassiveStats, bonusStats, totalStats, dragonStats }, { variables, pipeline }) {
				const { passiveStacks } = self.internalData.value;
				if (!passiveStacks) {
					return;
				}

				const adPercentPerStack = readAbilityVar(self, 'passive', 'PercentBonusADCalc');
				const maxStacksMult = readAbilityVar(self, 'passive', 'MaxStacksMultiplier');
				if (adPercentPerStack === undefined || maxStacksMult === undefined) {
					return;
				}

				const maxStacks = passiveMaxStacks(self);
				const bonusADPercent = passiveStacks * adPercentPerStack * (passiveStacks === maxStacks ? maxStacksMult : 1);
				variables.zaahenPassiveAdMultiplier = bonusADPercent;

				applyPostTotalPercentAD(totalPreMultipliersStats.attackDamage, bonusADPercent, { championPassiveStats, totalMultipliersStats, totalStats, bonusStats, dragonStats }, { variables, pipeline });
			},
			priority: HOOK_PRIORITIES.postTotal.Zaahen,
		},
	},
} satisfies IChampionSpecific<'Zaahen'>;
