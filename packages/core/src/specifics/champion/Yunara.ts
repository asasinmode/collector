import type IYunara from '@lolcalc/data/files/champion/Yunara.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Yunara', typeof IYunara, 'passive'>()({
			known: {
				AdditionalDamage: [],
			},
			calculate(self) {
				const percent = readAbilityVar(self, 'passive', 'Calc_Damage_Amp');
				return {
					AdditionalDamage: percent !== undefined ? self.stats.value.total.attackDamage * percent : Number.NaN,
				};
			},
			meta: {
				AdditionalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
		}),
	},
	w: {
		/* Calc_RW_Damage, Calc_RW_Slow_Amount, and RW_Slow_Duration are from R */
		variables: defineChampionVariables<'Yunara', typeof IYunara, 'w', 'Calc_RW_Damage' | 'Calc_RW_Slow_Amount' | 'RW_Slow_Duration'>()({
			known: {
				'f3.0': [],
			},
			calculate(self) {
				return {
					'f3.0': Math.max(0, self.stats.value.bonus.bonusAttackSpeedPercent - self.stats.value.effect.bonusAttackSpeedPercent),
				};
			},
			meta: {
				'f3.0': {
					displayedName: 'CurrentBonusAS',
					multiplier: 100,
				},
				Calc_Damage_Initial: VariableType.magic,
				Calc_Slow: VariableType.affectedBySlowResist,
				Slow_Duration: VariableType.affectedByTenacity,
				Calc_Damage_Per_Second: VariableType.magic,
				Calc_RW_Damage: VariableType.magic,
				Calc_RW_Slow_Amount: VariableType.affectedBySlowResist,
				RW_Slow_Duration: VariableType.affectedByTenacity,
			},
			uninteresting: ['Cast_Time_Attack_Speed_Cap_Empowered'],
		}),
	},
} satisfies IChampionSpecific<'Yunara'>;
