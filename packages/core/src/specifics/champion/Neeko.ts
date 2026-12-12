import type INeeko from '@lolcalc/data/files/champion/Neeko.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	q: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'q'>()({
			meta: {
				ExplosionDamage: {
					type: VariableType.magic,
				},
				SecondDamage: {
					type: VariableType.magic,
				},
				MonsterBonus: {
					type: VariableType.magic,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'w'>()({
			meta: {
				PassiveBonusDamageCalc: {
					type: VariableType.magic,
				},
				MonsterBonus: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveHaste', 'PassiveHasteDuration', 'StealthDuration', 'CloneDuration', 'Haste', 'HasteDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'e'>()({
			meta: {
				BaseDamage: {
					type: VariableType.magic,
				},
				MinRootDuration: {
					type: VariableType.affectedByTenacity,
				},
				MaxRootDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'r'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['DelayUntilExplosion', 'DelayBeforePassiveRemoval'],
		}),
	},
} satisfies IChampionSpecific<'Neeko'>;
