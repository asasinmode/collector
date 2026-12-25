import type IIllaoi from '@lolcalc/data/files/champion/Illaoi.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		/* TentacleDamageTotal is from Q */
		variables: defineChampionVariables<'Illaoi', typeof IIllaoi, 'passive', 'TentacleDamageTotal'>()({
			known: {
				HealOnHit: [],
			},
			calculate(self) {
				const percent = readAbilityVar(self, 'passive', 'MissingHPPercentHeal');
				return {
					HealOnHit: {
						value: percent !== undefined ? percent * (self.stats.value.total.hp - Math.min(self.stats.value.total.hp, self.currentHealth.value)) : Number.NaN,
					},
				};
			},
			meta: {
				HealOnHit: {
					isCustom: true,
					type: VariableType.heal,
				},
				TentacleDamageTotal: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['TentacleDisabledLifetime', 'MissingHPPercentHeal'],
		}),
	},
} satisfies IChampionSpecific<'Illaoi'>;
