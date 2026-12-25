import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IVeigar from '@lolcalc/data/files/champion/Veigar.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

function calculateWCdr(self: DamageSource): number {
	const stacksForCdr = readAbilityVar(self, 'passive', 'PStacksPerDarkMatterCDR');
	const cdrForStacks = readAbilityVar(self, 'passive', 'DarkMatterCDRIncrement');
	if (stacksForCdr !== undefined && cdrForStacks !== undefined) {
		/* formula according to the wiki */
		return 1 - (1 - cdrForStacks) ** Math.floor(self.internalData.value.passiveStacks / stacksForCdr);
	}
	return Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }, { pipeline }) {
				championPassiveStats.abilityPower = self.internalData.value.passiveStacks;
				pipeline.apMultipliersBase += self.internalData.value.passiveStacks;
			},
		},
	},
	passive: {
		variables: defineChampionVariables<'Veigar', typeof IVeigar, 'passive'>()({
			known: {
				f1: [],
			},
			calculate(self) {
				return {
					f1: {
						value: self.internalData.value.passiveStacks,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'Stacks',
				},
			},
			uninteresting: ['dAbilityStacks', 'dTakedownStacks', 'APPerStack'],
		}),
	},
	w: {
		calculateCd(_baseCd, cdr, abilityVariant, abilityLevel, self) {
			let rv = Number.NaN;

			const actualBaseCd = championAbilityVariableValue('BaseCooldown', { abilityKey: 'w', abilityVariant, abilityLevel: abilityLevel ?? self?.abilityLevels.value.w });
			const stacksCdr = self ? calculateWCdr(self) : 0;
			if (typeof actualBaseCd.value === 'number') {
				rv = actualBaseCd.value * cdr * (1 - stacksCdr);
			} else {
				console.warn('[CHAMPION_SPECIFICS veigar] failed to calculate W base cd', actualBaseCd);
			}

			return rv;
		},
		/* PStacksPerDarkMatterCDR and DarkMatterCDRIncrement are from passive */
		variables: defineChampionVariables<'Veigar', typeof IVeigar, 'w', 'PStacksPerDarkMatterCDR' | 'DarkMatterCDRIncrement'>()({
			known: {
				'f2.0': [],
			},
			calculate(self) {
				return {
					'f2.0': {
						value: calculateWCdr(self),
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				'f2.0': {
					displayedName: 'CurrentCDR',
				},
			},
			uninteresting: ['PStacksPerDarkMatterCDR', 'DarkMatterCDRIncrement'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Veigar', typeof IVeigar, 'r'>()({
			meta: {
				MinDamage: {
					type: VariableType.magic,
				},
				MaxDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
} satisfies IChampionSpecific<'Veigar'>;
