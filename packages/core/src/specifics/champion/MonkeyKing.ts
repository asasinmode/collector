import type IMonkeyKing from '@lolcalc/data/files/champion/MonkeyKing.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'MonkeyKing', typeof IMonkeyKing>('passive', 'MaxStacks');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'MonkeyKing', typeof IMonkeyKing, 'passive'>()({
			known: {
				CalculatedBonusArmor: [],
				HPRegenPer5: [],
			},
			calculate(self) {
				return {
					CalculatedBonusArmor: {
						value: self.stats.value.championPassive.armor ?? 0,
					},
					HPRegenPer5: {
						value: self.stats.value.championPassive.hpRegen ?? 0,
					},
				};
			},
			meta: {
				CalculatedBonusArmor: {
					isCustom: true,
					displayedName: 'Armor',
				},
				BonusArmor: {
					displayedName: 'ArmorPerStack',
				},
				HPRegenPer5: {
					isCustom: true,
					type: VariableType.hpRegen,
				},
			},
			uninteresting: ['StackMultiplier', 'StackDuration', 'MaxStacks', 'HealthPercentPer5'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const bonusArmor = readAbilityVar(self, 'passive', 'BonusArmor', { level: self.level.value });
				if (bonusArmor !== undefined) {
					championPassiveStats.armor = (self.internalData.value.passiveStacks + 1) * bonusArmor;
				}
			},
		},
		postTotal: {
			handler(self, { totalStats, totalPreMultipliersStats, bonusStats, championPassiveStats }) {
				const bonusHPRegen = readAbilityVar(self, 'passive', 'HealthPercentPer5', { level: self.level.value });
				if (bonusHPRegen !== undefined) {
					const regenPer5 = totalStats.hp * (self.internalData.value.passiveStacks + 1) * bonusHPRegen;
					championPassiveStats.hpRegen = regenPer5;
					totalPreMultipliersStats.hpRegen += championPassiveStats.hpRegen;
					totalStats.hpRegen += championPassiveStats.hpRegen;
					bonusStats.hpRegen += championPassiveStats.hpRegen;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.MonkeyKing,
		},
	},
} satisfies IChampionSpecific<'MonkeyKing'>;
