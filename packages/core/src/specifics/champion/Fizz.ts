import type IFizz from '@lolcalc/data/files/champion/Fizz.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Fizz', typeof IFizz, 'passive'>()({
			uninteresting: ['DamageReductionMax'],
		}),
	},
	damageIOVars(self, vars) {
		if (!self.champion.value?.abilities.passive.variants[0]) {
			return;
		}
		const amount = readAbilityVar(self, 'passive', 'DamageReductionCalc');
		const maxPercent = readAbilityVar(self, 'passive', 'DamageReductionMax');
		if (amount !== undefined && maxPercent !== undefined) {
			vars.taken.preResistFlatReduction.all.push({
				amount,
				maxPercent,
			});
		}
	},
} satisfies IChampionSpecific<'Fizz'>;
