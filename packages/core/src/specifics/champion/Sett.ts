import type ISett from '@lolcalc/data/files/champion/Sett.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Sett', typeof ISett, 'passive'>()({
			known: {
				HPRegen: [],
			},
			calculate(self) {
				return {
					HPRegen: {
						value: self.stats.value.championPassive.hpRegen ?? 0,
					},
				};
			},
			meta: {
				HPRegen: {
					isCustom: true,
					type: VariableType.hpRegen,
				},
				RightPunchBonus: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['MissingHealthUnit'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Sett', typeof ISett, 'w'>()({
			known: {
				f1: [],
				TotalCenterDamage: [],
				TotalSideDamage: [],
				TotalShield: [],
			},
			calculate(self) {
				const currentGrit = Math.min(self.stats.value.variables.settMaxGrit ?? 0, self.currentAbilityResource.value);

				const baseDamage = readAbilityVar(self, 'w', 'DamageCalc');
				const gritConversion = readAbilityVar(self, 'w', 'DamageConversion');
				const TotalDamage = gritConversion !== undefined && baseDamage !== undefined ? baseDamage + gritConversion * currentGrit : Number.NaN;

				const shieldScaling = readAbilityVar(self, 'w', 'ShieldConversion');
				const TotalShield = shieldScaling !== undefined ? currentGrit * shieldScaling : Number.NaN;

				return {
					f1: {
						value: self.stats.value.variables.settMaxGrit ?? 0,
					},
					TotalCenterDamage: {
						value: TotalDamage,
					},
					TotalSideDamage: {
						value: TotalDamage,
					},
					TotalShield: {
						value: TotalShield,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'MaxDamage',
					type: VariableType.true,
				},
				DamageCalc: {
					type: VariableType.true,
				},
				TotalCenterDamage: {
					isCustom: true,
					type: VariableType.true,
				},
				TotalSideDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
				TotalShield: {
					isCustom: true,
					type: VariableType.shield,
				},
			},
			uninteresting: ['DamageStored', 'AdrenalineStorageWindow', 'ShieldConversion', 'ShieldMaxDuration'],
		}),
	},
	calculateHooks: {
		postTotal: {
			handler(self, { totalStats, totalPreMultipliersStats, bonusStats, championPassiveStats }, { variables }) {
				/* technically there's a MaxGrit W var but it's just half of hp so might as well do it by hand */
				variables.settMaxGrit = totalStats.hp / 2;

				const bonusHPRegen = readAbilityVar(self, 'passive', 'TooltipRegenPerMissingHealthCalc', { level: self.level.value });
				const hpUnit = readAbilityVar(self, 'passive', 'MissingHealthUnit', { level: self.level.value });
				if (bonusHPRegen !== undefined && hpUnit !== undefined) {
					const missingHPPercent = Math.min(1, (totalStats.hp - Math.min(totalStats.hp, self.currentHealth.value)) / totalStats.hp);
					const regenPer5 = (missingHPPercent / hpUnit) * bonusHPRegen;
					championPassiveStats.hpRegen = regenPer5;
					totalPreMultipliersStats.hpRegen += championPassiveStats.hpRegen;
					totalStats.hpRegen += championPassiveStats.hpRegen;
					bonusStats.hpRegen += championPassiveStats.hpRegen;
				}
			},
			priority: HOOK_PRIORITIES.postTotal.Sett,
		},
	},
} satisfies IChampionSpecific<'Sett'>;
