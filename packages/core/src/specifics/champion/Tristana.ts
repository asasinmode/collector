import type ITristana from '@lolcalc/data/files/champion/Tristana.json';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isQActive: clampInt(self.internalData.value.isQActive, 1),
		};
	},
	q: {
		variables: defineChampionVariables<'Tristana', typeof ITristana, 'q'>()({
			uninteresting: ['BuffDuration'],
		}),
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				const attackRange = readAbilityVar(self, 'passive', 'BonusPassiveRange', { level: self.level.value });
				if (attackRange !== undefined) {
					championPassiveStats.attackRange = attackRange;
				}
			},
		},
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isQActive) {
					const as = readAbilityVar(self.champion.value!, 'q', 'AttackSpeedMod', { allAbilitiesVariants: self.allAbilityVariants.value, abilityLevel: self.abilityLevels.value.q });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Tristana'>;
