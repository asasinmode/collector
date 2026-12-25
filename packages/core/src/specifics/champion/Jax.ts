import type IJax from '@lolcalc/data/files/champion/Jax.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const maxPassiveStacks = dataValueMaxStacks<'Jax', typeof IJax>('passive', 'MaxStacks');

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, maxPassiveStacks(self)),
		};
	},
	passive: {
		maxStacks: maxPassiveStacks,
		variables: defineChampionVariables<'Jax', typeof IJax, 'passive'>()({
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
				AttackSpeedPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const attackSpeedPerStack = readAbilityVar(self, 'passive', 'AttackSpeedPerStack', { level: self.level.value });
				if (attackSpeedPerStack !== undefined) {
					championPassiveStats.bonusAttackSpeedPercent = self.internalData.value.passiveStacks * attackSpeedPerStack;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Jax'>;
