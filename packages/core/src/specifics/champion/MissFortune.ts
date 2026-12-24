import type IMissFortune from '@lolcalc/data/files/champion/MissFortune.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

export default {
	passive: {
		/* LoveTapRefund is from W */
		variables: defineChampionVariables<'MissFortune', typeof IMissFortune, 'passive', 'LoveTapRefund'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				MinionDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['LoveTapRefund'],
		}),
	},
	r: {
		variables: defineChampionVariables<'MissFortune', typeof IMissFortune, 'r'>()({
			meta: {
				PhysicalDamagePerWave: {
					type: VariableType.physical,
				},
				TotalPhysicalDamage: {
					type: VariableType.physical,
				},
				CritDamagePerWave: {
					type: VariableType.physical,
					modifyMeta: {
						isNativeCrit: true,
					},
				},
			},
			uninteresting: ['BaseChannelDuration'],
		}),
	},
} satisfies IChampionSpecific<'MissFortune'>;
