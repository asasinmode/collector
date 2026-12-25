import type IYasuo from '@lolcalc/data/files/champion/Yasuo.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, windBrotherCalculateHooks, windBrotherCritDamageCalculatesFrom, windBrotherQVariables } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Yasuo', typeof IYasuo, 'passive'>()({
			known: {
				f2: [],
				f3: [],
			},
			calculate(self) {
				return {
					f2: self.stats.value.championPassive.critChance ?? 0,
					f3: self.stats.value.championPassive.attackDamage,
				};
			},
			meta: {
				ShieldValue: VariableType.shield,
				f2: {
					displayedName: 'BonusCritChance',
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				f3: {
					displayedName: 'BonusAD',
				},
				CurrentCritDamage: {
					calculatesFrom: windBrotherCritDamageCalculatesFrom('Yasuo'),
				},
			},
			uninteresting: ['YasuoCritToAD', 'CritChanceMultiplier'],
		}),
	},
	q: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: windBrotherQVariables<'Yasuo', typeof IYasuo>('TotalDamage', ['GatheringStormDuration', 'KnockUpDurationTOOLTIPONLY']),
	},
	e: {
		dataOverrides: {
			isImmobilizing: false,
		},
		variables: defineChampionVariables<'Yasuo', typeof IYasuo, 'e'>()({
			meta: {
				TotalDamage: VariableType.magic,
				BonusDamagePerStack: VariableType.magic,
			},
			uninteresting: ['StackDuration', 'MaxStacks', 'PerTargetCooldown'],
		}),
	},
	calculateHooks: windBrotherCalculateHooks('Yasuo'),
} satisfies IChampionSpecific<'Yasuo'>;
