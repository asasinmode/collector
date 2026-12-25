import type IAkshan from '@lolcalc/data/files/champion/Akshan.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function calculatePassiveMS(progress: number, champion: IChampion, level: number, bonusAttackSpeedPercent: number): number {
	const ms = readAbilityVar(champion, 'passive', 'ASModdedMS', {
		level,
		stats: { bonus: { bonusAttackSpeedPercent } },
	});
	return ms !== undefined ? (ms * progress) / 100 : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
		};
	},
	passive: {
		derivedMS: ((progress, self): number => {
			return self?.stats.value.championPassive.moveSpeed ?? calculatePassiveMS(progress, self.champion.value!, self.level.value, self.stats.value.bonus.bonusAttackSpeedPercent);
		}) satisfies IDeriveProgressFn,
		variables: defineChampionVariables<'Akshan', typeof IAkshan, 'passive'>()({
			meta: {
				SecondAutoDamage: {
					type: VariableType.physical,
				},
				PassiveProcDamage: {
					type: VariableType.magic,
				},
				TotalShieldAmount: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['HasteDuration', 'ShieldDuration', 'SecondAutoCritRatio'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Akshan', typeof IAkshan, 'w'>()({
			staticKnown: {
				/* it's present in the ability variables but needs to be here to be used in extracting a stringtable variable */
				GameModeInteger: [1],
				f2: [],
			},
		}),
	},
	calculateHooks: {
		postBonus: {
			handler(self, { championPassiveStats, bonusStats, totalPreMultipliersStats }) {
				if (self.internalData.value.passiveMSProgress) {
					championPassiveStats.moveSpeed = calculatePassiveMS(self.internalData.value.passiveMSProgress, self.champion.value!, self.level.value, bonusStats.bonusAttackSpeedPercent);
					bonusStats.moveSpeed += championPassiveStats.moveSpeed;
					totalPreMultipliersStats.moveSpeed += championPassiveStats.moveSpeed;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Akshan'>;
