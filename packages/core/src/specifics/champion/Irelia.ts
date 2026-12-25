import type IIrelia from '@lolcalc/data/files/champion/Irelia.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const maxPassiveStacks = dataValueMaxStacks<'Irelia', typeof IIrelia>('passive', 'MaxStacks');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, maxPassiveStacks(self)),
		};
	},
	r: {
		dataOverrides: {
			isImmobilizing: false,
		},
	},
	passive: {
		maxStacks: maxPassiveStacks,
		variables: defineChampionVariables<'Irelia', typeof IIrelia, 'passive'>()({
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
				OnHitBonus: {
					type: VariableType.magic,
				},
				AttackSpeedPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['BuffDuration', 'MaxStacks', 'OnHitStructureMod'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const attackSpeedPerStack = readAbilityVar(self, 'passive', 'SingleStackAS', { level: self.level.value });
				if (attackSpeedPerStack !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = (self.internalData.value.passiveStacks * attackSpeedPerStack) / 100;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Irelia'>;
