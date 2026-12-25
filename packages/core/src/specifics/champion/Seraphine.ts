import type ISeraphine from '@lolcalc/data/files/champion/Seraphine.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Seraphine', typeof ISeraphine>('passive', 'MaxNotes', 5);

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Seraphine', typeof ISeraphine, 'passive'>()({
			known: {
				BonusRange: [],
			},
			calculate(self) {
				return {
					BonusRange: {
						value: self.stats.value.championPassive.attackRange ?? 0,
					},
				};
			},
			meta: {
				BonusRange: {
					isCustom: true,
				},
				AutoDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['BonusAARange', 'NoteDuration', 'MaxNotes', 'AllyNoteDamagePercent'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.passiveStacks) {
					const rangePerNote = readAbilityVar(self, 'passive', 'BonusAARange', { level: self.level.value });
					if (rangePerNote !== undefined) {
						championPassiveStats.attackRange = rangePerNote * self.internalData.value.passiveStacks;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Seraphine'>;
