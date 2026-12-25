import type IVex from '@lolcalc/data/files/champion/Vex.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Vex', typeof IVex, 'passive'>()({
			known: {
				NonChampionDamage: [],
			},
			calculate(self) {
				const baseDamage = readAbilityVar(self, 'passive', 'GloomProcCalc');
				const percentDamage = readAbilityVar(self, 'passive', 'GloomMinionMod');
				return {
					NonChampionDamage: baseDamage !== undefined && percentDamage !== undefined ? baseDamage * percentDamage : Number.NaN,
				};
			},
			meta: {
				FearDuration: VariableType.affectedByTenacity,
				GloomProcCalc: VariableType.magic,
				NonChampionDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['GloomDuration', 'GloomCDChamp', 'GloomCDNonChamp'],
		}),
	},
} satisfies IChampionSpecific<'Vex'>;
