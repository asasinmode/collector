import type IKhazix from '@lolcalc/data/files/champion/Khazix.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables } from './shared.ts';

const rEvolvesMask = 2 ** 4 - 1;

function evolvedVariables(bit: number) {
	return defineChampionVariables<'Khazix', typeof IKhazix, 'q' | 'w' | 'e' | 'r'>()({
		known: {
			IsEvolved: [0, 1],
		},
		calculate(self) {
			return {
				IsEvolved: self.internalData.value.rEvolvesMask & bit ? 1 : 0,
			};
		},
	});
}

export default {
	setupData(self) {
		return {
			rEvolvesMask: clampInt(self.internalData.value.rEvolvesMask, rEvolvesMask),
		};
	},
	passive: {
		variables: defineChampionVariables<'Khazix', typeof IKhazix, 'passive'>()({
			meta: {
				SlowAmount: VariableType.affectedBySlowResist,
				SlowDuration: VariableType.affectedByTenacity,
				TotalDamage: VariableType.magic,
			},
		}),
	},
	q: {
		variables: evolvedVariables(1),
	},
	w: {
		variables: evolvedVariables(2),
	},
	e: {
		variables: evolvedVariables(4),
	},
	r: {
		variables: evolvedVariables(8),
	},
} satisfies IChampionSpecific<'Khazix'>;
