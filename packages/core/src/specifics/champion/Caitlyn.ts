import type ICaitlyn from '@lolcalc/data/files/champion/Caitlyn.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Caitlyn', typeof ICaitlyn, 'passive'>()({
			meta: {
				HeadShotBonusDamage: VariableType.physical,
				HeadShotMinionBonusDamage: VariableType.physical,
			},
			uninteresting: ['AttacksPerHeadshot', 'BrushAttackTotal'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Caitlyn', typeof ICaitlyn, 'q'>()({
			meta: {
				InitialDamage: VariableType.physical,
				SecondaryDamage: VariableType.physical,
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Caitlyn', typeof ICaitlyn, 'w'>()({
			meta: {
				RootDuration: VariableType.affectedByTenacity,
				HeadShotBonusDamage: VariableType.physical,
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'Caitlyn', typeof ICaitlyn, 'e'>()({
			meta: {
				SlowDuration: VariableType.affectedByTenacity,
				SlowAmount: VariableType.affectedBySlowResist,
				NetDamage: VariableType.magic,
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Caitlyn', typeof ICaitlyn, 'r'>()({
			meta: {
				RTotalDamage: VariableType.physical,
			},
		}),
	},
} satisfies IChampionSpecific<'Caitlyn'>;
