import type ISylas from '@lolcalc/data/files/champion/Sylas.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			hasPassiveStack: clampInt(self.internalData.value.hasPassiveStack, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Sylas', typeof ISylas, 'passive'>()({
			known: {
				MonsterDamage: [],
				MonsterAOEDamage: [],
			},
			calculate(self) {
				const passiveDamage = readAbilityVar(self, 'passive', 'PassiveDamage');
				const aoeDamage = readAbilityVar(self, 'passive', 'PassiveAoEDamage');
				const monsterMult = readAbilityVar(self, 'passive', 'MonsterDamageMulti');
				const ok = passiveDamage !== undefined && aoeDamage !== undefined && monsterMult !== undefined;

				return {
					MonsterDamage: {
						value: ok ? passiveDamage * monsterMult : Number.NaN,
					},
					MonsterAOEDamage: {
						value: ok ? aoeDamage * monsterMult : Number.NaN,
					},
				};
			},
			meta: {
				PassiveDamage: {
					type: VariableType.magic,
				},
				PassiveAoEDamage: {
					type: VariableType.magic,
				},
				MonsterDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				MonsterAOEDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveCharges', 'MonsterDamageMulti', 'PassiveAttackSpeed'],
		}),
	},
	e: {
		dataOverrides: {
			isImmobilizing: true,
		},
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				if (self.internalData.value.hasPassiveStack) {
					const as = readAbilityVar(self.champion.value!, 'passive', 'PassiveAttackSpeed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (as !== undefined) {
						championPassiveStats.bonusAttackSpeedPercent = as;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Sylas'>;
