import type IOrianna from '@lolcalc/data/files/champion/Orianna.json';
import type { IChampion } from '@lolcalc/data/types.ts';
import { EffectObjectName, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import type { IDeriveProgressFn, IExtraOnValueUpdate } from '../index.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Orianna', typeof IOrianna>('passive', 'StackCount');

function calculateWMS(progress: number, champion: IChampion, abilityLevel: number) {
	const msPercent = readAbilityVar(champion, 'w', 'HasteAmount', { abilityLevel });
	return msPercent !== undefined ? msPercent * progress : Number.NaN;
}

function calculateEBonusResists(champion: IChampion, abilityLevel: number) {
	return readAbilityVar(champion, 'e', 'DefenseBonus', { abilityLevel }) ?? Number.NaN;
}

export default {
	setupData(self) {
		return {
			passiveStacksOnTarget: clampInt(self.internalData.value.passiveStacksOnTarget, passiveMaxStacks(self)),
			wMSProgress: clampInt(self.internalData.value.wMSProgress, 100),
			applyEResists: clampInt(self.internalData.value.applyEResists, 1),
		};
	},
	passive: {
		maxStacks: passiveMaxStacks,
		variables: defineChampionVariables<'Orianna', typeof IOrianna, 'passive'>()({
			known: {
				WithStacksDamage: [],
			},
			calculate(self) {
				const baseDamage = readAbilityVar(self, 'passive', 'TotalDamage');
				const stackDamage = readAbilityVar(self, 'passive', 'StackDamage');
				return {
					WithStacksDamage: {
						value: baseDamage !== undefined && stackDamage !== undefined ? baseDamage + stackDamage * self.internalData.value.passiveStacksOnTarget : Number.NaN,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				StackDamage: {
					type: VariableType.magic,
				},
				StackDamageMax: {
					type: VariableType.magic,
				},
				WithStacksDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['StackDuration'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Orianna', typeof IOrianna, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				ReducedDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
	w: {
		derivedMS: ((progress, self) => self?.stats.value.variables.oriannaWBonusMS ?? calculateWMS(progress, self.champion.value!, self.abilityLevels.value.w)) satisfies IDeriveProgressFn,
		calculateMS: calculateWMS,
		variables: defineChampionVariables<'Orianna', typeof IOrianna, 'w'>()({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.variables.oriannaWBonusMS ?? 0,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['FieldDuration', 'SlowAndHasteDuration'],
		}),
	},
	e: {
		calculateResists: calculateEBonusResists,
		onComponentUpdateValue: ((_value, self) => {
			const effect = self.getEffect(EffectObjectName.oriannaETheBall)?.[0];
			if (effect) {
				effect.data.value[0] = 0;
			}
		}) as IExtraOnValueUpdate,
		variables: defineChampionVariables<'Orianna', typeof IOrianna, 'e'>()({
			meta: {
				TotalDamageTooltip: {
					type: VariableType.magic,
				},
				TotalShieldTooltip: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['ShieldDuration'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Orianna', typeof IOrianna, 'r'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, { championPassiveStats }, { variables, pipeline }) {
				if (self.internalData.value.wMSProgress) {
					const ms = calculateWMS(self.internalData.value.wMSProgress, self.champion.value!, self.abilityLevels.value.w);
					if (!Number.isNaN(ms)) {
						variables.oriannaWBonusMS = ms;
						pipeline.totalBonusPercentMoveSpeed += ms * 0.01;
					}
				}
				if (self.internalData.value.applyEResists) {
					const resists = calculateEBonusResists(self.champion.value!, self.abilityLevels.value.e || 1);
					if (!Number.isNaN(resists)) {
						championPassiveStats.armor = resists;
						championPassiveStats.magicResist = resists;
						/* 26.22 were not calculated in dragon resists */
						pipeline.ignoredMountainArmor += resists;
						pipeline.ignoredMountainMR += resists;
					}
				}
			},
		},
	},
} satisfies IChampionSpecific<'Orianna'>;
