import type ICassiopeia from '@lolcalc/data/files/champion/Cassiopeia.json';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	calculateHooks: {
		postInit: {
			handler(self, _stats, { pipeline }) {
				const msMultiplier = readAbilityVar(self, 'passive', 'PercentHasteMod', { level: self.level.value });
				if (msMultiplier !== undefined) {
					pipeline.cassiopeiaPassiveMSMultiplier = msMultiplier;
				}
			},
		},
	},
	passive: {
		variables: defineChampionVariables<'Cassiopeia', typeof ICassiopeia, 'passive'>()({
			meta: {
				PercentHasteMod: {
					displayedName: 'MoveSpeedPercent',
				},
			},
		}),
	},
} satisfies IChampionSpecific<'Cassiopeia'>;
