import type ILeblanc from '@lolcalc/data/files/champion/Leblanc.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	q: {
		variables: defineChampionVariables<'Leblanc', typeof ILeblanc, 'q'>()({
			meta: {
				Damage: VariableType.magic,
				MarkDamage: VariableType.magic,
				BonusMinionDamage: VariableType.magic,
			},
			uninteresting: ['MarkDuration', 'ManaRefund', 'CooldownRefund'],
		}),
	},
	r: {
		omittedVariantObjectNames: ['LeblancRQ', 'LeblancRW', 'LeblancRE'],
	},
} satisfies IChampionSpecific<'Leblanc'>;
