import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { readAbilityVar } from './shared.ts';

export default {
	calculateHooks: {
		postTotal: {
			handler(self, { bonusStats, championPassiveStats, totalStats, totalMultipliersStats }, { variables, pipeline }) {
				const bonusAd = readAbilityVar(self, 'passive', 'BonusAD', {
					level: self.level.value,
					stats: { bonus: bonusStats },
				});

				if (bonusAd !== undefined) {
					championPassiveStats.attackDamage = bonusAd;
					const multiplierValue = pipeline.midQuestMultiplier * championPassiveStats.attackDamage;
					totalMultipliersStats.attackDamage += multiplierValue;
					variables.midQuestAd = (variables.midQuestAd ?? 0) + multiplierValue;
					const value = bonusAd + multiplierValue;
					bonusStats.attackDamage += value;
					totalStats.attackDamage += value;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Hecarim,
		},
	},
} satisfies IChampionSpecific<'Hecarim'>;
