import type { IChampionStats } from '@lolcalc/shared';
import { ALL_CHAMPION_STATS_ENTRIES } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';

export default {
	setupData(self) {
		return Object.fromEntries(
			ALL_CHAMPION_STATS_ENTRIES.map(([statName, statMeta]) => {
				return [statName, Math.max(0, self.internalData.value[statName] ?? self.stats.value.initial[statName] * (statMeta.isPercentage ? 100 : 1))];
			}),
		) as IChampionStats;
	},
	calculateHooks: {
		postInit: {
			handler(self, { baseStats, championPassiveStats }) {
				for (const [statName, statMeta] of ALL_CHAMPION_STATS_ENTRIES) {
					if (statName === 'bonusAttackSpeedPercent') {
						championPassiveStats.bonusAttackSpeedPercent = self.internalData.value[statName] * (statMeta.isPercentage ? 0.01 : 1);
					} else if (self.internalData.value[statName] !== undefined) {
						baseStats[statName] = self.internalData.value[statName] * (statMeta.isPercentage ? 0.01 : 1);
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'TargetDummy'>;
