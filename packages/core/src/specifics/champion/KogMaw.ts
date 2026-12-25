import type IKogMaw from '@lolcalc/data/files/champion/KogMaw.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

/** doesn't seem to be in a variable */
const passiveMinMS = 0.1;

function calculatePassiveMS(champion: IChampion, progress: number): number {
	const ms = readAbilityVar(champion, 'passive', 'TooltipPassiveMS');
	return ms !== undefined ? (progress === 1 ? passiveMinMS : passiveMinMS + (ms - passiveMinMS) * ((progress - 1) / 99)) : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
		};
	},
	passive: {
		derivedMS: ((progress, self): number => {
			return (self?.stats.value.variables.kogMawPassiveMS ?? calculatePassiveMS(self.champion.value!, progress)) * 100;
		}) satisfies IDeriveProgressFn<false, 'KogMaw'>,
		variables: defineChampionVariables<'KogMaw', typeof IKogMaw, 'passive'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.variables.kogMawPassiveMS ?? 0,
					},
				};
			},
			meta: {
				PassiveDamage: {
					type: VariableType.true,
				},
				BonusMS: {
					resultsMultiplier: 100,
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['TooltipPassiveDuration', 'TooltipPassiveMS'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { variables, pipeline }) {
				if (self.internalData.value.passiveMSProgress) {
					variables.kogMawPassiveMS = calculatePassiveMS(self.champion.value!, self.internalData.value.passiveMSProgress);
					pipeline.totalBonusPercentMoveSpeed += variables.kogMawPassiveMS;
				}
			},
		},
	},
} satisfies IChampionSpecific<'KogMaw'>;
