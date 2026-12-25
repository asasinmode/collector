import type IAurelionSol from '@lolcalc/data/files/champion/AurelionSol.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
		};
	},
	passive: {
		variables: defineChampionVariables<'AurelionSol', typeof IAurelionSol, 'passive'>()({
			known: {
				'{c9372c6b}': [],
				f1: [],
				'f2.1': [],
				'f3.1': [],
				'f4.1': [],
				QDamage: [],
			},
			calculate(self, target) {
				const { passiveStacks } = self.internalData.value;
				let QDamage = Number.NaN;
				let WDistanceIncrease = Number.NaN;
				// TODO figure areas out
				let EAreaIncrease = Number.NaN;

				const percent = readAbilityVar(self.champion.value!, 'passive', 'QPassiveScaling', {
					allAbilitiesVariants: self.allAbilityVariants.value,
					dynamicVariables: { values: { '{c9372c6b}': { value: passiveStacks } } },
				});
				if (percent !== undefined) {
					QDamage = percent * (target?.stats.value.total.hp ?? 0);
				}

				const wDistancePerStack = readAbilityVar(self.champion.value!, 'w', 'DistancePerMass', { allAbilitiesVariants: self.allAbilityVariants.value });
				if (wDistancePerStack !== undefined) {
					WDistanceIncrease = (wDistancePerStack * passiveStacks) / ((self.champion.value!.abilities.w.variants[0]!.castRange?.[self.abilityLevels.value.w] ?? 100) * 0.01);
				}

				const outerRadiusAreaPerStack = readAbilityVar(self.champion.value!, 'e', 'OuterRadiusAreaPerStack', { allAbilitiesVariants: self.allAbilityVariants.value });
				const startingRadius = readAbilityVar(self.champion.value!, 'e', 'StartingRadius', { allAbilitiesVariants: self.allAbilityVariants.value });

				if (outerRadiusAreaPerStack !== undefined && startingRadius !== undefined) {
					const newRadius = Math.sqrt(startingRadius ** 2 + (outerRadiusAreaPerStack * passiveStacks) / Math.PI);
					EAreaIncrease = ((newRadius - startingRadius) / startingRadius) * 100;
				}

				return {
					'{c9372c6b}': {
						value: passiveStacks,
					},
					QDamage: {
						value: QDamage,
					},
					f1: {
						value: passiveStacks,
					},
					'f2.1': {
						value: WDistanceIncrease,
					},
					'f3.1': {
						value: EAreaIncrease,
					},
					'f4.1': {
						value: EAreaIncrease,
					},
				};
			},
			meta: {
				QDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				f1: {
					displayedName: 'Stardust',
				},
				'f2.1': {
					displayedName: 'WDistanceIncrease',
					roundReplaced: 1,
				},
				'f3.1': {
					displayedName: 'EAreaIncrease',
					roundReplaced: 1,
					additionalInfo: "This value is wrong. While it is the one the game data and the wiki, as of patch 26.19, point to, the game shows a different one. Can't figure it out at the moment.",
				},
				'f4.1': {
					displayedName: 'RAreaIncrease',
					roundReplaced: 1,
					additionalInfo: "This value is wrong. While it is the one the game data and the wiki, as of patch 26.19, point to, the game shows a different one. Can't figure it out at the moment.",
				},
			},
			uninteresting: [],
		}),
	},
	r: {
		variables: defineChampionVariables<'AurelionSol', typeof IAurelionSol, 'r'>()({
			staticKnown: {
				f1: [],
			},
		}),
	},
} satisfies IChampionSpecific<'AurelionSol'>;
