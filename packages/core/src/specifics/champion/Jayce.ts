import type IJayce from '@lolcalc/data/files/champion/Jayce.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn } from '../index.ts';
import { HOOK_PRIORITIES } from '../index.ts';
import { applyPostTotalResists, clampInt, defineChampionVariables, readAbilityVar } from './shared.ts';

function eCalculateMS(progress: number, champion: IChampion, abilityLevel: number): number {
	const bonusMS = readAbilityVar(champion, 'e', 'MovementSpeed', { variantIndex: 1, abilityLevel });
	return bonusMS !== undefined ? bonusMS * progress : Number.NaN;
}

export default {
	setupData(self) {
		self.abilityLevels.value.r = 1;
		return {
			isPassiveMSActive: clampInt(self.internalData.value.isPassiveMSActive, 1),
			eMSProgress: clampInt(self.internalData.value.eMSProgress, 100),
			applyRShred: clampInt(self.internalData.value.applyRShred, 1),
		};
	},
	passive: {
		variables: defineChampionVariables<'Jayce', typeof IJayce, 'passive'>()({
			uninteresting: ['FlatMovementSpeed', 'MovementSpeedDuration'],
		}),
	},
	q: {
		/* variant-disambiguated Q keys referenced by championAbilityVariableValue fallbackDynamicVName */
		variables: defineChampionVariables<'Jayce', typeof IJayce, 'q', 'JayceToTheSkies:Damage' | 'JayceShockBlast:Damage' | 'JayceShockBlast:EmpoweredDamage'>()({
			meta: {
				'JayceToTheSkies:Damage': {
					type: VariableType.physical,
					displayedName: 'LeapDamage',
				},
				Slow: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				'JayceShockBlast:Damage': {
					type: VariableType.physical,
					displayedName: 'ShockDamage',
				},
				'JayceShockBlast:EmpoweredDamage': {
					type: VariableType.physical,
					displayedName: 'ShockEmpoweredDamage',
				},
			},
			uninteresting: ['MonsterBonusDamage'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Jayce', typeof IJayce, 'w'>()({
			meta: {
				Damage: {
					type: VariableType.magic,
				},
				ActualDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['Duration', 'NumAttacks'],
		}),
	},
	e: {
		derivedMS: ((progress, self) => self?.stats.value.variables.jayceEBonusMS ?? eCalculateMS(progress, self.champion.value!, self.abilityLevels.value.e)) satisfies IDeriveProgressFn,
		variables: defineChampionVariables<'Jayce', typeof IJayce, 'e'>()({
			known: {
				TotalDamage: [],
				BonusMS: [],
			},
			calculate(self, target) {
				const baseDamage = readAbilityVar(self, 'e', 'FlatDamage');
				const damagePercent = readAbilityVar(self, 'e', 'PercHPDamage');
				const TotalDamage = baseDamage !== undefined && damagePercent !== undefined ? baseDamage + damagePercent * (target?.stats.value.total.hp ?? 0) : Number.NaN;

				return {
					TotalDamage: { value: TotalDamage },
					BonusMS: {
						value: self.stats.value.variables.jayceEBonusMS ?? 0,
					},
				};
			},
			meta: {
				FlatDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['Duration', 'HasteDuration'],
		}),
	},
	r: {
		calculateResistsShred(champion: IChampion, level: number): number {
			return readAbilityVar(champion, 'r', 'RangedFormShred', { level }) ?? Number.NaN;
		},
		variables: defineChampionVariables<'Jayce', typeof IJayce, 'r'>()({
			known: {
				BonusResists: [],
				ShreddedMR: [],
				ShreddedArmor: [],
			},
			calculate(self, target) {
				return {
					BonusResists: {
						value: self.stats.value.championPassive.armor ?? 0,
					},
					ShreddedMR: {
						value: (self.internalData.value.applyRShred && target?.stats.value.effectVars.jayceRShreddedMR) ?? 0,
					},
					ShreddedArmor: {
						value: (self.internalData.value.applyRShred && target?.stats.value.effectVars.jayceRShreddedArmor) ?? 0,
					},
				};
			},
			meta: {
				Damage: {
					type: VariableType.magic,
				},
				BonusResists: {
					isCustom: true,
					additionalInfo: "This is the actual resists value that Jayce's R grants. The displayed <var>Resists</var> ignores some AD when actually calculating the value",
				},
				ShreddedMR: {
					isCustom: true,
				},
				ShreddedArmor: {
					isCustom: true,
				},
			},
			uninteresting: [],
		}),
	},
	calculateHooks: {
		/* additionally there are 2 checks for if champion is jayce in `itemBuyability` and Damage source's `this.stats.value.isRanged` watch to allow him to buy and keep ranged items */
		postInit: {
			handler(self, { championPassiveStats }) {
				const { q, w, e } = self.abilityVariantsIndexes.value;
				if (q & w & e) {
					const bonusRange = readAbilityVar(self.champion.value!, 'r', 'RangedFormRangeIncrease');
					if (bonusRange !== undefined) {
						championPassiveStats.attackRange = bonusRange;
					}
				}

				if (self.internalData.value.isPassiveMSActive) {
					const ms = readAbilityVar(self, 'passive', 'FlatMovementSpeed');
					if (ms !== undefined) {
						championPassiveStats.moveSpeed = ms;
					}
				}
			},
		},
		onChampionPassive: {
			handler(self, _stats, { variables, pipeline }) {
				if (self.internalData.value.eMSProgress) {
					const bonusMS = eCalculateMS(self.internalData.value.eMSProgress, self.champion.value!, self.abilityLevels.value.e);
					if (!Number.isNaN(bonusMS)) {
						variables.jayceEBonusMS = bonusMS;
						pipeline.totalBonusPercentMoveSpeed += variables.jayceEBonusMS * 0.01;
					}
				}
			},
		},
		postTotal: {
			handler(
				self,
				{ championPassiveStats, bonusStats, adaptiveForceMeta, totalStats, totalMultipliersStats, totalPreMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers, baseOnLevelStats },
				{ variables, pipeline },
			) {
				const { q, w, e } = self.abilityVariantsIndexes.value;
				if (!(q & w & e)) {
					/* i really dislike the whole `baseAdRatio` business going on and getting the bloodmail value for it but the jayce resists seem really weird and i can't come up with anything better, the `bonusAD` below was mostly guessed at by an llm until tests passed */
					const usedBloodmailRetribution = totalPreMultipliersStats.attackDamage * (pipeline.bloodmailRetributionPercentage ?? 0);
					const usedTotalAD = totalPreMultipliersStats.attackDamage + (dragonStats.attackDamage ?? 0) + usedBloodmailRetribution;

					const excludedBloodmailADRatio = usedTotalAD ? baseOnLevelStats.attackDamage / usedTotalAD : 0;
					const bloodmailExcludedAD = usedBloodmailRetribution * excludedBloodmailADRatio * (1 - dragonStatMultipliers.attackDamage);

					const bonusAD =
						totalPreMultipliersStats.attackDamage -
						baseOnLevelStats.attackDamage +
						(dragonStats.attackDamage ?? 0) +
						usedBloodmailRetribution -
						bloodmailExcludedAD -
						(adaptiveForceMeta[1] ? 0 : pipeline.totalAdaptiveForce) -
						baseOnLevelStats.attackDamage * dragonStatMultipliers.attackDamage;

					const resists = readAbilityVar(self, 'r', 'Resists', {
						level: self.level.value,
						stats: { bonus: { attackDamage: Math.max(0, bonusAD) } },
					});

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
			priority: HOOK_PRIORITIES.postTotal.Jayce,
		},
	},
} satisfies IChampionSpecific<'Jayce'>;
