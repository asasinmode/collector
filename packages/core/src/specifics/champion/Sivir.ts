import type ISivir from '@lolcalc/data/files/champion/Sivir.json';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveBonusMS: IDeriveProgressFn<false, 'Sivir'> = (progress, self) => {
	const bonusMS = readAbilityVar(self, 'passive', 'FlatMS', { level: self.level.value });
	return bonusMS !== undefined ? (bonusMS * progress) / 100 : Number.NaN;
};

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
		};
	},
	passive: {
		bonusMS: passiveBonusMS,
		variables: defineChampionVariables<'Sivir', typeof ISivir, 'passive'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.championPassive.moveSpeed,
					},
				};
			},
			meta: {
				FlatMS: {
					displayedName: 'MaxBonusMS',
				},
				BonusMS: {
					isCustom: true,
				},
			},
			uninteresting: ['HasteDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const bonusMS = passiveBonusMS(self.internalData.value.passiveMSProgress, self);
				if (!Number.isNaN(bonusMS)) {
					championPassiveStats.moveSpeed = bonusMS;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Sivir'>;
