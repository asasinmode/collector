import type { IChampionAbilityVariableParams } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IMalzahar from '@lolcalc/data/files/champion/Malzahar.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { defineChampionVariables } from './shared.ts';

/* doesn't seem to be in passive's data */
const rZoneTicksPerSecond = 2;

function eTicks(params: IChampionAbilityVariableParams): number | undefined {
	const secondsPerTick = championAbilityVariableValue('SecondsPerTick', params);
	const duration = championAbilityVariableValue('Duration', params);
	if (typeof secondsPerTick.value === 'number' && typeof duration.value === 'number') {
		return (1 / secondsPerTick.value) * duration.value;
	}
	console.warn('[CHAMPION_SPECIFICS malzahar] failed to resolve E ticks variables', secondsPerTick, duration);
	return undefined;
}

function rGraspTicks(params: IChampionAbilityVariableParams): number | undefined {
	const ticks = championAbilityVariableValue('BeamDamageTicks', params);
	if (typeof ticks.value === 'number') {
		return ticks.value;
	}
	console.warn('[CHAMPION_SPECIFICS malzahar] failed to resolve R grasp ticks', ticks);
	return undefined;
}

function rZoneTicks(params: IChampionAbilityVariableParams): number | undefined {
	const duration = championAbilityVariableValue('PoolDuration', params);
	if (typeof duration.value === 'number') {
		return duration.value * rZoneTicksPerSecond;
	}
	console.warn('[CHAMPION_SPECIFICS malzahar] failed to resolve R zone ticks', duration);
	return undefined;
}

export default {
	passive: {
		variables: defineChampionVariables<'Malzahar', typeof IMalzahar, 'passive'>()({
			uninteresting: ['DRPercent', 'LingerDuration'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Malzahar', typeof IMalzahar, 'q'>()({
			meta: {
				TotalDamageTooltip: {
					type: VariableType.magic,
				},
				SilenceDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Malzahar', typeof IMalzahar, 'w'>()({
			meta: {
				VoidlingBonusDamageTooltip: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['StackCap', 'VoidlingDuration', 'LaneMinionMod', 'EpicMonsterMod'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Malzahar', typeof IMalzahar, 'e'>()({
			known: {
				TickDamage: [],
			},
			calculate(self) {
				let TickDamage = Number.NaN;
				const eParams: IChampionAbilityVariableParams = {
					abilityKey: 'e',
					abilityVariant: self.champion.value!.abilities.e.variants[0]!,
					damageSource: self,
				};
				const damage = championAbilityVariableValue('TotalDamage', eParams);
				const ticks = eTicks(eParams);
				if (typeof damage.value === 'number' && ticks !== undefined) {
					TickDamage = damage.value / ticks;
				} else {
					console.warn('[CHAMPION_SPECIFICS malzahar] failed to calculate e tick damage', damage, ticks);
				}
				return {
					TickDamage: {
						value: TickDamage,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
					modifyMeta(params) {
						return { ticks: eTicks(params) };
					},
				},
				TickDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['Duration'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Malzahar', typeof IMalzahar, 'r'>()({
			known: {
				GraspTickDamage: [],
				ZoneDamage: [],
				ZoneTickDamage: [],
			},
			calculate(self, target) {
				let GraspTickDamage = Number.NaN;
				let ZoneDamage = Number.NaN;
				let ZoneTickDamage = Number.NaN;
				const rParams: IChampionAbilityVariableParams = {
					abilityKey: 'r',
					abilityVariant: self.champion.value!.abilities.r.variants[0]!,
					damageSource: self,
				};

				const graspDamage = championAbilityVariableValue('TotalDamageTooltip', rParams);
				const graspTicks = rGraspTicks(rParams);
				if (typeof graspDamage.value === 'number' && graspTicks !== undefined) {
					GraspTickDamage = graspDamage.value / graspTicks;
				} else {
					console.warn('[CHAMPION_SPECIFICS malzahar] failed to calculate r grasp tick damage', graspDamage, graspTicks);
				}

				const zoneDamagePercent = championAbilityVariableValue('ZoneDamageTooltip', rParams);
				const zoneTicks = rZoneTicks(rParams);
				if (typeof zoneDamagePercent.value === 'number') {
					ZoneDamage = zoneDamagePercent.value * (target?.stats.value.total.hp ?? 0);
					if (zoneTicks !== undefined) {
						ZoneTickDamage = ZoneDamage / zoneTicks;
					}
				} else {
					console.warn('[CHAMPION_SPECIFICS malzahar] failed to calculate r zone damage', zoneDamagePercent, zoneTicks);
				}

				return {
					GraspTickDamage: {
						value: GraspTickDamage,
					},
					ZoneDamage: {
						value: ZoneDamage,
					},
					ZoneTickDamage: {
						value: ZoneTickDamage,
					},
				};
			},
			meta: {
				TotalDamageTooltip: {
					type: VariableType.magic,
					modifyMeta(params) {
						return { ticks: rGraspTicks(params) };
					},
				},
				GraspTickDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
				ZoneDamage: {
					isCustom: true,
					type: VariableType.magic,
					modifyMeta(params) {
						return { ticks: rZoneTicks(params) };
					},
				},
				ZoneTickDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['CCDuration', 'PoolDuration'],
		}),
	},
} satisfies IChampionSpecific<'Malzahar'>;
