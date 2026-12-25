import type IBrand from '@lolcalc/data/files/champion/Brand.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Brand', typeof IBrand, 'passive'>()({
			known: {
				HealthDamage: [],
				CalculatedExplosionDamage: [],
			},
			calculate(self, target) {
				const targetHP = target?.stats.value.total.hp ?? 0;
				const burnPercent = readAbilityVar(self, 'passive', 'PercentHealthDamage');
				const explosionPercent = readAbilityVar(self, 'passive', 'ExplosionDamage');
				return {
					HealthDamage: {
						value: burnPercent !== undefined ? (burnPercent * targetHP) / 100 : Number.NaN,
					},
					CalculatedExplosionDamage: {
						value: explosionPercent !== undefined ? explosionPercent * targetHP : Number.NaN,
					},
				};
			},
			meta: {
				HealthDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				ExplosionDamage: {
					displayedName: 'PercentExplosionDamage',
				},
				CalculatedExplosionDamage: {
					isCustom: true,
					type: VariableType.magic,
					displayedName: 'ExplosionDamage',
				},
			},
			uninteresting: ['JungleMonsterDPSCap', 'EpicMonsterDPSCap'],
		}),
	},
} satisfies IChampionSpecific<'Brand'>;
