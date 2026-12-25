import type IAnivia from '@lolcalc/data/files/champion/Anivia.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { applyPostTotalResists, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			isEgg: clampInt(self.internalData.value.isEgg, 1),
		};
	},
	q: {
		/* SlowAmount is from R */
		variables: defineChampionVariables<'Anivia', typeof IAnivia, 'q', 'SlowAmount'>()({
			meta: {
				TotalPassthroughDamage: {
					type: VariableType.magic,
				},
				TotalExplosionDamage: {
					type: VariableType.magic,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
			},
		}),
	},
	w: {
		dataOverrides: {
			isImmobilizing: true,
		},
		variables: defineChampionVariables<'Anivia', typeof IAnivia, 'w'>()({
			uninteresting: ['WallDuration'],
		}),
	},
	calculateHooks: {
		preShred: {
			handler(self, { championPassiveStats, bonusStats, totalStats, totalPreMultipliersStats, totalMultipliersStats, dragonStatMultipliers, dragonStats, itemTotalStats, itemPassivesStats }, { variables, pipeline }) {
				if (self.internalData.value.isEgg) {
					const resists = readAbilityVar(self, 'passive', 'BonusResists', { level: self.level.value });
					if (resists !== undefined) {
						applyPostTotalResists(
							resists,
							resists,
							{ championPassiveStats, totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, bonusStats, totalStats },
							{ variables, pipeline },
						);
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Anivia'>;
