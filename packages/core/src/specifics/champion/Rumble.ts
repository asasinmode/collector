import type IRumble from '@lolcalc/data/files/champion/Rumble.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isOverheated: clampInt(self.internalData.value.isOverheated, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Rumble', typeof IRumble, 'passive'>()({
			known: {
				OverheatedAADamage: [],
			},
			calculate(self, target) {
				const flatDamage = readAbilityVar(self, 'passive', 'TotalBaseDamage');
				const percentDamage = readAbilityVar(self, 'passive', 'OverheatPercBonusDamage');
				return {
					OverheatedAADamage: {
						value: flatDamage !== undefined && percentDamage !== undefined ? flatDamage + percentDamage * (target?.stats.value.total.hp ?? 0) : Number.NaN,
					},
				};
			},
			meta: {
				TotalBaseDamage: {
					type: VariableType.magic,
				},
				OverheatedAADamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
			uninteresting: ['DangerZoneHeat', 'OverheatingHeat', 'OverheatDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.isOverheated) {
					const as = readAbilityVar(self, 'passive', 'OverheatAS', { level: self.level.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Rumble'>;
