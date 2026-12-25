import type IChogath from '@lolcalc/data/files/champion/Chogath.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

export default {
	setupData(self) {
		return { ultStacks: nonNegInt(self.internalData.value.ultStacks) };
	},
	passive: {
		variables: defineChampionVariables<'Chogath', typeof IChogath, 'passive'>()({
			meta: {
				ChogathCarnivoreHeal: {
					type: VariableType.heal,
				},
			},
		}),
	},
	q: {
		variables: defineChampionVariables<'Chogath', typeof IChogath, 'q'>()({
			meta: {
				TotalDamageTooltip: {
					type: VariableType.magic,
				},
				Effect2Amount: {
					type: VariableType.affectedBySlowResist,
					displayedName: 'SlowAmount',
				},
				Effect3Amount: {
					type: VariableType.affectedByTenacity,
					displayedName: 'SlowDuration',
				},
			},
			uninteresting: ['Effect5Amount'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Chogath', typeof IChogath, 'w'>()({
			meta: {
				Effect2Amount: {
					type: VariableType.affectedByTenacity,
					displayedName: 'SilenceDuration',
				},
				TotalDamageTooltip: {
					type: VariableType.magic,
				},
			},
		}),
	},
	e: {
		variables: defineChampionVariables<'Chogath', typeof IChogath, 'e'>()({
			known: {
				'{8682fc00}': [],
				TotalDamage: [],
			},
			calculate(self, target) {
				const dynamicVariables = { values: { '{8682fc00}': { value: self.internalData.value.ultStacks } } };
				const flat = readAbilityVar(self, 'e', 'FlatDamageCalc', { dynamicVariables });
				const percent = readAbilityVar(self, 'e', 'MaxHealthPercentCalc', { dynamicVariables });
				const TotalDamage = flat !== undefined && percent !== undefined ? flat + (target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) : 0) * percent : Number.NaN;

				return {
					'{8682fc00}': {
						value: self.internalData.value.ultStacks,
					},
					TotalDamage: {
						value: TotalDamage,
					},
				};
			},
			meta: {
				FlatDamageCalc: {
					type: VariableType.magic,
				},
				SlowAmountPercentage: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				MaxHealthPercentCalc: {
					type: VariableType.magic,
				},
				ModifiedMonsterCap: {
					type: VariableType.magic,
				},
				TotalDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
			uninteresting: ['FeastStackMultiplier'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Chogath', typeof IChogath, 'r'>()({
			staticKnown: {
				f3: [],
			},
			known: {
				HealthFromStacks: [],
				Stacks: [],
			},
			calculate(self) {
				return {
					HealthFromStacks: {
						value: self.stats.value.championPassive.hp ?? 0,
					},
					Stacks: {
						value: self.internalData.value.ultStacks,
					},
				};
			},
			meta: {
				RDamage: {
					type: VariableType.true,
				},
				RMonsterDamage: {
					type: VariableType.true,
				},
				HealthFromStacks: {
					isCustom: true,
				},
				Stacks: {
					isCustom: true,
				},
			},
			uninteresting: ['f3', 'AttackRangePerStack', 'CastRangePerStack', 'MaxBonusAttackRange', 'MaxBonusCastRange', 'RMinionMaxStacks'],
		}),
	},
	calculateHooks: {
		postItemTotal: {
			handler(self, { championPassiveStats, itemTotalStats, itemPassivesStats }, { variables, pipeline }) {
				const hpPerStack = readAbilityVar(self, 'r', 'RHealthPerStack');
				if (hpPerStack !== undefined) {
					const hp = hpPerStack * self.internalData.value.ultStacks;
					championPassiveStats.hp = hp;

					if (pipeline.riftmakerBonusHPToAP) {
						const ap = hp * pipeline.riftmakerBonusHPToAP;
						itemTotalStats.abilityPower += ap;
						itemPassivesStats.abilityPower += ap;
						variables.riftmakerVoidInfusion! += ap;
						pipeline.apMultipliersBase += ap;
						pipeline.additionalAdaptiveForceCheckAp -= ap;
					}
				}

				const rangePerStack = readAbilityVar(self, 'r', 'AttackRangePerStack');
				if (rangePerStack !== undefined) {
					championPassiveStats.attackRange = rangePerStack * self.internalData.value.ultStacks;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Chogath'>;
