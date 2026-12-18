import type { IChampionStatName, IChampionStats } from '@lolcalc/shared';
import { ALL_CHAMPION_STATS_ENTRIES } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';

/** check `imitateInGame` internal data's property jsdoc */
const bonusImitatingStats: IChampionStatName[] = ['hp', 'armor', 'magicResist'];

export default {
	bonusImitatingStats,
	setupData(self) {
		return {
			...(Object.fromEntries(
				ALL_CHAMPION_STATS_ENTRIES.map(([statName, statMeta]) => {
					return [statName, Math.max(0, self.internalData.value[statName] ?? self.stats.value.initial[statName] * (statMeta.isPercentage ? 100 : 1))];
				}),
			) as IChampionStats),
			imitateInGame: clamp(0, Math.round(self.internalData.value.imitateInGame ?? 0), 1),
		};
	},
	calculateHooks: {
		postInit: {
			handler(self, { baseStats, championPassiveStats }) {
				for (const [statName, statMeta] of ALL_CHAMPION_STATS_ENTRIES) {
					if (statName === 'bonusAttackSpeedPercent') {
						championPassiveStats.bonusAttackSpeedPercent = self.internalData.value[statName] * (statMeta.isPercentage ? 0.01 : 1);
					} else if (self.internalData.value[statName] !== undefined) {
						const value = self.internalData.value[statName] * (statMeta.isPercentage ? 0.01 : 1);
						if (self.internalData.value.imitateInGame && bonusImitatingStats.includes(statName)) {
							championPassiveStats[statName] = value;
						} else {
							baseStats[statName] = value;
						}
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'TargetDummy'>;
