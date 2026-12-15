import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ILulu from '@lolcalc/data/files/champion/Lulu.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Lulu', typeof ILulu, 'passive'>()({
			meta: {
				CombinedDamage: {
					type: VariableType.magic,
					modifyMeta(params) {
						const bolts = championAbilityVariableValue('NumberOfBolts', params);
						if (typeof bolts.value === 'number') {
							return { ticks: bolts.value };
						}
						console.warn('[CHAMPION_SPECIFICS lulu] failed to resolve passive ticks', bolts);
						return {};
					},
				},
			},
		}),
	},
} satisfies IChampionSpecific<'Lulu'>;
