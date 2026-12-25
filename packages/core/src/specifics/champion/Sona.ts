import type ISona from '@lolcalc/data/files/champion/Sona.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Sona', typeof ISona>('passive', 'AccelerandoCap', 2);

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveMaxStacks(self)),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		/* TotalStaccatoDamage is from Q, DiminuendoDuration is from W, and TotalTempoMoveSpeedSlow is from E */
		variables: defineChampionVariables<'Sona', typeof ISona, 'passive', 'TotalStaccatoDamage' | 'TotalTempoMoveSpeedSlow' | 'DiminuendoDuration'>()({
			known: {
				'{1705b20f}': [],
			},
			calculate(self) {
				return {
					'{1705b20f}': {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				'{1705b20f}': {
					displayedName: 'Stacks',
					isCustom: true,
				},
				PowerChordDamage: {
					type: VariableType.magic,
				},
				TotalStaccatoDamage: {
					type: VariableType.magic,
				},
				TotalTempoMoveSpeedSlow: {
					type: VariableType.affectedBySlowResist,
				},
				TempoDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['AccelerandoAHPerStack', 'AccelerandoCap', 'AccelerandoUltCDR', 'PowerChordPassiveCountMax', 'DiminuendoDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (!self.internalData.value.passiveStacks) return;

				const hastePerStack = readAbilityVar(self.champion.value!, 'passive', 'AccelerandoAHPerStack', { allAbilitiesVariants: self.allAbilityVariants.value });
				if (hastePerStack !== undefined) {
					championPassiveStats.basicHaste = hastePerStack * self.internalData.value.passiveStacks;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Sona'>;
