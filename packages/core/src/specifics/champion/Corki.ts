import { calculateModifiedDamage } from '@lolcalc/core/calculate/damage.ts';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.ts';
import type { IChampionAbilityVariableParams } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue, itemVariableValue } from '@lolcalc/core/variables/game.ts';
import type ICorki from '@lolcalc/data/files/champion/Corki.json';
import type { IChampion } from '@lolcalc/data/types.js';
import { ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import type { IChampionSpecific } from '../champion.ts';
import { clampInt, dataValueMaxStacks, defineChampionVariables, readAbilityVar } from './shared.ts';

const SPELLBLADE_ITEMS: [id: string, damageType: typeof VariableType.physical | typeof VariableType.magic][] = [
	[ITEM_NAME_TO_ID.lichBane, VariableType.magic],
	[ITEM_NAME_TO_ID.trinity, VariableType.physical],
	[ITEM_NAME_TO_ID.essenceReaver, VariableType.physical],
	[ITEM_NAME_TO_ID.duskAndDawn, VariableType.magic],
	[ITEM_NAME_TO_ID.icebornGauntlet, VariableType.physical],
	[ITEM_NAME_TO_ID.bloodsong, VariableType.physical],
	[ITEM_NAME_TO_ID.sheen, VariableType.physical],
];

const eMaxStacks = dataValueMaxStacks<'Corki', typeof ICorki, 'e'>('e', 'ShredCap', 1, 4);

function wTicks(params: IChampionAbilityVariableParams): number | undefined {
	const maxTicks = championAbilityVariableValue('MaximumTicks', params);
	if (typeof maxTicks.value === 'number') {
		return maxTicks.value;
	}
	console.warn('[CHAMPION_SPECIFICS corki] failed to resolve w ticks', maxTicks);
	return undefined;
}

function eTicks(params: IChampionAbilityVariableParams): number | undefined {
	const sprayDuration = championAbilityVariableValue('SprayDuration', params);
	const ticksPerSecond = championAbilityVariableValue('TicksPerSecond', params);
	if (typeof sprayDuration.value === 'number' && typeof ticksPerSecond.value === 'number') {
		return sprayDuration.value * ticksPerSecond.value;
	}
	console.warn('[CHAMPION_SPECIFICS corki] failed to resolve e ticks', sprayDuration, ticksPerSecond);
	return undefined;
}

export default {
	setupData(self) {
		return {
			eStacksOnTarget: clampInt(self.internalData.value.eStacksOnTarget, eMaxStacks(self)),
		};
	},
	passive: {
		variables: defineChampionVariables<'Corki', typeof ICorki, 'passive'>()({
			known: {
				SpellbladeTrueDamage: [],
			},
			calculate(self, target) {
				let SpellbladeTrueDamage = 0;

				let spellblade: { item: NonNullable<(typeof self.items.value)[number]>; damageType: typeof VariableType.physical | typeof VariableType.magic } | undefined;
				for (const item of self.items.value) {
					if (item) {
						const maybeSpellblade = SPELLBLADE_ITEMS.find(([id]) => id === item.id);
						if (maybeSpellblade) {
							spellblade = { item, damageType: maybeSpellblade[1] };
							break;
						}
					}
				}
				if (spellblade) {
					const attackConversion = self.champion.value ? readAbilityVar(self, 'passive', 'AttackConversion') : undefined;
					const rawSpellblade = itemVariableValue('SpellbladeDamage', {
						item: spellblade.item,
						damageSource: self,
						isRanged: self.stats.value.isRanged,
					});
					if (attackConversion !== undefined && typeof rawSpellblade.value === 'number') {
						/* uses Stage 2 damage and takes 1x universal target amps on Spellblade procs (unlike AA procs); see `packages/core/docs/special_mechanics.md#corki`. */
						const out: { stage2Damage?: number } = {};
						calculateModifiedDamage(rawSpellblade.value, spellblade.damageType, self, target, { source: 'item' }, { out });
						SpellbladeTrueDamage = (out.stage2Damage ?? 0) * attackConversion * (target?.damageIOVars.value.taken.ampMult.all ?? 1);
					} else {
						SpellbladeTrueDamage = Number.NaN;
						console.warn('[CHAMPION_SPECIFICS corki] failed to calculate passive spellblade true damage', attackConversion, rawSpellblade);
					}
				}

				return {
					SpellbladeTrueDamage: {
						value: SpellbladeTrueDamage,
					},
				};
			},
			meta: {
				BasicAttackTOOLTIP: {
					type: VariableType.true,
					modifyMeta: {
						fromBasicAttackStage2: true,
					},
				},
				CriticalStrikeTOOLTIP: {
					type: VariableType.true,
					modifyMeta: {
						fromBasicAttackStage2: true,
					},
				},
				SpellbladeTrueDamage: {
					isCustom: true,
					additionalInfo: `Bonus true damage dealt by an equipped <spellname>Spellblade</spellname> proc like ${linkedFormattedItemImage('trinity')}`,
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
			known: {
				TickDamage: [],
			},
			calculate(self) {
				const maxDamage = readAbilityVar(self, 'w', 'MaximumDamage');
				const ticks = wTicks({
					abilityKey: 'w',
					abilityVariant: self.champion.value!.abilities.w.variants[0]!,
					damageSource: self,
				});
				return {
					TickDamage: {
						value: maxDamage !== undefined && ticks !== undefined ? maxDamage / ticks : Number.NaN,
					},
				};
			},
			meta: {
				MaximumDamage: {
					type: VariableType.magic,
					modifyMeta(params) {
						return { ticks: wTicks(params) };
					},
				},
				TickDamage: {
					isCustom: true,
					type: VariableType.magic,
				},
			},
			uninteresting: ['TrailDuration'],
		}),
	},
	e: {
		maxStacks: eMaxStacks,
		shreddedResists(stacks: number, champion: IChampion, abilityLevel = 1): number {
			const shred = readAbilityVar(champion, 'e', 'ShredMax', { abilityLevel });
			return shred !== undefined ? (shred * -stacks) / eMaxStacks(champion) : Number.NaN;
		},
		variables: defineChampionVariables<'Corki', typeof ICorki, 'e'>()({
			known: {
				TickDamage: [],
			},
			calculate(self) {
				const totalDamage = readAbilityVar(self, 'e', 'TotalDamage');
				const ticks = eTicks({
					abilityKey: 'e',
					abilityVariant: self.champion.value!.abilities.e.variants[0]!,
					damageSource: self,
				});
				return {
					TickDamage: {
						value: totalDamage !== undefined && ticks !== undefined ? totalDamage / ticks : Number.NaN,
					},
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.physical,
					additionalInfo: "Doesn't factor in the target's resists going down over the duration. The value is for the <scalearmor>armor</scalearmor> the target has at this moment",
					modifyMeta(params) {
						return { ticks: eTicks(params) };
					},
				},
				TickDamage: {
					isCustom: true,
					type: VariableType.physical,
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
	damageIOVars(self, vars) {
		if (!self.champion.value?.abilities.passive.variants[0]) {
			return;
		}
		const attackConversion = readAbilityVar(self, 'passive', 'AttackConversion');
		if (attackConversion !== undefined) {
			vars.dealt.attackBonusTrueDamageRatio = attackConversion;
		}
	},
} satisfies IChampionSpecific<'Corki'>;
