import type IMordekaiser from '@lolcalc/data/files/champion/Mordekaiser.json';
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
		variables: defineChampionVariables<'Mordekaiser', typeof IMordekaiser, 'passive'>()({
			known: {
				AuraTotalDamage: [],
			},
			calculate(self, target) {
				const auraPercent = readAbilityVar(self, 'passive', 'PercentHealthForAura');
				const baseDamage = readAbilityVar(self, 'passive', 'AuraDamagePerStack');
				return {
					AuraTotalDamage: {
						value: auraPercent !== undefined && baseDamage !== undefined ? baseDamage + auraPercent * 0.01 * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				BonusAPAuto: {
					type: VariableType.magic,
				},
				AuraDamagePerStack: {
					type: VariableType.magic,
				},
				AuraTotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['CombatTrackingDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self, 'passive', 'PassiveMovementSpeed', { level: self.level.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Mordekaiser'>;
