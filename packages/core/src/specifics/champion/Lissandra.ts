import type ILissandra from '@lolcalc/data/files/champion/Lissandra.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			applyZombieSlow: clampInt(self.internalData.value.applyZombieSlow, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Lissandra', typeof ILissandra, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['MoveSpeedMod', 'ExplosionDelay'],
		}),
		calculateSlow(champion: IChampion) {
			const slow = readAbilityVar(champion, 'passive', 'MoveSpeedMod');
			return slow !== undefined ? slow * -1 : Number.NaN;
		},
	},
} satisfies IChampionSpecific<'Lissandra'>;
