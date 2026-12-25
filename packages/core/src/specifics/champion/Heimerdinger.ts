import type IHeimerdinger from '@lolcalc/data/files/champion/Heimerdinger.json';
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
		variables: defineChampionVariables<'Heimerdinger', typeof IHeimerdinger, 'passive'>()({
			uninteresting: ['MovementSpeed'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Heimerdinger', typeof IHeimerdinger, 'q'>()({
			meta: {
				Damage: VariableType.magic,
				DamageBeam: VariableType.magic,
			},
			uninteresting: ['MaxTurrets', 'MaxKits'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Heimerdinger', typeof IHeimerdinger, 'w'>()({
			meta: {
				Damage: VariableType.magic,
				TotalDamage: VariableType.magic,
				ExtraHitDamage: VariableType.magic,
				ExtraHitDamageMinions: VariableType.magic,
			},
			uninteresting: ['Rockets'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Heimerdinger', typeof IHeimerdinger, 'e'>()({
			meta: {
				Damage: VariableType.magic,
				SlowPercent: VariableType.affectedBySlowResist,
				SlowDuration: VariableType.affectedByTenacity,
				StunDuration: VariableType.affectedByTenacity,
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Heimerdinger', typeof IHeimerdinger, 'r'>()({
			meta: {
				QUltDamage: VariableType.magic,
				QUltDamageBeam: VariableType.magic,
				WUltDamage: VariableType.magic,
				WUltTotalDamage: VariableType.magic,
				EUltDamage: VariableType.magic,
			},
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self.champion.value!, 'passive', 'MovementSpeed', { allAbilitiesVariants: self.allAbilityVariants.value });
					if (ms !== undefined) {
						pipeline.totalBonusPercentMoveSpeed += ms;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Heimerdinger'>;
