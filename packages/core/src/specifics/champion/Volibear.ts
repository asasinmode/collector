import type IVolibear from '@lolcalc/data/files/champion/Volibear.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalAttackSpeed, clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Volibear', typeof IVolibear>('passive', 'BounceCounterMax');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Volibear', typeof IVolibear, 'passive'>()({
			known: {
				AttackSpeedPercent: [],
			},
			calculate(self) {
				return {
					AttackSpeedPercent: {
						value: self.stats.value.championPassive.bonusAttackSpeedPercent ?? 0,
					},
				};
			},
			meta: {
				ChainLightningDamage: {
					type: VariableType.magic,
				},
				AttackSpeedPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['BuffDuration'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats }, { debuffs }) {
				const attackSpeedPerStack = readAbilityVar(self, 'passive', 'AttackSpeedCalc', {
					level: self.level.value,
					stats: { total: totalStats },
				});
				if (attackSpeedPerStack !== undefined) {
					applyPostTotalAttackSpeed(self.internalData.value.passiveStacks * attackSpeedPerStack, { baseOnLevelStats, championPassiveStats, bonusStats, totalPreMultipliersStats, totalStats }, debuffs);
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Volibear,
		},
	},
} satisfies IChampionSpecific<'Volibear'>;
