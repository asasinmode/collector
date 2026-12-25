import type INeeko from '@lolcalc/data/files/champion/Neeko.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

const wMSOptions = {
	none: 0,
	thirdHit: 1,
	cloneProjected: 2,
};

export default {
	setupData(self) {
		return {
			wMSActive: clampInt(self.internalData.value.wMSActive, wMSOptions.cloneProjected),
		};
	},
	q: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'q'>()({
			meta: {
				ExplosionDamage: VariableType.magic,
				SecondDamage: VariableType.magic,
				MonsterBonus: VariableType.magic,
			},
		}),
	},
	w: {
		msOptions: wMSOptions,
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'w'>()({
			meta: {
				PassiveBonusDamageCalc: VariableType.magic,
				MonsterBonus: VariableType.magic,
			},
			uninteresting: ['PassiveHasteDuration', 'StealthDuration', 'CloneDuration', 'HasteDuration'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'e'>()({
			meta: {
				BaseDamage: VariableType.magic,
				MinRootDuration: VariableType.affectedByTenacity,
				MaxRootDuration: VariableType.affectedByTenacity,
			},
		}),
	},
	r: {
		variables: defineChampionVariables<'Neeko', typeof INeeko, 'r'>()({
			meta: {
				TotalDamage: VariableType.magic,
				StunDuration: VariableType.affectedByTenacity,
			},
			uninteresting: ['DelayUntilExplosion', 'DelayBeforePassiveRemoval'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				const { wMSActive } = self.internalData.value;
				if (!wMSActive) {
					return;
				}

				const varName = wMSActive === wMSOptions.thirdHit ? 'PassiveHaste' : 'Haste';
				const ms = readAbilityVar(self.champion.value!, 'w', varName, { abilityLevel: self.abilityLevels.value.w, allAbilitiesVariants: self.allAbilityVariants.value });
				if (ms !== undefined) {
					pipeline.totalBonusPercentMoveSpeed += ms * 0.01;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Neeko'>;
