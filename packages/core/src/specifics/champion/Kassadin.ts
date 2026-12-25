import type IKassadin from '@lolcalc/data/files/champion/Kassadin.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Kassadin', typeof IKassadin, 'passive'>()({
			uninteresting: ['DamageReductionPercent'],
		}),
	},
	damageIOVars(self, vars) {
		if (!self.champion.value?.abilities.passive.variants[0]) {
			return;
		}
		const reduction = readAbilityVar(self, 'passive', 'DamageReductionPercent');
		if (reduction !== undefined) {
			vars.taken.reductionMult.magic *= 1 - reduction;
		}
	},
} satisfies IChampionSpecific<'Kassadin'>;
