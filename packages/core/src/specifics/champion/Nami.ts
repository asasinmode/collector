import type INami from '@lolcalc/data/files/champion/Nami.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { EffectObjectName, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { apSnapshotControls, clampInt, defineChampionVariables, readAbilityVar, snapshotStat } from './shared.ts';

function passiveCalculateMS(champion: IChampion, progress: number, totalAP: number): number {
	const bonusMS = readAbilityVar(champion, 'passive', 'TotalMSBonus', { stats: { total: { abilityPower: totalAP } } });
	return bonusMS !== undefined ? (bonusMS * progress) / 100 : Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveMSProgress: clampInt(self.internalData.value.passiveMSProgress, 100),
			passiveSnapshotAP: snapshotStat(self.internalData.value.passiveSnapshotAP),
		};
	},
	w: {
		variables: defineChampionVariables<'Nami', typeof INami, 'w'>()({
			meta: {
				TotalHeal: {
					type: VariableType.heal,
				},
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['MaxTargets'],
		}),
	},
	passive: {
		effectControls: apSnapshotControls<'Nami'>('passiveSnapshotAP', EffectObjectName.namiPSurgingTides),
		derivedMS: ((progress, self) => self?.stats.value.championPassive.moveSpeed ?? passiveCalculateMS(self.champion.value!, progress, self.stats.value.total.abilityPower)) satisfies IDeriveProgressFn,
		calculateMS: passiveCalculateMS,
		variables: defineChampionVariables<'Nami', typeof INami, 'passive'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.championPassive.moveSpeed ?? 0,
					},
				};
			},
			meta: {
				BonusMS: {
					isCustom: true,
				},
			},
			uninteresting: ['BuffDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }) {
				const { passiveMSProgress, passiveSnapshotAP } = self.internalData.value;
				if (passiveSnapshotAP === undefined) {
					return;
				}

				const bonusMS = passiveCalculateMS(self.champion.value!, passiveMSProgress, passiveSnapshotAP);

				if (!Number.isNaN(bonusMS)) {
					championPassiveStats.moveSpeed = bonusMS;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Nami'>;
