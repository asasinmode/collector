import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IFizz from '@lolcalc/data/files/champion/Fizz.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Fizz', typeof IFizz, 'passive'>()({
			uninteresting: ['DamageReductionMax'],
		}),
	},
	damageIOVars(self, vars) {
		const variant = self.champion.value?.abilities.passive.variants[0];
		if (!variant) {
			return;
		}
		const passiveParams: IGameVariableValueParameters['championAbility'] = {
			abilityKey: 'passive',
			abilityVariant: variant,
			damageSource: self,
		};
		const amount = championAbilityVariableValue('DamageReductionCalc', passiveParams);
		const maxPercent = championAbilityVariableValue('DamageReductionMax', passiveParams);
		if (typeof amount.value === 'number' && typeof maxPercent.value === 'number') {
			vars.taken.preResistFlatReduction.all.push({
				amount: amount.value,
				maxPercent: maxPercent.value,
			});
		} else {
			console.warn('[CHAMPION_SPECIFICS fizz] failed to calculate passive flat reduction', amount, maxPercent);
		}
	},
} satisfies IChampionSpecific<'Fizz'>;
