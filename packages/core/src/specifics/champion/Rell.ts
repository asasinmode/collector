import type IRell from '@lolcalc/data/files/champion/Rell.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { EffectObjectName, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const passiveMaxStacks = dataValueMaxStacks<'Rell', typeof IRell>('passive', 'MaxStacks', 1, 5);

function passiveStolenResists(
	[stacks, totalArmor = 0, totalMR = 0]: [stacks: number, totalArmor?: number, totalMR?: number],
	champion: IChampion,
	level = 1,
): {
	stealPercent: number;
	stolenArmor: number;
	stolenMR: number;
} {
	const minResistsSteal = readAbilityVar(champion, 'passive', 'StealFloor', { level });
	const stackStealPercent = readAbilityVar(champion, 'passive', 'StealPercent', { level });
	if (minResistsSteal !== undefined && stackStealPercent !== undefined) {
		const minSteal = stacks * minResistsSteal;
		const stealPercent = stacks * stackStealPercent;
		return {
			stealPercent,
			stolenArmor: Math.max(minSteal, totalArmor * stealPercent),
			stolenMR: Math.max(minSteal, totalMR * stealPercent),
		};
	}
	return {
		stealPercent: Number.NaN,
		stolenArmor: Number.NaN,
		stolenMR: Number.NaN,
	};
}

export default {
	statsDependOnTarget: true,
	setupData(self) {
		return {
			passiveStacksOnTarget: clampInt(self.internalData.value.passiveStacksOnTarget, passiveMaxStacks(self)),
		};
	},
	passive: {
		variables: defineChampionVariables<'Rell', typeof IRell, 'passive'>()({
			known: {
				ResistsStealPercent: [],
				StolenArmor: [],
				StolenMagicResist: [],
			},
			calculate(self, target) {
				return {
					ResistsStealPercent: {
						value: self.effectsOntoTargetVars.value.rellPResistsStealPercent ?? 0,
					},
					StolenArmor: {
						value: (self.internalData.value.passiveStacksOnTarget && target?.stats.value.effectVars.rellPArmorStolen) ?? 0,
					},
					StolenMagicResist: {
						value: (self.internalData.value.passiveStacksOnTarget && target?.stats.value.effectVars.rellPMRStolen) ?? 0,
					},
				};
			},
			meta: {
				OnHitDamage: {
					type: VariableType.magic,
				},
				ResistsStealPercent: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				StolenArmor: {
					isCustom: true,
				},
				StolenMagicResist: {
					isCustom: true,
				},
			},
			uninteresting: ['StealPercent', 'ShredDuration', 'MaxPercentTooltipOnly'],
		}),
		maxStacks: passiveMaxStacks,
		stolenResists: passiveStolenResists,
	},
	effectOntoTargetVars(self, vars) {
		const { passiveStacksOnTarget } = self.internalData.value;
		const stealPercent = readAbilityVar(self.champion.value!, 'passive', 'StealPercent');
		if (stealPercent !== undefined) {
			vars.rellPResistsStealPercent = passiveStacksOnTarget * stealPercent;
		}
	},
	calculateHooks: {
		postInit: {
			handler(self, { championPassiveStats }) {
				if (!self.internalData.value.passiveStacksOnTarget) {
					return;
				}
				const targetEffect = self.calculationDamageTarget.value?.getEffect(EffectObjectName.rellPBreakMold)?.[0];
				if (!targetEffect) {
					return;
				}

				const { stolenArmor, stolenMR } = passiveStolenResists(targetEffect.data.value, self.champion.value!, self.level.value);
				championPassiveStats.armor = stolenArmor;
				championPassiveStats.magicResist = stolenMR;
			},
		},
	},
} satisfies IChampionSpecific<'Rell'>;
