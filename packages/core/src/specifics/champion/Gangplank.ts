import type IGangplank from '@lolcalc/data/files/champion/Gangplank.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Gangplank', typeof IGangplank, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.true,
				},
			},
			uninteresting: ['DoTDuration', 'MoveSpeedDuration', 'TurretDamageMult'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Gangplank', typeof IGangplank, 'q'>()({
			staticKnown: {
				/* it's present in the ability variables but needs to be here to be used in extracting a stringtable variable */
				GameModeInteger: [1],
				f1: [],
				f3: [],
			},
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self, 'passive', 'MoveSpeed', { level: self.level.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Gangplank'>;
