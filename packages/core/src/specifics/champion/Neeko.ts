import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type INeeko from '@lolcalc/data/files/champion/Neeko.json';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

const wMSOptions = {
	none: 0,
	thirdHit: 1,
	cloneProjected: 2,
};

export default {
	setupData(self) {
		return {
			wMSActive: clamp(0, Math.round(self.internalData.value.wMSActive ?? 0), wMSOptions.cloneProjected),
		};
	},
	q: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'q'>()({
			meta: {
				ExplosionDamage: {
					type: VariableType.magic,
				},
				SecondDamage: {
					type: VariableType.magic,
				},
				MonsterBonus: {
					type: VariableType.magic,
				},
			},
		}),
	},
	w: {
		msOptions: wMSOptions,
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'w'>()({
			meta: {
				PassiveBonusDamageCalc: {
					type: VariableType.magic,
				},
				MonsterBonus: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['PassiveHasteDuration', 'StealthDuration', 'CloneDuration', 'HasteDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'e'>()({
			meta: {
				BaseDamage: {
					type: VariableType.magic,
				},
				MinRootDuration: {
					type: VariableType.affectedByTenacity,
				},
				MaxRootDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'r'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['DelayUntilExplosion', 'DelayBeforePassiveRemoval'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { calculatedVariables }) {
				const { wMSActive } = self.internalData.value;
				if (!wMSActive) {
					return;
				}

				const varName = wMSActive === wMSOptions.thirdHit ? 'PassiveHaste' : 'Haste';
				const ms = championAbilityVariableValue(varName, {
					abilityKey: 'w',
					abilityVariant: self.champion.value!.abilities.w.variants[0]!,
					abilityLevel: self.abilityLevels.value.w,
				});
				if (typeof ms.value === 'number') {
					calculatedVariables.totalBonusPercentMoveSpeed += ms.value * 0.01;
				} else {
					console.warn('[CHAMPION_SPECIFICS neeko] failed to calculate W ms', ms);
				}
			},
		},
	},
} satisfies IChampionSpecific<'Neeko'>;
