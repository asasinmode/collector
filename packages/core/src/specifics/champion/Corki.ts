import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type ICorki from '@lolcalc/data/files/champion/Corki.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { VariableType } from '@lolcalc/shared';
import { clamp } from '@lolcalc/shared/utils.ts';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

function eMaxStacks(self: DamageSource<'Corki'>): number {
	return (self.champion.value as typeof ICorki)?.abilities?.e.variants[0]!.dataValues.ShredCap[1] ?? 4;
}

export default {
	setupData(self) {
		return {
			eStacksOnTarget: clamp(0, Math.round(self.internalData.value.eStacksOnTarget ?? 0), eMaxStacks(self)),
		};
	},
	passive: {
		variables: defineChampionVariables<'Corki', typeof ICorki, 'passive'>()({
			meta: {
				BasicAttackTOOLTIP: {
					type: VariableType.true,
				},
				CriticalStrikeTOOLTIP: {
					type: VariableType.true,
				},
			},
			uninteresting: ['AttackConversion'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Corki', typeof ICorki, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['RevealDuration'],
		}),
	},
	w: {
		variables: defineChampionVariables<'Corki', typeof ICorki, 'w'>()({
			meta: {
				MaximumDamage: {
					type: VariableType.magic,
					modifyMeta(params) {
						const maxTicks = championAbilityVariableValue('MaximumTicks', params);
						if (typeof maxTicks.value === 'number') {
							return { ticks: maxTicks.value };
						}
						console.warn('[CHAMPION_SPECIFICS corki] failed to resolve w ticks', maxTicks);
						return {};
					},
				},
			},
			uninteresting: ['TrailDuration'],
		}),
	},
	e: {
		maxStacks: eMaxStacks,
		shreddedResists(stacks: number, champion: IChampion, abilityLevel = 1): number {
			const shred = championAbilityVariableValue('ShredMax', { abilityKey: 'e', abilityVariant: champion.abilities.e.variants[0]!, abilityLevel });
			if (typeof shred.value === 'number') {
				return (shred.value * -stacks) / eMaxStacks({ champion: { value: champion } } as DamageSource);
			} else {
				return Number.NaN;
			}
		},
		variables: defineChampionVariables<'Corki', typeof ICorki, 'e'>()({
			meta: {
				TotalDamage: {
					type: VariableType.physical,
					additionalInfo: "Doesn't factor in the target's resists going down over the duration. The value is for the <scalearmor>armor</scalearmor> the target has at this moment",
					modifyMeta(params) {
						const sprayDuration = championAbilityVariableValue('SprayDuration', params);
						const ticksPerSecond = championAbilityVariableValue('TicksPerSecond', params);
						if (typeof sprayDuration.value === 'number' && typeof ticksPerSecond.value === 'number') {
							return { ticks: sprayDuration.value * ticksPerSecond.value };
						}
						console.warn('[CHAMPION_SPECIFICS corki] failed to resolve e ticks', sprayDuration, ticksPerSecond);
						return {};
					},
				},
			},
			uninteresting: ['SprayDuration', 'ShredDuration'],
		}),
	},
	r: {
		cdIsAmmo: true,
		variables: defineChampionVariables<'Corki', typeof ICorki, 'r'>()({
			meta: {
				RSmallMissileDamage: {
					type: VariableType.physical,
				},
				RBigMissileDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['MaxAmmoTOOLTIP'],
		}),
	},
} satisfies IChampionSpecific<'Corki'>;
