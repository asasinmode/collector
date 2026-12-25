import type IAmumu from '@lolcalc/data/files/champion/Amumu.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			applyPassive: clampInt(self.internalData.value.applyPassive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Amumu', typeof IAmumu, 'passive'>()({
			uninteresting: ['DebuffDuration', 'DamageAmp'],
		}),
		/* passive damage on basic attacks (abilities are ignored, as per the component's tooltip) implemented directly in `@core/src/calculate/damage.ts` `sourceDamageBasicAttackVars` */
	},
	q: {
		variables: defineChampionVariables<'Amumu', typeof IAmumu, 'q'>()({
			meta: {
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
				TotalDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Amumu', typeof IAmumu, 'w'>()({
			known: {
				TotalDamage: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'w', 'BaseDamage');
				const maxHealthPercent = readAbilityVar(self, 'w', 'TotalHealthDamage');
				return {
					TotalDamage: {
						value: baseDamage !== undefined && maxHealthPercent !== undefined ? baseDamage + (target?.stats.value.total.hp ?? 0) * maxHealthPercent * 0.01 : Number.NaN,
					},
				};
			},
			meta: {
				BaseDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'Amumu', typeof IAmumu, 'e'>()({
			meta: {
				TantrumDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['CDROnHit', 'FlatDamageReductionMax'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Amumu', typeof IAmumu, 'r'>()({
			meta: {
				RCalculatedDamage: {
					type: VariableType.magic,
				},
				RDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	damageIOVars(self, vars) {
		if (self.abilityLevels.value.e <= 0 || !self.champion.value?.abilities.e.variants[0]) {
			return;
		}
		const amount = readAbilityVar(self, 'e', 'DamageReduction');
		const maxPercent = readAbilityVar(self, 'e', 'FlatDamageReductionMax');
		if (amount !== undefined && maxPercent !== undefined) {
			vars.taken.preResistFlatReduction.physical.push({
				amount,
				maxPercent,
			});
		}
	},
} satisfies IChampionSpecific<'Amumu'>;
