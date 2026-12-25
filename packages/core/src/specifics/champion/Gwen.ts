import type IGwen from '@lolcalc/data/files/champion/Gwen.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	passive: {
		variables: defineChampionVariables<'Gwen', typeof IGwen, 'passive'>()({
			known: {
				'1000CutsDamage': [],
				Heal: [],
			},
			calculate(self, target) {
				const cutsPercent = readAbilityVar(self, 'passive', 'PercentHealth1000Cuts');
				const CutsDamage = cutsPercent !== undefined ? cutsPercent * (target?.stats.value.total.hp ?? 0) : Number.NaN;

				const healPercent = readAbilityVar(self, 'passive', 'HealingPercent');
				const maxHeal = readAbilityVar(self, 'passive', 'healcap');
				const Heal = healPercent !== undefined && maxHeal !== undefined ? Math.min(maxHeal, healPercent * CutsDamage) : Number.NaN;

				return {
					'1000CutsDamage': {
						value: CutsDamage,
					},
					Heal: {
						value: Heal,
					},
				};
			},
			meta: {
				'1000CutsDamage': {
					isCustom: true,
					type: VariableType.magic,
				},
				Heal: {
					isCustom: true,
					type: VariableType.heal,
				},
				MonsterDamageCap: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['ExecuteThreshold', 'HealingPercent'],
		}),
	},
	basicAttackVars(self, { onHit }, damageTarget) {
		if (!damageTarget || !self.champion.value?.abilities.passive.variants[0]) {
			return;
		}
		const cutsPercent = readAbilityVar(self, 'passive', 'PercentHealth1000Cuts');
		if (cutsPercent !== undefined) {
			const targetMaxHP = damageTarget.stats.value.total.hp;
			if (targetMaxHP > 0) {
				onHit.push({ type: VariableType.magic, value: cutsPercent * targetMaxHP, modifyMeta: { source: 'abilityOnHit' } });
			}
		}
	},
} satisfies IChampionSpecific<'Gwen'>;
