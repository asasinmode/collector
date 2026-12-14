import type { IGameVariableValueParameters } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IKassadin from '@lolcalc/data/files/champion/Kassadin.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Kassadin', typeof IKassadin, 'passive'>()({
			uninteresting: ['DamageReductionPercent'],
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
		const reduction = championAbilityVariableValue('DamageReductionPercent', passiveParams);
		if (typeof reduction.value === 'number') {
			vars.taken.reductionMult.magic *= 1 - reduction.value;
		} else {
			console.warn('[CHAMPION_SPECIFICS kassadin] failed to calculate passive magic damage reduction', reduction);
		}
	},
} satisfies IChampionSpecific<'Kassadin'>;
