import type IKalista from '@lolcalc/data/files/champion/Kalista.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	variables: defineChampionVariables<'Kalista', typeof IKalista>()({
		staticKnown: {
			GameModeInteger: [1],
		},
	}),
} satisfies IChampionSpecific<'Kalista'>;
