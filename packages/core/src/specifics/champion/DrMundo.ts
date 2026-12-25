import type IDrMundo from '@lolcalc/data/files/champion/DrMundo.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'DrMundo', typeof IDrMundo, 'passive'>()({
			known: {
				HealthRegen: [],
				CannisterHpRestore: [],
			},
			calculate(self) {
				const cannisterPercentRestore = readAbilityVar(self.champion.value!, 'passive', 'MaxHealthGain', { allAbilitiesVariants: self.allAbilityVariants.value });
				const hpRestore = cannisterPercentRestore !== undefined ? cannisterPercentRestore * self.stats.value.total.hp : 0;

				return {
					HealthRegen: {
						value: self.stats.value.championPassive.hpRegen ?? 0,
					},
					CannisterHpRestore: {
						value: hpRestore,
					},
				};
			},
			meta: {
				HealthRegen: {
					type: VariableType.hpRegen,
					isCustom: true,
				},
				CannisterHpRestore: {
					type: VariableType.heal,
					isCustom: true,
				},
			},
			uninteresting: ['CurrentHealthLoss', 'CannisterGroundDuration', 'PassiveCooldownRefund', 'MaxHealthGain'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalStats, bonusStats, championPassiveStats }) {
				const maxHealthRegenPercent = readAbilityVar(self, 'passive', 'MaxHealthRegen', { level: self.level.value });
				if (maxHealthRegenPercent !== undefined) {
					championPassiveStats.hpRegen = maxHealthRegenPercent * totalStats.hp;
					bonusStats.hpRegen += championPassiveStats.hpRegen;
					totalStats.hpRegen += championPassiveStats.hpRegen;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.DrMundo,
		},
	},
} satisfies IChampionSpecific<'DrMundo'>;
