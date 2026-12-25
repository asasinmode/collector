import type IFiddlesticks from '@lolcalc/data/files/champion/Fiddlesticks.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	q: {
		variables: defineChampionVariables<'Fiddlesticks', typeof IFiddlesticks, 'q'>()({
			known: {
				HealthDamage: [],
				HealthDamageFeared: [],
			},
			calculate(self, target) {
				const targetHP = target?.stats.value.total.hp ?? 0;
				const percentHPDmg = readAbilityVar(self, 'q', 'TotalPercentHealthDamage');
				const minDmg = readAbilityVar(self, 'q', 'MinimumDamage');
				const percentHPDmgFeared = readAbilityVar(self, 'q', 'TotalPercentHealthDamageFeared');

				const HealthDamage = percentHPDmg !== undefined && minDmg !== undefined ? Math.max(minDmg, percentHPDmg * targetHP) : Number.NaN;
				const HealthDamageFeared =
					percentHPDmgFeared !== undefined && minDmg !== undefined
						? Math.max(minDmg * (self.champion.value as typeof IFiddlesticks).abilities.q.variants[0]!.spellCalculations.TotalPercentHealthDamageFeared.mMultiplier.mNumber, percentHPDmgFeared * targetHP)
						: Number.NaN;

				return {
					HealthDamage: {
						value: HealthDamage,
					},
					HealthDamageFeared: {
						value: HealthDamageFeared,
					},
				};
			},
			meta: {
				FearDuration: {
					type: VariableType.affectedByTenacity,
				},
				MinimumDamage: {
					type: VariableType.magic,
				},
				HealthDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				HealthDamageFeared: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['MinimumDamage'],
		}),
	},
} satisfies IChampionSpecific<'Fiddlesticks'>;
