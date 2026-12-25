import type ISamira from '@lolcalc/data/files/champion/Samira.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveStyleOptions = {
	none: 0,
	e: 1,
	d: 2,
	c: 3,
	b: 4,
	a: 5,
	s: 6,
};

export default {
	setupData(self) {
		return {
			passiveStacks: clampInt(self.internalData.value.passiveStacks, passiveStyleOptions.s),
		};
	},
	passive: {
		styleOptions: passiveStyleOptions,
		variables: defineChampionVariables<'Samira', typeof ISamira, 'passive'>()({
			known: {
				TotalMS: [],
				EmpoweredMeleeDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'passive', 'BonusMeleeDamage');
				const maxDamage = readAbilityVar(self, 'passive', 'EmpoweredMeleeDamageTooltip');
				const EmpoweredMeleeDamage =
					baseDamage !== undefined && maxDamage !== undefined
						? baseDamage + (maxDamage - baseDamage) * (target ? Math.max(0, (target.stats.value.total.hp - Math.min(target.stats.value.total.hp, target.currentHealth.value)) / target.stats.value.total.hp) : 0)
						: Number.NaN;

				return {
					TotalMS: {
						value: self.stats.value.variables.samiraPassiveBonusMS ?? 0,
					},
					EmpoweredMeleeDamage: {
						value: EmpoweredMeleeDamage,
					},
				};
			},
			meta: {
				BonusMeleeDamage: {
					type: VariableType.magic,
				},
				EmpoweredMeleeDamageTooltip: {
					type: VariableType.magic,
				},
				TotalMS: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				EmpoweredMeleeDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['DurationTOOLTIP'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { variables, pipeline }) {
				if (self.internalData.value.passiveStacks) {
					const ms = readAbilityVar(self, 'passive', 'MSBonusNew', { level: self.level.value });
					if (ms !== undefined) {
						variables.samiraPassiveBonusMS = ms * self.internalData.value.passiveStacks;
						pipeline.totalBonusPercentMoveSpeed += variables.samiraPassiveBonusMS;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Samira'>;
