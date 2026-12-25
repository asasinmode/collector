import type INunu from '@lolcalc/data/files/champion/Nunu.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function passiveCalculateBuffs(champion: IChampion): {
	bonusMSPercent: number;
	bonusASPercent: number;
} {
	const moveSpeed = readAbilityVar(champion, 'passive', 'MSIncrease');
	const attackSpeed = readAbilityVar(champion, 'passive', 'ASIncrease');
	if (moveSpeed !== undefined && attackSpeed !== undefined) {
		return {
			bonusMSPercent: moveSpeed,
			bonusASPercent: attackSpeed,
		};
	}
	return { bonusMSPercent: Number.NaN, bonusASPercent: Number.NaN };
}

export default {
	setupData(self) {
		return {
			isPassiveActive: clampInt(self.internalData.value.isPassiveActive, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Nunu', typeof INunu, 'passive'>()({
			meta: {
				CleaveDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['ASIncrease', 'MSIncrease'],
		}),
		calculateBuffs: passiveCalculateBuffs,
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { pipeline }) {
				if (self.internalData.value.isPassiveActive) {
					const { bonusMSPercent, bonusASPercent } = passiveCalculateBuffs(self.champion.value!);
					championPassiveStats.bonusAttackSpeedPercent = bonusASPercent;
					pipeline.totalBonusPercentMoveSpeed += bonusMSPercent;
				}
			},
		},
	},
	r: {
		variables: defineChampionVariables<'Nunu', typeof INunu, 'r'>()({
			meta: {
				MaximumDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
} satisfies IChampionSpecific<'Nunu'>;
