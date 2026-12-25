import type IDarius from '@lolcalc/data/files/champion/Darius.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isChampionAtMaxBleed: clampInt(self.internalData.value.isChampionAtMaxBleed, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Darius', typeof IDarius, 'passive'>()({
			meta: {
				BleedDamagePerStack: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['BleedDuration', 'MaxStacks', 'MonsterMod'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				if (!self.internalData.value.isChampionAtMaxBleed) {
					return;
				}

				const passiveAd = readAbilityVar(self, 'passive', 'NoxianMightBonusAD');
				if (passiveAd !== undefined) {
					championPassiveStats.attackDamage = passiveAd;
					if (pipeline.midQuestMultiplier) {
						variables.midQuestAd = (variables.midQuestAd ?? 0) + championPassiveStats.attackDamage * pipeline.midQuestMultiplier;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Darius'>;
