import { championAbilityVariableValue } from '@lolcalc/core/variables/game.ts';
import type IBard from '@lolcalc/data/files/champion/Bard.json';
import { VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, nonNegInt, readAbilityVar } from './shared.ts';

const passiveMaxChimeMS = dataValueMaxStacks<'Bard', typeof IBard>('passive', 'MaxSpeedStacks');

function lookupStep(stacks: number, steps: readonly [minStacks: number, value: number][], fallback: number): number {
	for (const [minStacks, value] of steps) {
		if (stacks >= minStacks) {
			return value;
		}
	}
	return fallback;
}

const MEEP_RECHARGE_CD_STEPS: readonly [number, number][] = [
	[70, 4],
	[55, 5],
	[40, 6],
	[20, 7],
];

const MEEP_CAP_STEPS: readonly [number, number][] = [
	[100, 9],
	[95, 8],
	[90, 7],
	[80, 6],
	[65, 5],
	[50, 4],
	[30, 3],
	[10, 2],
];

const SPLASH_SLOW_STEPS: readonly [number, number][] = [
	[85, 75],
	[75, 65],
	[60, 55],
	[45, 45],
	[25, 35],
	[5, 25],
];

export default {
	setupData(self) {
		return {
			passiveStacks: nonNegInt(self.internalData.value.passiveStacks),
			chimeMoveSpeed: clampInt(self.internalData.value.chimeMoveSpeed, passiveMaxChimeMS(self)),
		};
	},
	passive: {
		maxChimeMS: passiveMaxChimeMS,
		variables: defineChampionVariables<'Bard', typeof IBard, 'passive'>()({
			staticKnown: {
				/* doesn't seem to be in a var */
				f1: [20],
			},
			known: {
				MeepDamage: [],
				f2: [],
				f4: [],
				f5: [],
			},
			calculate(self) {
				const { passiveStacks } = self.internalData.value;
				const baseMeepDmg = readAbilityVar(self, 'passive', 'MeepDamageNoChime');
				const checkpointDmg = readAbilityVar(self, 'passive', 'DamagePerCheckpoint');
				const chimesPerCheckpoint = readAbilityVar(self, 'passive', 'TooltipChimeDamageCheckpoint');
				const MeepDamage = baseMeepDmg !== undefined && checkpointDmg !== undefined && chimesPerCheckpoint !== undefined ? baseMeepDmg + Math.floor(passiveStacks / chimesPerCheckpoint) * checkpointDmg : Number.NaN;

				return {
					MeepDamage: {
						value: MeepDamage,
					},
					f2: {
						value: lookupStep(passiveStacks, SPLASH_SLOW_STEPS, 0),
					},
					f4: {
						value: lookupStep(passiveStacks, MEEP_CAP_STEPS, 1),
					},
					f5: {
						value: lookupStep(passiveStacks, MEEP_RECHARGE_CD_STEPS, 8),
					},
				};
			},
			meta: {
				MeepDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
				MeepDamageNoChime: {
					type: VariableType.magic,
				},
				DamagePerCheckpoint: {
					type: VariableType.magic,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				f1: {
					displayedName: 'ChimeExperience',
					additionalInfo: 'Not accurate 100%. It starts at <const>20</const> but scales with game time',
				},
				f5: {
					displayedName: 'MeepRechargeCD',
					additionalInfo: 'Based on information from the wiki',
				},
				f4: {
					displayedName: 'MeepCap',
					additionalInfo: 'Based on information from the wiki',
				},
				f2: {
					displayedName: 'SplashSlow',
					type: VariableType.affectedBySlowResist,
					additionalInfo: 'Based on information from the wiki',
				},
			},
			uninteresting: ['TooltipMSPerStack', 'MaxSpeedStacks', 'SpeedStackDuration', 'TooltipManaRestore', 'TooltipChimeDamageCheckpoint', 'ChimesForSlowUpgrade', 'ChimesForSplashDamageUpgrade', 'ChimesForSplashAreaUpgrade', 'TooltipMSMax'],
		}),
	},
	q: {
		variables: defineChampionVariables<'Bard', typeof IBard, 'q'>()({
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
				SlowAmountPercentage: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
				StunDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	w: {
		variables: defineChampionVariables<'Bard', typeof IBard, 'w'>()({
			staticKnown: {
				f1: [],
			},
			known: {
				f2: [],
			},
			calculate(self) {
				return {
					f2: championAbilityVariableValue('MaxPacks', {
						abilityKey: 'w',
						abilityVariant: self.champion.value!.abilities.w.variants[0]!,
						damageSource: self,
					}),
				};
			},
			meta: {
				InitialHeal: {
					type: VariableType.heal,
				},
				MaxHeal: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['f1', 'f2', 'MoveSpeed_Duration', 'ChargeupTime', 'MaxPacks', 'Ammo_Limit'],
		}),
	},
	e: {
		variables: defineChampionVariables<'Bard', typeof IBard, 'e'>()({
			uninteresting: ['DoorDuration', 'FriendlyMovementBonusPercentage'],
		}),
	},
	r: {
		variables: defineChampionVariables<'Bard', typeof IBard, 'r'>()({
			uninteresting: ['RStasisDuration'],
		}),
	},
	calculateHooks: {
		onChampionPassive: {
			handler(self, _stats, { pipeline }) {
				if (!self.internalData.value.chimeMoveSpeed) {
					return;
				}

				const champion = self.champion.value!;
				const msPerChime = readAbilityVar(champion, 'passive', 'TooltipMSPerStack');
				const maxMS = readAbilityVar(champion, 'passive', 'TooltipMSMax');
				const maxStacks = readAbilityVar(champion, 'passive', 'MaxSpeedStacks');
				if (msPerChime !== undefined && maxMS !== undefined && maxStacks !== undefined) {
					const perStackAfterFirst = (maxMS - msPerChime) / (maxStacks - 1);
					pipeline.totalBonusPercentMoveSpeed += (msPerChime + (self.internalData.value.chimeMoveSpeed - 1) * perStackAfterFirst) / 100;
				}
			},
		},
	},
} satisfies IChampionSpecific<'Bard'>;
