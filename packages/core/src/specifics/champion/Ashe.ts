import type IAshe from '@lolcalc/data/files/champion/Ashe.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function calculatePassiveSlow(champion: IChampion, progress: number, level: number) {
	const minSlow = readAbilityVar(champion, 'passive', 'SlowAmount', { level });
	const maxSlow = readAbilityVar(champion, 'passive', 'EmpoweredSlowAmount', { level });

	if (minSlow !== undefined && maxSlow !== undefined) {
		return progress === 1 ? minSlow : progress ? minSlow + ((maxSlow - minSlow) * progress) / 100 : 0;
	}
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			frostShot: clampInt(self.internalData.value.frostShot, 100),
		};
	},
	passive: {
		derivedSlow: ((progress, self): number => {
			return (self?.effectsOntoTargetVars.value.ashePSlow ?? calculatePassiveSlow(self.champion.value!, progress, self.level.value)) * 100;
		}) satisfies IDeriveProgressFn,
		calculateSlow: calculatePassiveSlow,
		variables: defineChampionVariables<'Ashe', typeof IAshe, 'passive'>()({
			meta: {
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				EmpoweredSlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				DamageBonus: {
					type: VariableType.physical,
				},
			},
		}),
	},
} satisfies IChampionSpecific<'Ashe'>;
