import type ILucian from '@lolcalc/data/files/champion/Lucian.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isWMSActive: clampInt(self.internalData.value.isWMSActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Lucian', typeof ILucian, 'passive'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
				MinionDamage: {
					type: VariableType.physical,
				},
				PassiveTotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveDuration', 'NumAuto', 'MaxAutos'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Lucian', typeof ILucian, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Lucian', typeof ILucian, 'w'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['MoveSpeedAmount'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Lucian', typeof ILucian, 'e'>()({
			uninteresting: ['CDRefundBase', 'CDRefundChampion'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Lucian', typeof ILucian, 'r'>()({
			meta: {
				TotalNumShots: {
					/* 26.21 doesn't show what it scales with */
					extendedEquals: undefined,
					scalesWithStatIcon: undefined,
				},
				TotalDamage: {
					type: VariableType.physical,
					/* 26.21 doesn't show what it scales with */
					extendedEquals: undefined,
					scalesWithStatIcon: undefined,
				},
				DamagePerBullet: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['Duration', 'CritValueMod', 'PercentDamageAmpToMinions'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isWMSActive) {
					const ms = readAbilityVar(self.champion.value!, 'w', 'MoveSpeedAmount', { abilityLevel: self.abilityLevels.value.w, allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						championPassiveStats.moveSpeed = ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Lucian'>;
