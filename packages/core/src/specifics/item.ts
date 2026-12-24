/*
 * `ITEMS_BY_NAME.item` or `ITEMS_BY_NAME.itemId.` access is behind `?` because when developing, sometimes I resolved only singular items/their variables and others not being present caused `undefined.propertyAccess` error
 * at runtime every item and its `dataValues` are assumed to exist. Fallback `?? 0` or `if(!ITEMS_BY_NAME.<item>)` guards are unnecessary
 */

import type { TItems } from '@lolcalc/data';
import { ITEMS, ITEMS_BY_NAME, STAT_ICON } from '@lolcalc/data';
import type { IItem, IShopItem } from '@lolcalc/data/types';
import type { IStatsCalculationResult, IVariableModifyMeta } from '@lolcalc/shared';
import { AbilityType, CHAMPION_LEVEL, GRIEVOUS_WOUND_ITEMS, ITEM_NAME_TO_ID, RANGED_ONLY_ITEMS, UNTRANSFORMED_TEAR_ITEM_IDS, UPGRADED_SUPPORT_ITEMS, VariableType } from '@lolcalc/shared';
import { clamp, roundNumber } from '@lolcalc/shared/utils.ts';
import { computed, toRaw } from 'vue';
import type { IDeriveProgressFn, IEffectControlsProps, IInternalItemDataOf, ISpecificVariablesTyped, IVariableValueResult } from '.';
import { calculateModifiedDamage } from '../calculate/damage.ts';
import { addMultiplicative, combineCompounding, combineRecursive } from '../calculate/util.ts';
import type { DamageSource, ICalculateChampionStatsHookSource, IEffectOntoTargetVarsHook, IDamageIOVarsHook, IProviderGroupImageText, IProviderGroupInternalItemData, IBasicAttackVarsHook } from '../DamageSource';
import { GameAbilityId } from '../GameAbilityId.ts';
import { simpleFormattingGameAbilityImage } from '../misc.ts';
import type { DetectItemVariables } from '../types';
import type { IGameVariableValueParameters } from '../variables/game.ts';
import { itemVariableValue, variableResolveFn } from '../variables/game.ts';
import { defineVariables, HOOK_PRIORITIES } from './index.ts';

const actualGWoundsItems = Object.values(ITEMS).filter((item) => item.dataValues?.GrievousAmount);
if (!actualGWoundsItems.every((item) => (GRIEVOUS_WOUND_ITEMS as string[]).includes(item.id))) {
	console.warn(
		'[ITEM_SPECIFICS] grievous wounds item is missing from GRIEVOUS_WOUND_ITEMS, all:',
		actualGWoundsItems.map((item) => item.name),
		'known:',
		GRIEVOUS_WOUND_ITEMS.map((id) => ITEMS[id]?.name),
	);
}

function calculateRunaanBoltVars(self: DamageSource, target?: DamageSource): Record<'normal' | 'crit' | 'average', { total: number; dps: number }> {
	const rawBolt = itemVariableValue('BoltDamage', {
		item: ITEMS_BY_NAME.runaan,
		damageSource: self,
		isRanged: self.stats.value.isRanged,
	});
	if (typeof rawBolt.value !== 'number') {
		console.warn('[ITEM_SPECIFICS runaan] failed to calculate BoltDamage', rawBolt);
		return {
			normal: { total: Number.NaN, dps: Number.NaN },
			crit: { total: Number.NaN, dps: Number.NaN },
			average: { total: Number.NaN, dps: Number.NaN },
		};
	}

	const { total: totalStats } = self.stats.value;
	const attackBonusTrueRatio = self.damageIOVars.value.dealt.attackBonusTrueDamageRatio;
	const onHitTotal = self.basicAttackVars.value.onHit.boltTotal;
	const onHitCritTotal = self.basicAttackVars.value.onHit.boltCritTotal;

	const normalOut: { stage2Damage?: number } = {};
	const critOut: { stage2Damage?: number } = {};
	const normalPhysical = calculateModifiedDamage(rawBolt.value, VariableType.physical, self, target, { source: 'basicAttack' }, { out: normalOut });
	const critPhysical = calculateModifiedDamage(rawBolt.value * totalStats.critDamageMultiplier, VariableType.physical, self, target, { source: 'basicAttack', isNativeCrit: true }, { out: critOut });
	const normalBonusTrue = attackBonusTrueRatio > 0 ? (normalOut.stage2Damage ?? 0) * attackBonusTrueRatio : 0;
	const critBonusTrue = attackBonusTrueRatio > 0 ? (critOut.stage2Damage ?? 0) * attackBonusTrueRatio : 0;

	const normalTotal = normalPhysical + normalBonusTrue + onHitTotal;
	const critTotal = critPhysical + critBonusTrue + onHitCritTotal;
	const averageTotal = normalTotal * (1 - totalStats.critChance) + critTotal * totalStats.critChance;

	return {
		normal: { total: normalTotal, dps: normalTotal * totalStats.attackSpeed },
		crit: { total: critTotal, dps: critTotal * totalStats.attackSpeed },
		average: { total: averageTotal, dps: averageTotal * totalStats.attackSpeed },
	};
}

const tearItem = {
	specific: {
		MAX_STACKS: ITEMS_BY_NAME.tear?.dataValues.MaxMana,
		internalDataProperties: ['manaflow'],
		setupData(self: DamageSource) {
			self.internalItemData.value.manaflow = clamp(0, Math.round(self.internalItemData.value.manaflow ?? 0), tearItem.specific.MAX_STACKS);
			return { manaflow: 0 };
		},
		imgTextLabel: 'Manaflow stacks',
		imgText(self) {
			return (self.internalItemData.value as { manaflow: number }).manaflow;
		},
	} satisfies IItemSpecific,
	calculateHookPreItemTotal: {
		handler(self, { itemBaseStats, itemPassivesStats, itemStatIncreases }, { miscDebug }) {
			if (!self.hasMana.value) {
				return;
			}

			const { manaflow = 0 } = self.internalItemData.value as IInternalItemDataOf<'tear'>;
			itemPassivesStats.mana += manaflow;
			miscDebug.tearItemBonusMana = itemBaseStats.mana + manaflow;

			const tearItemId = self.items.value.find((item) => item && (UNTRANSFORMED_TEAR_ITEM_IDS as string[]).includes(item.id))?.id;
			if (tearItemId) {
				itemStatIncreases[tearItemId] ??= {};
				itemStatIncreases[tearItemId]!.FlatMPPoolMod = (itemStatIncreases[tearItemId]!.FlatMPPoolMod ?? 0) + manaflow;
			}
		},
		priority: -1,
	} satisfies ICalculateChampionStatsHookSource['preItemTotal'],
	uninterestingVariables: ['ManaPerCharge', 'ManaChargeAmmoCD', 'ManaChargeMaxAmmo', 'MaxMana', 'BonusMinionDamage'] satisfies DetectItemVariables<TItems[(typeof ITEM_NAME_TO_ID)['tear']]>[] as any[],
};

const gluttonousGreavesSpecific = {
	MAX_STACKS: ITEMS_BY_NAME.gluttonousGreaves?.dataValues.MaxStacks,
	internalDataProperties: ['slay'],
	setupData(self) {
		self.internalItemData.value.slay = clamp(0, self.internalItemData.value.slay ?? 0, gluttonousGreavesSpecific.MAX_STACKS);
		return { slay: 0 };
	},
	imgTextLabel: 'Slay stacks',
	imgText(self) {
		return (self.internalItemData.value as { slay: number }).slay;
	},
	variables: defineVariables({
		known: {
			Omnivamp: [],
		},
		calculate(self) {
			return {
				Omnivamp: {
					value: self.stats.value.variables.gluttonousImmortalOmnivamp ?? 0,
				},
			};
		},
		meta: {
			Omnivamp: {
				isCustom: true,
				resultsIsPercentage: true,
			},
		},
		uninteresting: ['OmnivampOnTakedown', 'MaxStacks', 'DamageMod', 'HealingMod'],
	}),
	calculateHooks: {
		preItemTotal: {
			handler(self, { itemPassivesStats, itemStatIncreases }, { calculatedVariables }) {
				const { slay } = self.internalItemData.value as IInternalItemDataOf<'gluttonousGreaves'>;
				calculatedVariables.gluttonousImmortalOmnivamp = (slay ?? 0) * ITEMS_BY_NAME.gluttonousGreaves?.dataValues.OmnivampOnTakedown;
				itemPassivesStats.omnivamp += calculatedVariables.gluttonousImmortalOmnivamp;
				calculatedVariables.gluttonousImmortalOmnivamp *= 100;

				const bootsId = self.items.value.find((item) => item && (item.id === ITEM_NAME_TO_ID.gluttonousGreaves || item.id === ITEM_NAME_TO_ID.immortalPath))?.id;
				if (bootsId) {
					itemStatIncreases[bootsId] ??= {};
					itemStatIncreases[bootsId]!.PercentOmnivampMod = (itemStatIncreases[bootsId]!.PercentOmnivampMod ?? 0) + calculatedVariables.gluttonousImmortalOmnivamp;
				}
			},
		},
	},
} satisfies IItemSpecific<typeof ITEM_NAME_TO_ID.gluttonousGreaves | typeof ITEM_NAME_TO_ID.immortalPath>;

const grievousWoundItemSpecific = {
	internalDataProperties: ['gWounds'],
	setupData(self) {
		self.internalItemData.value.gWounds = clamp(0, self.internalItemData.value.gWounds ?? 0, 1);
		return { gWounds: 0 };
	},
	imgActive(internalData: { gWounds: number }) {
		return internalData.gWounds;
	},
	variables: {
		uninteresting: ['f2', 'f3', 'GrievousAmount', 'GrievousDuration'] as const,
	},
} satisfies IItemSpecific<(typeof GRIEVOUS_WOUND_ITEMS)[number]>;

/** specific items' helpers, utils and calculations */
export const ITEM_SPECIFICS = {
	[ITEM_NAME_TO_ID.hubris]: {
		internalDataProperties: ['eminence'],
		setupData(self) {
			self.internalItemData.value.eminence = Math.max(0, self.internalItemData.value.eminence ?? 0);
			return { eminence: 0 };
		},
		imgTextLabel: 'Eminence stacks',
		imgText(self): number {
			return self.stats.value.variables.hubrisBonusAD ?? 0;
		},
		variables: defineVariables({
			known: {
				BonusAD: [],
			},
			calculate(self) {
				return {
					BonusAD: {
						value: self.stats.value.variables.hubrisBonusAD ?? 0,
					},
				};
			},
			meta: {
				BaseADBonus: {
					roundReplaced: true,
				},
				BonusAD: {
					isCustom: true,
				},
			},
			uninteresting: ['TakedownWindow', 'BuffDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }, { calculatedVariables }) {
					const { eminence } = self.internalItemData.value;
					if (eminence) {
						const params: IGameVariableValueParameters['item'] = { item: ITEMS_BY_NAME.hubris, isRanged: isRanged ?? false };
						const baseAD = itemVariableValue('BaseADBonus', params);
						const perStack = itemVariableValue('ADPerStatue', params);
						if (typeof baseAD.value === 'number' && typeof perStack.value === 'number') {
							calculatedVariables.hubrisBonusAD = Math.round(baseAD.value + eminence * perStack.value);
							itemPassivesStats.attackDamage += calculatedVariables.hubrisBonusAD;
						} else {
							console.warn('[ITEM_SPECIFICS hubris] failed to calculate bonus ad', self.champion.value?.id, baseAD, perStack);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.darkSeal]: {
		MAX_STACKS: ITEMS_BY_NAME.darkSeal?.dataValues.MaxGloryStacks,
		internalDataProperties: ['glory'],
		setupData(self) {
			self.internalItemData.value.glory = clamp(0, self.internalItemData.value.glory ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.darkSeal].MAX_STACKS);
			return { glory: 0 };
		},
		imgTextLabel: 'Glory stacks',
		imgText(self) {
			return (self.internalItemData.value as { glory: number }).glory;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemStatIncreases }) {
					const value = self.internalItemData.value.glory * ITEMS_BY_NAME.darkSeal?.dataValues.APPerGlory;
					itemStatIncreases[ITEM_NAME_TO_ID.darkSeal] ??= {};
					itemStatIncreases[ITEM_NAME_TO_ID.darkSeal]!.FlatMagicDamageMod = (itemStatIncreases[ITEM_NAME_TO_ID.darkSeal]!.FlatMagicDamageMod ?? 0) + value;
					itemPassivesStats.abilityPower += value;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.mejai]: {
		MAX_STACKS: ITEMS_BY_NAME.mejai?.dataValues.MaxGloryStacks,
		internalDataProperties: ['glory'],
		setupData(self) {
			self.internalItemData.value.glory = clamp(0, self.internalItemData.value.glory ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.mejai].MAX_STACKS);
			return { glory: 0 };
		},
		imgTextLabel: 'Glory stacks',
		imgText(self) {
			return (self.internalItemData.value as { glory: number }).glory;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemStatIncreases }, { calculatedVariables }) {
					const { glory } = self.internalItemData.value as IInternalItemDataOf<'mejai'>;
					const value = glory * ITEMS_BY_NAME.mejai?.dataValues.APPerGlory;
					itemStatIncreases[ITEM_NAME_TO_ID.mejai] ??= {};
					itemStatIncreases[ITEM_NAME_TO_ID.mejai]!.FlatMagicDamageMod = (itemStatIncreases[ITEM_NAME_TO_ID.mejai]!.FlatMagicDamageMod ?? 0) + value;
					itemPassivesStats.abilityPower += value;
					if (glory >= ITEMS_BY_NAME.mejai?.dataValues.GloryThreshold) {
						calculatedVariables.totalBonusPercentMoveSpeed += ITEMS_BY_NAME.mejai?.dataValues.MoveSpeedMod;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.hauntingGuise]: {
		MAX_STACKS: ITEMS_BY_NAME.hauntingGuise?.dataValues.SecondsInCombat,
		internalDataProperties: ['madness'],
		setupData(self) {
			self.internalItemData.value.madness = clamp(0, self.internalItemData.value.madness ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.hauntingGuise].MAX_STACKS);
			return { madness: 0 };
		},
		imgTextLabel: 'Madness bonus damage',
		imgText(self): number | undefined {
			return (self.internalItemData.value as IInternalItemDataOf<'hauntingGuise'>).madness;
		},
		variables: defineVariables({
			known: {
				BonusDamage: [],
			},
			calculate(self) {
				return {
					BonusDamage: {
						value: self.damageIOVars.value.tracking.hauntingGuiseBonusDamagePercent ?? 0,
					},
				};
			},
			meta: {
				BonusDamage: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['DamageIncreasePerSecond', 'DamageIncreaseMax'],
		}),
		damageIOVars(self, vars) {
			vars.tracking.hauntingGuiseBonusDamagePercent = ((self.internalItemData.value as IInternalItemDataOf<'hauntingGuise'>).madness ?? 0) * ITEMS_BY_NAME.hauntingGuise?.dataValues.DamageIncreasePerSecond;
			vars.dealt.additiveAmp.all += vars.tracking.hauntingGuiseBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.roa]: {
		MAX_STACKS: ITEMS_BY_NAME.roa?.dataValues.MaxStacks,
		internalDataProperties: ['eternity'],
		setupData(self) {
			self.internalItemData.value.eternity = clamp(0, self.internalItemData.value.eternity ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.roa].MAX_STACKS);
			return { eternity: 0 };
		},
		imgTextLabel: 'Eternity stacks',
		imgText(self) {
			return (self.internalItemData.value as { eternity: number }).eternity;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemStatIncreases }, { calculatedVariables }) {
					const { eternity = 0 } = self.internalItemData.value;
					const { APPerStack, HealthPerStack, ManaPerStack } = ITEMS_BY_NAME.roa?.dataValues;
					itemPassivesStats.abilityPower += calculatedVariables.roaAp = eternity * APPerStack;
					itemPassivesStats.hp += calculatedVariables.roaHp = eternity * HealthPerStack;
					itemPassivesStats.mana += calculatedVariables.roaMana = eternity * ManaPerStack;

					itemStatIncreases[ITEM_NAME_TO_ID.roa] ??= {};
					itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatMagicDamageMod = (itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatMagicDamageMod ?? 0) + calculatedVariables.roaAp;
					itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatHPPoolMod = (itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatHPPoolMod ?? 0) + calculatedVariables.roaHp;
					itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatMPPoolMod = (itemStatIncreases[ITEM_NAME_TO_ID.roa]!.FlatMPPoolMod ?? 0) + calculatedVariables.roaMana;
				},
			},
		},
		variables: defineVariables({
			known: {
				f4: [],
				f5: [],
				StacksHealth: [],
				StacksMana: [],
				StacksAP: [],
			},
			calculate(self) {
				const { eternity = 0 } = self.internalItemData.value;
				const { APPerStack, HealthPerStack, ManaPerStack } = ITEMS_BY_NAME.roa?.dataValues;
				return {
					f4: { value: 0 },
					f5: { value: 0 },
					StacksHealth: {
						value: self.stats.value.variables.roaHp ?? eternity * HealthPerStack,
					},
					StacksMana: {
						value: self.stats.value.variables.roaMana ?? eternity * ManaPerStack,
					},
					StacksAP: {
						value: self.stats.value.variables.roaAp ?? eternity * APPerStack,
					},
				};
			},
			meta: {
				StacksHealth: {
					isCustom: true,
				},
				StacksMana: {
					isCustom: true,
				},
				StacksAP: {
					isCustom: true,
				},
			},
			uninteresting: ['f4', 'f5', 'HealthPerStack', 'ManaPerStack', 'APPerStack', 'SecondsPerStack', 'MaxStacks', 'EternityManaRestore', 'EternityHealthRestore', 'EternityMaxHealPerCast'],
		}),
	},
	[ITEM_NAME_TO_ID.blackfireTorch]: {
		internalDataProperties: ['bBlaze'],
		setupData(self) {
			self.internalItemData.value.bBlaze = Math.max(0, self.internalItemData.value.bBlaze ?? 0);
			return { bBlaze: 0 };
		},
		imgTextLabel: 'Baleful Blaze ap increase',
		imgText(self) {
			const { bBlaze } = self.internalItemData.value as { bBlaze: number };
			return bBlaze && `${Math.round(bBlaze * ITEMS_BY_NAME.blackfireTorch?.dataValues.APPerStack * 100)}%`;
		},
		calculateHooks: {
			postItemTotal: {
				handler(self, { itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
					const multiplier = (self.internalItemData.value.bBlaze ?? 0) * ITEMS_BY_NAME.blackfireTorch?.dataValues.APPerStack;
					calculatedVariables.blackfireTorchBBlazeMultiplier = multiplier;
					calculatedVariables.blackfireTorchBBlazeAP = calculatedVariables.apMultipliersBase * multiplier;
					calculatedVariables.totalItemApMultipliers += multiplier;
					itemPassivesStats.abilityPower += calculatedVariables.blackfireTorchBBlazeAP;
					itemTotalStats.abilityPower += calculatedVariables.blackfireTorchBBlazeAP;
				},
				priority: HOOK_PRIORITIES.postItemTotal[ITEM_NAME_TO_ID.blackfireTorch],
			},
			preBonus: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
					const value = (calculatedVariables.apMultipliersBase - calculatedVariables.postItemTotalApMultipliersBase) * calculatedVariables.blackfireTorchBBlazeMultiplier!;
					if (value) {
						calculatedVariables.blackfireTorchBBlazeAP! += value;
						itemPassivesStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
					}
				},
				priority: HOOK_PRIORITIES.preBonus[ITEM_NAME_TO_ID.blackfireTorch],
			},
			onTotalPreMultipliers: {
				handler(_self, { adaptiveForceMeta, itemPassivesStats, totalMultipliersStats, itemTotalStats }, { calculatedVariables }) {
					if (calculatedVariables.swiftmarchAdaptive && adaptiveForceMeta[1]) {
						const value = calculatedVariables.swiftmarchAdaptive * calculatedVariables.blackfireTorchBBlazeMultiplier!;
						calculatedVariables.blackfireTorchBBlazeAP! += value;
						itemPassivesStats.abilityPower += value;
						totalMultipliersStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
					}
				},
				priority: HOOK_PRIORITIES.onTotalPreMultipliers[ITEM_NAME_TO_ID.blackfireTorch],
			},
		},
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					/** damage dealt to champions */
					f2: {
						value: 0,
					},
				};
			},
			meta: {
				BurnDamagePerSecondCalc: {
					type: VariableType.magic,
					modifyMeta: {
						ticks: 1 / ITEMS_BY_NAME.blackfireTorch?.dataValues.TickFrequency,
					},
				},
			},
			uninteresting: ['MinionBurnCalc', 'MonsterBurnCalc', 'f2', 'APPerStack', 'BurnDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.liandry]: {
		MAX_STACKS: ITEMS_BY_NAME.liandry?.dataValues.MaxStackNumber,
		internalDataProperties: ['madness'],
		setupData(self) {
			self.internalItemData.value.madness = clamp(0, self.internalItemData.value.madness ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.liandry].MAX_STACKS);
			return { madness: 0 };
		},
		imgTextLabel: 'Madness bonus damage',
		imgText(self): number | undefined {
			return (self.internalItemData.value as IInternalItemDataOf<'liandry'>).madness;
		},
		variables: defineVariables({
			known: {
				f2: [],
				BonusDamage: [],
				PerSecondBurn: [],
			},
			calculate(self, target) {
				const burnPercent = itemVariableValue('BurnPercentHealthDamage', {
					item: ITEMS_BY_NAME.liandry,
				});
				let PerSecondBurn = Number.NaN;
				if (typeof burnPercent.value === 'number') {
					PerSecondBurn = burnPercent.value * (target?.stats.value.total.hp ?? 0);
				}

				return {
					/** damage dealt to champions */
					f2: { value: 0 },
					BonusDamage: {
						value: self.damageIOVars.value.tracking.liandryBonusDamagePercent ?? 0,
					},
					PerSecondBurn: {
						value: PerSecondBurn,
					},
				};
			},
			meta: {
				BonusDamage: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				PerSecondBurn: {
					type: VariableType.magic,
					isCustom: true,
					modifyMeta: {
						ticks: 1 / ITEMS_BY_NAME.liandry?.dataValues.TickFrequency,
					},
				},
			},
			uninteresting: ['f2', 'BurnPercentHealthDamage', 'BurnDuration', 'DamageIncreasePerSecond', 'DamageIncreaseMax'],
		}),
		damageIOVars(self, vars) {
			vars.tracking.liandryBonusDamagePercent = ((self.internalItemData.value as IInternalItemDataOf<'liandry'>).madness ?? 0) * ITEMS_BY_NAME.liandry?.dataValues.DamageIncreasePerSecond;
			vars.dealt.additiveAmp.all += vars.tracking.liandryBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.yunTal]: {
		MAX_PRACTICE_CRIT: ITEMS_BY_NAME.yunTal?.dataValues.CritMax,
		MELEE_CRIT_STEP: itemVariableValue('CritPerStackCalc', {
			item: ITEMS_BY_NAME.yunTal,
			isRanged: false,
		}).value as number,
		RANGED_CRIT_STEP: itemVariableValue('CritPerStackCalc', {
			item: ITEMS_BY_NAME.yunTal,
			isRanged: true,
		}).value as number,
		FLURRY_ATTACK_SPEED: itemVariableValue('ASMod', { item: ITEMS_BY_NAME.yunTal }).value as number,
		internalDataProperties: ['practice', 'flurry'],
		setupData(self) {
			self.internalItemData.value.practice = clamp(0, self.internalItemData.value.practice ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.yunTal].MAX_PRACTICE_CRIT);
			self.internalItemData.value.flurry = clamp(0, self.internalItemData.value.flurry ?? 0, 1);
			return { practice: 0, flurry: 0 };
		},
		imgTextLabel: 'Practice Makes Lethal critical strike chance',
		imgText(self) {
			const { practice } = self.internalItemData.value as { practice: number };
			return practice && `${Math.round(practice)}%`;
		},
		imgActive(internalData: { flurry: number }) {
			return internalData.flurry;
		},
		variables: defineVariables({
			known: {
				BonusCrit: [],
			},
			calculate(self): {
				BonusCrit: IVariableValueResult;
			} {
				return {
					BonusCrit: {
						value: (self.internalItemData.value as IInternalItemDataOf<'yunTal'>).practice ?? 0,
					},
				};
			},
			meta: {
				BonusCrit: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['CritPerStackCalc', 'CritMax', 'ASMod', 'ASDuration', 'AACDR', 'CritCDR'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemStatIncreases }, { calculatedVariables }) {
					const { practice = 0 } = self.internalItemData.value as IInternalItemDataOf<'yunTal'>;
					calculatedVariables.yuntalCritChance = roundNumber(practice / 100, 2);
					itemPassivesStats.critChance += calculatedVariables.yuntalCritChance;
					itemStatIncreases[ITEM_NAME_TO_ID.yunTal] ??= {};
					itemStatIncreases[ITEM_NAME_TO_ID.yunTal]!.FlatCritChanceMod = (itemStatIncreases[ITEM_NAME_TO_ID.yunTal]!.FlatCritChanceMod ?? 0) + practice;
					if ((self.internalItemData.value as IInternalItemDataOf<'yunTal'>).flurry) {
						calculatedVariables.yuntalAttackSpeed = ITEM_SPECIFICS[ITEM_NAME_TO_ID.yunTal].FLURRY_ATTACK_SPEED;
						itemPassivesStats.bonusAttackSpeedPercent += calculatedVariables.yuntalAttackSpeed;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.shojin]: {
		MAX_STACKS: ITEMS_BY_NAME.shojin?.dataValues.StackCount,
		internalDataProperties: ['fWill'],
		setupData(self) {
			self.internalItemData.value.fWill = clamp(0, self.internalItemData.value.fWill ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.shojin].MAX_STACKS);
			return { fWill: 0 };
		},
		imgTextLabel: 'Focused Will ability damage increase',
		imgText(self) {
			return self.internalItemData.value.fWill;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			uninteresting: ['f1', 'AHBase', 'TooltipValue', 'StackDuration', 'StackCount', 'CastIDLockout'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemPassivesStats }) {
					itemPassivesStats.basicHaste += ITEMS_BY_NAME.shojin.dataValues?.AHBase;
				},
			},
		},
		damageIOVars(self, vars) {
			vars.tracking.shojinBonusDamagePercent = ((self.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill ?? 0) * ITEMS_BY_NAME.shojin?.dataValues.SpellDamageIncrease;
			vars.dealt.additiveAmp.abilityAndPassive += vars.tracking.shojinBonusDamagePercent;
			vars.dealt.additiveAmp.abilityOnHit += vars.tracking.shojinBonusDamagePercent;
			vars.dealt.additiveAmp.dragon += vars.tracking.shojinBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.riftmaker]: {
		MAX_STACKS: ITEMS_BY_NAME.riftmaker?.dataValues.SecondsInCombat,
		internalDataProperties: ['corruption'],
		setupData(self) {
			self.internalItemData.value.corruption = clamp(0, self.internalItemData.value.corruption ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.riftmaker].MAX_STACKS);
			return { corruption: 0 };
		},
		imgTextLabel: 'Corruption bonus damage',
		imgText(self): number | undefined {
			return (self.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption;
		},
		variables: defineVariables({
			known: {
				f1: [],
				lolcalcChampRange: [],
				BonusDamage: [],
			},
			calculate(self) {
				const { VampAmountRanged, VampAmountMelee } = ITEMS_BY_NAME.riftmaker?.dataValues;
				const voidInfusion = itemVariableValue('{1247259a}', {
					item: ITEMS_BY_NAME.riftmaker,
					damageSource: self,
				});

				return {
					/** ap gained from passive */
					f1:
						self.stats.value.variables.riftmakerVoidInfusion === undefined
							? voidInfusion
							: {
									value: self.stats.value.variables.riftmakerVoidInfusion,
									calculatesFrom: voidInfusion.calculatesFrom,
								},
					lolcalcChampRange: {
						value: [VampAmountMelee, VampAmountRanged],
					},
					BonusDamage: {
						value: self.damageIOVars.value.tracking.riftmakerBonusDamagePercent ?? 0,
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'MaxStacksOmnivamp',
					multiplier: 100,
					isPercentage: true,
				},
				f1: {
					displayedName: 'BonusAPFromHP',
				},
				BonusDamage: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['EternityDamageIncreasePerSecond', 'EternityDamageIncreaseMax', 'HealthToAPConversionPercent'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemBaseStats, itemPassivesStats }, { calculatedVariables, miscDebug }) {
					const bonusHp = itemBaseStats.hp + itemPassivesStats.hp;
					calculatedVariables.riftmakerBonusHPToAP = ITEMS_BY_NAME.riftmaker?.dataValues.HealthToAPConversionPercent;
					calculatedVariables.riftmakerVoidInfusion = bonusHp * calculatedVariables.riftmakerBonusHPToAP;
					itemPassivesStats.abilityPower += calculatedVariables.riftmakerVoidInfusion;
					calculatedVariables.additionalAdaptiveForceCheckAp -= calculatedVariables.riftmakerVoidInfusion;
					miscDebug.riftmakerBonusHp = bonusHp;

					const { corruption } = self.internalItemData.value as IInternalItemDataOf<'riftmaker'>;
					if (corruption === ITEM_SPECIFICS[ITEM_NAME_TO_ID.riftmaker].MAX_STACKS) {
						const { VampAmountRanged, VampAmountMelee } = ITEMS_BY_NAME.riftmaker?.dataValues;
						const omnivamp = isRanged ? VampAmountRanged : VampAmountMelee;
						itemPassivesStats.omnivamp += omnivamp;
					}
				},
				priority: HOOK_PRIORITIES.preItemTotal[ITEM_NAME_TO_ID.riftmaker],
			},
			preBonus: {
				handler(_self, { runeShardStats, itemPassivesStats, itemTotalStats }, { calculatedVariables, miscDebug }) {
					if (runeShardStats.hp) {
						const value = runeShardStats.hp * calculatedVariables.riftmakerBonusHPToAP!;
						calculatedVariables.riftmakerVoidInfusion! += value;
						itemPassivesStats.abilityPower += value;
						itemTotalStats.abilityPower += value;

						calculatedVariables.apMultipliersBase += value;
						miscDebug.riftmakerBonusHp! += runeShardStats.hp;
					}
				},
				priority: HOOK_PRIORITIES.preBonus[ITEM_NAME_TO_ID.riftmaker],
			},
		},
		damageIOVars(self, vars) {
			vars.tracking.riftmakerBonusDamagePercent = ((self.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption ?? 0) * ITEMS_BY_NAME.riftmaker?.dataValues.EternityDamageIncreasePerSecond;
			vars.dealt.additiveAmp.all += vars.tracking.riftmakerBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.tear]: {
		...tearItem.specific,
		calculateHooks: {
			preItemTotal: tearItem.calculateHookPreItemTotal,
		},
		variables: {
			uninteresting: tearItem.uninterestingVariables.concat('BonusMinionDamage'),
		},
	},
	[ITEM_NAME_TO_ID.whisperingCirclet]: {
		...tearItem.specific,
		calculateHooks: {
			preItemTotal: {
				handler(self, args, meta) {
					tearItem.calculateHookPreItemTotal.handler(self, args, meta);
					const bonusHSP = ((meta.miscDebug.tearItemBonusMana ?? 0) * ITEMS_BY_NAME.whisperingCirclet?.itemCalculations.BonusHSPCalc.mFormulaParts[0]!.mCoefficient) / 100;
					args.itemPassivesStats.healShieldPower += bonusHSP;
					meta.calculatedVariables.whisperingDiademAwe = bonusHSP;
				},
			},
		},
		variables: defineVariables({
			meta: {
				BonusHSPCalc: {
					roundReplaced: true,
				},
			},
			uninteresting: tearItem.uninterestingVariables,
		}),
	},
	[ITEM_NAME_TO_ID.diademOfSongs]: {
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemBaseStats }, { calculatedVariables }) {
					if (!self.hasMana.value) {
						return;
					}
					const bonusHSP = ((itemPassivesStats.mana + itemBaseStats.mana) * ITEMS_BY_NAME.diademOfSongs?.itemCalculations.BonusHSPCalc.mFormulaParts[0]!.mCoefficient) / 100;
					itemPassivesStats.healShieldPower += bonusHSP;
					calculatedVariables.whisperingDiademAwe = bonusHSP;
				},
			},
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				BonusHSPCalc: {
					roundReplaced: true,
				},
				ManaToHeal: {
					type: VariableType.heal,
					roundReplaced: true,
				},
			},
			uninteresting: ['f1', 'AllyCombatDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.archangelsStaff]: {
		...tearItem.specific,
		calculateHooks: {
			preItemTotal: tearItem.calculateHookPreItemTotal,
			preBonus: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { calculatedVariables, miscDebug }) {
					calculatedVariables.archangelSeraphManaToAp = ITEMS_BY_NAME.archangelsStaff?.dataValues.APFromMana;
					const bonusAP = (miscDebug.tearItemBonusMana ?? 0) * calculatedVariables.archangelSeraphManaToAp;
					calculatedVariables.apMultipliersBase += bonusAP;
					itemPassivesStats.abilityPower += bonusAP;
					itemTotalStats.abilityPower += bonusAP;
					calculatedVariables.archangelSeraphAwe = bonusAP;
				},
			},
		},
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate(self) {
				const { APFromMana } = ITEMS_BY_NAME.archangelsStaff?.dataValues ?? {};

				return {
					/** ap gained from passive */
					f2: {
						value: self.stats.value.variables.archangelSeraphAwe ?? self.stats.value.bonus.mana * APFromMana,
						calculatesFrom: [
							{
								stat: 'mana',
								type: 'bonus',
								isPercentage: true,
								value: APFromMana,
							},
						],
					},
				};
			},
			meta: {
				f2: {
					displayedName: 'APFromMana',
				},
			},
			uninteresting: ['APFromMana', ...tearItem.uninterestingVariables],
		}),
	},
	[ITEM_NAME_TO_ID.seraphsEmbrace]: {
		calculateHooks: {
			preBonus: {
				handler(self, { itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
					if (!self.hasMana.value) {
						return;
					}
					calculatedVariables.archangelSeraphManaToAp = ITEMS_BY_NAME.seraphsEmbrace?.dataValues.APFromMana;
					calculatedVariables.archangelSeraphAwe = itemTotalStats.mana * calculatedVariables.archangelSeraphManaToAp;
					calculatedVariables.apMultipliersBase += calculatedVariables.archangelSeraphAwe;
					itemPassivesStats.abilityPower += calculatedVariables.archangelSeraphAwe;
					itemTotalStats.abilityPower += calculatedVariables.archangelSeraphAwe;
				},
			},
		},
		variables: defineVariables({
			known: {
				f5: [],
				BonusAPCalc: [],
			},
			calculate(self) {
				const bonusAP = itemVariableValue('BonusAPCalc', {
					item: ITEMS_BY_NAME.seraphsEmbrace,
					damageSource: self,
				});

				return {
					/** damage shielded */
					f5: {
						value: 0,
					},
					/** ap gained from passive */
					BonusAPCalc:
						self.stats.value.variables.archangelSeraphAwe === undefined
							? bonusAP
							: {
									value: self.stats.value.bonus.mana * ITEMS_BY_NAME.seraphsEmbrace?.dataValues.APFromMana,
									calculatesFrom: bonusAP.calculatesFrom,
								},
				};
			},
			meta: {
				ShieldValue: {
					type: VariableType.shield,
					roundReplaced: 0,
				},
			},
			uninteresting: ['f5', 'ShieldDuration', 'HealthThreshold'],
		}),
	},
	[ITEM_NAME_TO_ID.manamune]: {
		...tearItem.specific,
		calculateHooks: {
			preItemTotal: tearItem.calculateHookPreItemTotal,
			preBonus: {
				handler(self, { itemPassivesStats, itemTotalStats, baseOnLevelStats }, { calculatedVariables, miscDebug }) {
					if (!self.hasMana.value) {
						return;
					}

					calculatedVariables.manaMuraManaToAd = ITEMS_BY_NAME.manamune?.itemCalculations.BonusADFromMana.mFormulaParts[0]!.mCoefficient;
					const bonusAD = ((miscDebug.tearItemBonusMana ?? 0) + baseOnLevelStats.mana) * ITEMS_BY_NAME.manamune?.itemCalculations.BonusADFromMana.mFormulaParts[0]!.mCoefficient;
					itemPassivesStats.attackDamage += bonusAD;
					itemTotalStats.attackDamage += bonusAD;
					calculatedVariables.manaMuraAwe = bonusAD;
				},
			},
		},
		variables: defineVariables({
			known: {
				BonusADFromMana: [],
			},
			calculate(self) {
				const bonusAD = itemVariableValue('BonusADFromMana', {
					item: ITEMS_BY_NAME.manamune,
					damageSource: self,
				});

				return {
					/** ad gained from passive */
					BonusADFromMana:
						self.stats.value.variables.manaMuraAwe === undefined
							? bonusAD
							: {
									value: self.stats.value.total.mana * ITEMS_BY_NAME.manamune?.itemCalculations.BonusADFromMana.mFormulaParts[0]!.mCoefficient,
									calculatesFrom: bonusAD.calculatesFrom,
								},
				};
			},
			uninteresting: tearItem.uninterestingVariables,
		}),
	},
	[ITEM_NAME_TO_ID.muramana]: {
		calculateHooks: {
			preBonus: {
				handler(self, { itemPassivesStats, itemTotalStats, baseOnLevelStats }, { calculatedVariables }) {
					if (!self.hasMana.value) {
						return;
					}

					calculatedVariables.manaMuraManaToAd = ITEMS_BY_NAME.muramana?.itemCalculations.BonusADFromMana.mFormulaParts[0]!.mCoefficient;
					calculatedVariables.manaMuraAwe = (itemTotalStats.mana + baseOnLevelStats.mana) * ITEMS_BY_NAME.muramana?.itemCalculations.BonusADFromMana.mFormulaParts[0]!.mCoefficient;
					itemPassivesStats.attackDamage += calculatedVariables.manaMuraAwe;
					itemTotalStats.attackDamage += calculatedVariables.manaMuraAwe;
				},
			},
		},
		variables: defineVariables({
			known: {
				BonusADFromMana: [],
				lolcalcChampRange: [],
				f1: [],
			},
			calculate(self) {
				const bonusAD = itemVariableValue('BonusADFromMana', {
					item: ITEMS_BY_NAME.muramana,
					damageSource: self,
				});

				return {
					BonusADFromMana:
						self.stats.value.variables.manaMuraAwe === undefined
							? bonusAD
							: {
									value: self.stats.value.variables.manaMuraAwe,
									calculatesFrom: bonusAD.calculatesFrom,
								},
					/** passive damaging abilities bonus damage */
					lolcalcChampRange: [
						itemVariableValue('MeleeItemCalcValue', {
							item: ITEMS_BY_NAME.muramana,
							damageSource: self,
							isRanged: false,
						}),
						itemVariableValue('RangedItemCalcValue', {
							item: ITEMS_BY_NAME.muramana,
							damageSource: self,
							isRanged: true,
						}),
					],
					f1: {
						value: 0,
					},
				};
			},
			meta: {
				OnHitDamage: {
					type: VariableType.physical,
				},
				lolcalcChampRange: {
					type: VariableType.physical,
					displayedName: 'AdditionalAbilityDamage',
				},
			},
			uninteresting: ['f1'],
		}),
		basicAttackVars(self, { onHit }) {
			if (!self.hasMana.value) {
				return;
			}

			const onHitDamage = itemVariableValue('OnHitDamage' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['muramana']>, {
				item: ITEMS_BY_NAME.muramana,
				damageSource: self,
			});

			if (typeof onHitDamage.value === 'number') {
				onHit.push({ type: VariableType.physical, value: onHitDamage.value });
			} else {
				console.warn('[ITEM_SPECIFICS muramana] failed to calculate OnHitDamage', onHitDamage);
			}
		},
	},
	[ITEM_NAME_TO_ID.wintersApproach]: {
		...tearItem.specific,
		calculateHooks: {
			preItemTotal: {
				handler(self, args, meta) {
					meta.calculatedVariables.approachFimbulManaToHp = ITEMS_BY_NAME.wintersApproach?.itemCalculations.BonusHPFromMana.mFormulaParts[0]!.mCoefficient;
					tearItem.calculateHookPreItemTotal.handler(self, args, meta);
					const bonusHP = (meta.miscDebug.tearItemBonusMana ?? 0) * meta.calculatedVariables.approachFimbulManaToHp;
					args.itemPassivesStats.hp += bonusHP;
					meta.calculatedVariables.approachFimbulAwe = bonusHP;
				},
			},
		},
		variables: defineVariables({
			known: {
				BonusHPFromMana: [],
			},
			calculate(self) {
				const bonusHP = itemVariableValue('BonusHPFromMana', {
					item: ITEMS_BY_NAME.wintersApproach,
					damageSource: self,
				});

				return {
					BonusHPFromMana:
						self.stats.value.variables.approachFimbulAwe === undefined
							? bonusHP
							: {
									value: self.stats.value.variables.approachFimbulAwe,
									calculatesFrom: bonusHP.calculatesFrom,
								},
				};
			},
			uninteresting: tearItem.uninterestingVariables,
		}),
	},
	[ITEM_NAME_TO_ID.fimbulwinter]: {
		internalDataProperties: ['enemiesNearby'],
		setupData(self) {
			self.internalItemData.value.enemiesNearby = clamp(0, self.internalItemData.value.enemiesNearby ?? 0, 1);
			return { enemiesNearby: 0 };
		},
		imgActive(internalData: { enemiesNearby: number }) {
			return internalData.enemiesNearby;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemBaseStats }, { calculatedVariables }) {
					if (!self.hasMana.value) {
						return;
					}

					calculatedVariables.approachFimbulManaToHp = ITEMS_BY_NAME.fimbulwinter?.itemCalculations.BonusHPFromMana.mFormulaParts[0]!.mCoefficient;
					const bonusHP = (itemBaseStats.mana + itemPassivesStats.mana) * calculatedVariables.approachFimbulManaToHp;
					itemPassivesStats.hp += bonusHP;
					calculatedVariables.approachFimbulAwe = bonusHP;
				},
			},
		},
		variables: defineVariables({
			known: {
				BonusHPFromMana: [],
				ShieldBase: [ITEMS_BY_NAME.fimbulwinter?.itemCalculations.ShieldBase.mFormulaParts[0]!.mNumber],
				f2: [],
				ComputedShield: [],
			},
			calculate(self) {
				const bonusHP = itemVariableValue('BonusHPFromMana', {
					item: ITEMS_BY_NAME.fimbulwinter,
					damageSource: self,
				});

				return {
					BonusHPFromMana:
						self.stats.value.variables.approachFimbulAwe === undefined
							? bonusHP
							: {
									value: self.stats.value.variables.approachFimbulAwe,
									calculatesFrom: bonusHP.calculatesFrom,
								},
					ShieldBase: {
						value: ITEMS_BY_NAME.fimbulwinter?.itemCalculations.ShieldBase.mFormulaParts[0]!.mNumber,
					},
					f2: {
						value: 0,
					},
					ComputedShield: {
						value: self.hasMana.value
							? (ITEMS_BY_NAME.fimbulwinter?.itemCalculations.ShieldBase.mFormulaParts[0]!.mNumber + self.currentAbilityResource.value * ITEMS_BY_NAME.fimbulwinter?.dataValues.CurrentManaShieldRatio) *
								(1 + (self.internalItemData.value.enemiesNearby ? ITEMS_BY_NAME.fimbulwinter?.dataValues.Multiplier : 0))
							: 0,
					},
				};
			},
			meta: {
				ShieldBase: {
					type: VariableType.shield,
				},
				ComputedShield: {
					isCustom: true,
					type: VariableType.shield,
				},
			},
			uninteresting: ['f2', 'CurrentManaShieldRatio', 'ShieldDuration', 'Multiplier', 'ShieldBase'],
		}),
	},
	[ITEM_NAME_TO_ID.trinity]: {
		internalDataProperties: ['quicken'],
		setupData(self) {
			self.internalItemData.value.quicken = clamp(0, self.internalItemData.value.quicken ?? 0, 1);
			return { quicken: 0 };
		},
		imgActive(internalData: { quicken: number }) {
			return internalData.quicken;
		},
		variables: defineVariables({
			known: {
				f4: [],
			},
			calculate() {
				return {
					f4: { value: 0 },
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['f4', 'MoveSpeedBonus', 'MSDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'trinity'>).quicken) {
						calculatedVariables.trinityForceMoveSpeed = ITEMS_BY_NAME.trinity?.dataValues.MoveSpeedBonus;
						itemPassivesStats.moveSpeed += calculatedVariables.trinityForceMoveSpeed;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.blackCleaver]: {
		MAX_STACKS: 5,
		internalDataProperties: ['carve', 'fervor'],
		setupData(self) {
			self.internalItemData.value.carve = Math.max(0, Math.min(ITEM_SPECIFICS[ITEM_NAME_TO_ID.blackCleaver].MAX_STACKS, self.internalItemData.value.carve ?? 0));
			self.internalItemData.value.fervor = clamp(0, self.internalItemData.value.fervor ?? 0, 1);
			return { carve: 0, fervor: 0 };
		},
		imgActive(internalData: { fervor: number }) {
			return internalData.fervor;
		},
		imgTextLabel: 'Carve stacks',
		imgText(self) {
			return self.internalItemData.value.carve;
		},
		variables: defineVariables({
			known: {
				Shred: [],
				ArmorShredded: [],
			},
			calculate(self, target): { Shred: IVariableValueResult; ArmorShredded: IVariableValueResult } {
				return {
					Shred: {
						value: self.effectsOntoTargetVars.value.blackCleaverCarveShred ?? 0,
					},
					ArmorShredded: {
						value: target?.stats.value.effectVars.blackCleaverArmorReduced ?? 0,
					},
				};
			},
			meta: {
				Shred: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				ArmorShredded: {
					isCustom: true,
				},
			},
			uninteresting: ['ShredPerStack', 'DebuffDuration', 'MaxStacks', 'MoveSpeedDuration'],
		}),
		effectOntoTargetVars(self, vars) {
			vars.blackCleaverCarveShred = (self.internalItemData.value as IInternalItemDataOf<'blackCleaver'>).carve * ITEMS_BY_NAME.blackCleaver?.dataValues.ShredPerStack;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'blackCleaver'>).fervor) {
						calculatedVariables.blackCleaverMoveSpeed = ITEMS_BY_NAME.blackCleaver?.dataValues.MoveSpeedBonus;
						itemPassivesStats.moveSpeed += calculatedVariables.blackCleaverMoveSpeed;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.celestialOpposition]: {
		internalDataProperties: ['mbReduction', 'mbSlow'],
		setupData(self) {
			self.internalItemData.value.mbReduction = clamp(0, self.internalItemData.value.mbReduction ?? 0, 1);
			self.internalItemData.value.mbSlow = clamp(0, self.internalItemData.value.mbSlow ?? 0, 1);
			return { mbReduction: 0, mbSlow: 0 };
		},
		imgActive(internalData: { mbReduction: number; mbSlow: number }) {
			return [internalData.mbReduction, internalData.mbSlow];
		},
		variables: defineVariables({
			known: {
				f3: [],
				f5: [],
				f6: [ITEMS_BY_NAME.celestialOpposition?.dataValues.StealthWardCap],
			},
			calculate() {
				return {
					f3: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.celestialOpposition?.dataValues.StealthWardCap },
				};
			},
			meta: {},
			uninteresting: ['f3', 'f5', 'f6', 'MeleeShieldDRPercentage', 'RangedShieldDRPercentage', 'ShieldLingerAfterInitiallyPopped', 'SlowAmount', 'SlowDuration', 'StealthWardCap'],
		}),
		damageIOVars(self, vars) {
			if ((self.internalItemData.value as IInternalItemDataOf<'celestialOpposition'>).mbReduction) {
				vars.taken.reductionMult.all *= 1 - (self.stats.value.isRanged ? ITEMS_BY_NAME.celestialOpposition?.dataValues.RangedShieldDRPercentage : ITEMS_BY_NAME.celestialOpposition?.dataValues.MeleeShieldDRPercentage);
			}
		},
	},
	[ITEM_NAME_TO_ID.phage]: {
		internalDataProperties: ['rage'],
		setupData(self) {
			self.internalItemData.value.rage = clamp(0, self.internalItemData.value.rage ?? 0, 1);
			return { rage: 0 };
		},
		imgActive(internalData: { rage: number }) {
			return internalData.rage;
		},
		variables: defineVariables({
			uninteresting: ['MoveSpeedDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'phage'>).rage) {
						const moveSpeed = itemVariableValue('MSBonusSplit', {
							item: ITEMS_BY_NAME.phage,
							isRanged: isRanged ?? false,
						});
						if (typeof moveSpeed.value === 'number') {
							calculatedVariables.phageMoveSpeed = moveSpeed.value;
							itemPassivesStats.moveSpeed += calculatedVariables.phageMoveSpeed;
						} else {
							console.warn('[ITEM_SPECIFICS phage] failed to calculate move speed', moveSpeed);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.shurelya]: {
		internalDataProperties: ['iSpeech'],
		setupData(self) {
			self.internalItemData.value.iSpeech = clamp(0, self.internalItemData.value.iSpeech ?? 0, 1);
			return { iSpeech: 0 };
		},
		imgActive(internalData: { iSpeech: number }) {
			return internalData.iSpeech;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, _args, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'shurelya'>).iSpeech) {
						calculatedVariables.totalBonusPercentMoveSpeed += ITEMS_BY_NAME.shurelya?.dataValues.ActiveMoveSpeed;
					}
				},
			},
		},
		variables: defineVariables({
			uninteresting: ['ActiveMoveSpeed', 'BuffDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.ardentCenser]: {
		internalDataProperties: ['sanctify'],
		setupData(self) {
			self.internalItemData.value.sanctify = clamp(0, self.internalItemData.value.sanctify ?? 0, 1);
			return { sanctify: 0 };
		},
		imgActive(internalData: { sanctify: number }) {
			return internalData.sanctify;
		},
		variables: defineVariables({
			known: {
				f3: [],
			},
			calculate() {
				return {
					f3: { value: 0 },
				};
			},
			meta: {
				OnHitMin: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f3', 'Duration', 'AttackSpeedMin'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'ardentCenser'>).sanctify) {
						ITEM_SPECIFICS[ITEM_NAME_TO_ID.ardentCenser].calculatePassive(itemPassivesStats);
					}
				},
			},
		},
		calculatePassive(itemPassivesStats: IStatsCalculationResult['itemPassive']) {
			itemPassivesStats.bonusAttackSpeedPercent += ITEMS_BY_NAME.ardentCenser?.dataValues.AttackSpeedMin;
		},
		basicAttackVars(self, { onHit }) {
			if ((self.internalItemData.value as IInternalItemDataOf<'ardentCenser'>).sanctify) {
				onHit.push({ type: VariableType.magic, value: ITEMS_BY_NAME.ardentCenser?.dataValues.OnHitMin });
			}
		},
	},
	[ITEM_NAME_TO_ID.staffOfFlowingWater]: {
		internalDataProperties: ['rapids'],
		setupData(self) {
			self.internalItemData.value.rapids = clamp(0, self.internalItemData.value.rapids ?? 0, 1);
			return { rapids: 0 };
		},
		imgActive(internalData: { rapids: number }) {
			return internalData.rapids;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { effectStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'staffOfFlowingWater'>).rapids) {
						ITEM_SPECIFICS[ITEM_NAME_TO_ID.staffOfFlowingWater].calculatePassive(effectStats, calculatedVariables);
					}
				},
			},
		},
		calculatePassive(effectStats: IStatsCalculationResult['effect'], calculatedVariables: IStatsCalculationResult['variables']) {
			const { AHMod, APMod } = ITEMS_BY_NAME.staffOfFlowingWater?.dataValues ?? {};
			effectStats.abilityHaste += AHMod;
			effectStats.abilityPower += APMod;
			calculatedVariables.apMultipliersBase += APMod;
		},
	},
	[ITEM_NAME_TO_ID.bandlepipes]: {
		FANFARE_MOVE_SPEED: itemVariableValue('MoveSpeed', { item: ITEMS_BY_NAME.bandlepipes }).value as number,
		internalDataProperties: ['fanfare'],
		setupData(self) {
			self.internalItemData.value.fanfare = clamp(0, self.internalItemData.value.fanfare ?? 0, 1);
			return { fanfare: 0 };
		},
		imgActive(internalData: { fanfare: number }) {
			return internalData.fanfare;
		},
		variables: defineVariables({
			uninteresting: ['BuffDuration', 'MoveSpeed', 'AuraAttackSpeed'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'bandlepipes'>).fanfare) {
						return;
					}

					itemPassivesStats.moveSpeed += ITEM_SPECIFICS[ITEM_NAME_TO_ID.bandlepipes].FANFARE_MOVE_SPEED;

					const attackSpeed = itemVariableValue('AuraAttackSpeed', {
						item: ITEMS_BY_NAME.bandlepipes,
						isRanged: isRanged ?? true,
					});
					if (typeof attackSpeed.value === 'number') {
						itemPassivesStats.bonusAttackSpeedPercent += attackSpeed.value;
					} else {
						console.warn('[ITEM_SPECIFICS Bandlepipes] failed to calculate bonus attack speed');
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.protoplasmHarness]: {
		internalDataProperties: ['pHLifeline'],
		setupData(self) {
			self.internalItemData.value.pHLifeline = clamp(0, self.internalItemData.value.pHLifeline ?? 0, 1);
			return { pHLifeline: 0 };
		},
		imgActive(internalData: { pHLifeline: number }) {
			return internalData.pHLifeline;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				TotalHealthRegen: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['f1', 'LowHealthThreshold', 'Duration', 'SizeIncrease', 'MSAmount', 'TenacityAmount'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'protoplasmHarness'>).pHLifeline) {
						const { MSAmount, TenacityAmount } = ITEMS_BY_NAME.protoplasmHarness?.dataValues ?? {};
						itemPassivesStats.tenacity = addMultiplicative(itemPassivesStats.tenacity, TenacityAmount);
						calculatedVariables.totalBonusPercentMoveSpeed += MSAmount;

						const maxHp = itemVariableValue('MaxHealthGain', {
							item: ITEMS_BY_NAME.protoplasmHarness,
							damageSource: { level: { value: self.level.value } } as DamageSource,
						});
						if (typeof maxHp.value === 'number') {
							itemPassivesStats.hp += maxHp.value;
						} else {
							console.warn('[ITEM_SPECIFICS protoplasm harness] failed to calculate max hp gain', maxHp);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.frozenHeart]: {
		internalDataProperties: ['wCaress'],
		setupData(self) {
			self.internalItemData.value.wCaress = clamp(0, self.internalItemData.value.wCaress ?? 0, 1);
			return { wCaress: 0 };
		},
		imgActive(internalData: { wCaress: number }) {
			return internalData.wCaress;
		},
		variables: defineVariables({
			uninteresting: ['ASPDSlow'],
		}),
	},
	[ITEM_NAME_TO_ID.serpentsFang]: {
		internalDataProperties: ['sVenom'],
		setupData(self) {
			self.internalItemData.value.sVenom = clamp(0, self.internalItemData.value.sVenom ?? 0, 1);
			return { sVenom: 0 };
		},
		imgActive(internalData: { sVenom: number }) {
			return internalData.sVenom;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			uninteresting: ['f1', 'DebuffDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.rylaisScepter]: {
		internalDataProperties: ['rimefrost'],
		setupData(self) {
			self.internalItemData.value.rimefrost = clamp(0, self.internalItemData.value.rimefrost ?? 0, 1);
			return { rimefrost: 0 };
		},
		imgActive(internalData: { rimefrost: number }) {
			return internalData.rimefrost;
		},
		variables: defineVariables({
			meta: {
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.fiendhunterBolts]: {
		internalDataProperties: ['oBarrage'],
		setupData(self) {
			self.internalItemData.value.oBarrage = clamp(0, self.internalItemData.value.oBarrage ?? 0, 1);
			return { oBarrage: 0 };
		},
		imgActive(internalData: { oBarrage: number }) {
			return internalData.oBarrage;
		},
		variables: defineVariables({
			known: {
				CritStrikeTrueDamage: [],
			},
			calculate(self) {
				return {
					CritStrikeTrueDamage: {
						value: self.stats.value.total.attackDamage * self.stats.value.total.critDamageMultiplier * ITEMS_BY_NAME.fiendhunterBolts?.dataValues.BonusTrueDamage,
					},
				};
			},
			meta: {
				CritStrikeTrueDamage: {
					type: VariableType.true,
					isCustom: true,
				},
			},
			uninteresting: ['UltimateHaste', 'NumberOfAttacks', 'Duration', 'BonusAS', 'CritModifier', 'BonusTrueDamage'],
		}),
		basicAttackVars(self, vars) {
			if ((self.internalItemData.value as IInternalItemDataOf<'fiendhunterBolts'>).oBarrage) {
				vars.normalForcedCritMultiplier = (vars.normalForcedCritMultiplier ?? 1) * ITEMS_BY_NAME.fiendhunterBolts?.dataValues.CritModifier;
				vars.critBonusTrueDamage.push({
					value: self.stats.value.total.attackDamage * self.stats.value.total.critDamageMultiplier * ITEMS_BY_NAME.fiendhunterBolts?.dataValues.BonusTrueDamage,
					modifyMeta: { source: 'item' },
				});
			}
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'fiendhunterBolts'>).oBarrage) {
						itemPassivesStats.bonusAttackSpeedPercent += ITEMS_BY_NAME.fiendhunterBolts?.dataValues.BonusAS;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.abyssalMask]: {
		internalDataProperties: ['unmake'],
		setupData(self) {
			self.internalItemData.value.unmake = clamp(0, self.internalItemData.value.unmake ?? 0, 1);
			return { unmake: 0 };
		},
		imgActive(internalData: { unmake: number }) {
			return internalData.unmake;
		},
	},
	[ITEM_NAME_TO_ID.horizonFocus]: {
		internalDataProperties: ['hypershot'],
		setupData(self) {
			self.internalItemData.value.hypershot = clamp(0, self.internalItemData.value.hypershot ?? 0, 1);
			return { hypershot: 0 };
		},
		imgActive(internalData: { hypershot: number }) {
			return internalData.hypershot;
		},
		variables: defineVariables({
			uninteresting: ['SnipeRange', 'BuffDuration', 'DamageAmp', 'VisionRadius', 'SecondaryBuffDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.actualizer]: {
		internalDataProperties: ['empowered'],
		setupData(self) {
			self.internalItemData.value.empowered = clamp(0, self.internalItemData.value.empowered ?? 0, 1);
			return { empowered: 0 };
		},
		imgActive(internalData: { empowered: number }, self: DamageSource) {
			return self.hasMana.value && internalData.empowered;
		},
		variables: defineVariables({
			meta: {
				ManaCalc: {
					isPercentage: true,
				},
			},
			uninteresting: ['Duration', 'ManaCostIncrease', 'CooldownTick'],
		}),
		calculateHooks: {
			postTotal: {
				handler(self, { bonusStats }, { calculatedVariables }) {
					if (self.hasMana.value && (self.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered) {
						const bonusPercent = itemVariableValue('ManaCalc', {
							item: ITEMS_BY_NAME.actualizer,
							damageSource: { stats: { value: { bonus: bonusStats } } } as DamageSource,
						});
						if (typeof bonusPercent.value === 'number') {
							calculatedVariables.actualizerBuffPercent = bonusPercent.value;
							calculatedVariables.healShieldMults.outgoing.heal = combineCompounding(calculatedVariables.healShieldMults.outgoing.heal, bonusPercent.value);
							calculatedVariables.healShieldMults.outgoing.shield = combineCompounding(calculatedVariables.healShieldMults.outgoing.shield, bonusPercent.value);
						} else {
							console.warn('[ITEM_SPECIFICS actualizer] failed to calculate buff bonus percent', bonusPercent);
						}
					}
				},
				priority: HOOK_PRIORITIES.postTotal[ITEM_NAME_TO_ID.actualizer],
			},
		},
		damageIOVars(self, vars) {
			if (self.stats.value.variables.actualizerBuffPercent) {
				vars.tracking.actualizerBuffPercent = self.stats.value.variables.actualizerBuffPercent;
				vars.dealt.additiveAmp.abilityAndPassive += vars.tracking.actualizerBuffPercent;
				vars.dealt.additiveAmp.itemActive += vars.tracking.actualizerBuffPercent;
			}
		},
	},
	[ITEM_NAME_TO_ID.hexoptics]: {
		MAX_RANGE: ITEMS_BY_NAME.hexoptics?.dataValues.MaxRange,
		internalDataProperties: ['magnification', 'arcaneAim'],
		setupData(self) {
			self.internalItemData.value.magnification = clamp(0, self.internalItemData.value.magnification ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.hexoptics].MAX_RANGE);
			self.internalItemData.value.arcaneAim = clamp(0, self.internalItemData.value.arcaneAim ?? 0, 1);
			return { magnification: 0, arcaneAim: 0 };
		},
		imgTextLabel: 'Magnification % damage increase',
		imgText(self) {
			const { hexopticsBonusDamagePercent } = self.damageIOVars.value.tracking;
			return hexopticsBonusDamagePercent && `${roundNumber(hexopticsBonusDamagePercent * 100, 1)}%`;
		},
		variables: defineVariables({
			known: {
				DamageAmp: [],
			},
			calculate(self) {
				return {
					DamageAmp: {
						value: self.damageIOVars.value.tracking.hexopticsBonusDamagePercent ?? 0,
					},
				};
			},
			meta: {
				DamageAmp: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['MaxDamageAmp', 'MaxRange', 'TakedownWindow', 'ExtraRange', 'Duration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					const { arcaneAim } = self.internalItemData.value as IInternalItemDataOf<'hexoptics'>;
					if (arcaneAim) {
						itemPassivesStats.attackRange += ITEMS_BY_NAME.hexoptics?.dataValues.ExtraRange;
					}
				},
			},
		},
		damageIOVars(self, vars) {
			const { magnification = 0 } = self.internalItemData.value as IInternalItemDataOf<'hexoptics'>;
			vars.tracking.hexopticsBonusDamagePercent = (magnification / ITEMS_BY_NAME.hexoptics?.dataValues.MaxRange) * ITEMS_BY_NAME.hexoptics?.dataValues.MaxDamageAmp;
			vars.dealt.physicalBasicAttackMult *= 1 + vars.tracking.hexopticsBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.youmuu]: {
		internalDataProperties: ['haunt', 'wStep'],
		setupData(self) {
			self.internalItemData.value.haunt = clamp(0, self.internalItemData.value.haunt ?? 0, 1);
			self.internalItemData.value.wStep = clamp(0, self.internalItemData.value.wStep ?? 0, 1);
			return { haunt: 0, wStep: 0 };
		},
		imgActive(internalData: { haunt: number; wStep: number }) {
			return [internalData.haunt, internalData.wStep];
		},
		variables: defineVariables({
			known: {
				lolcalcChampRange: [],
			},
			calculate() {
				const { MeleeItemCalcValueB, RangedItemCalcValueB } = ITEMS_BY_NAME.youmuu?.dataValues ?? {};
				return {
					lolcalcChampRange: {
						value: [MeleeItemCalcValueB, RangedItemCalcValueB],
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					isPercentage: true,
					displayedName: 'ActiveMoveSpeed',
				},
			},
			uninteresting: ['OOCMS', 'Duration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'youmuu'>).haunt) {
						const oocMS = itemVariableValue('OOCMS', {
							item: ITEMS_BY_NAME.youmuu,
							isRanged: isRanged ?? true,
						});

						if (typeof oocMS.value === 'number') {
							itemPassivesStats.moveSpeed += oocMS.value;
						} else {
							console.warn('[ITEM_SPECIFICS youmuu] failed to calculate ooc ms');
						}
					}

					if ((self.internalItemData.value as IInternalItemDataOf<'youmuu'>).wStep) {
						const { MeleeItemCalcValueB, RangedItemCalcValueB } = ITEMS_BY_NAME.youmuu?.dataValues ?? {};

						calculatedVariables.totalBonusPercentMoveSpeed += (isRanged === true ? RangedItemCalcValueB : MeleeItemCalcValueB) / 100;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.forceOfNature]: {
		internalDataProperties: ['steadfast'],
		setupData(self) {
			self.internalItemData.value.steadfast = clamp(0, self.internalItemData.value.steadfast ?? 0, 1);
			return { steadfast: 0 };
		},
		imgActive(internalData: { steadfast: number }) {
			return internalData.steadfast;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'forceOfNature'>).steadfast) {
						itemPassivesStats.magicResist += ITEMS_BY_NAME.forceOfNature?.dataValues.BonusMagicResist;
						calculatedVariables.totalBonusPercentMoveSpeed += ITEMS_BY_NAME.forceOfNature?.dataValues.MoveSpeed;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.deadMansPlate]: {
		MAX_STACKS: ITEMS_BY_NAME.deadMansPlate?.dataValues.MaxStacks,
		internalDataProperties: ['shipwrecker'],
		setupData(self) {
			self.internalItemData.value.shipwrecker = clamp(0, self.internalItemData.value.shipwrecker ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.deadMansPlate].MAX_STACKS);
			return { shipwrecker: 0 };
		},
		imgTextLabel: 'Shipwrecker stacks',
		imgText(self) {
			return (self.internalItemData.value as { shipwrecker: number }).shipwrecker;
		},
		variables: defineVariables({
			known: {
				DamageCalc: [],
			},
			calculate(self): {
				DamageCalc: IVariableValueResult;
			} {
				const { shipwrecker = 0 } = self.internalItemData.value;
				/* according to the [wiki](https://wiki.leagueoflegends.com/en-us/Dead_Man's_Plate) the ad ratio also scales with stacks reaching 100% base at 100 stacks */
				const baseRatio = shipwrecker / ITEM_SPECIFICS[ITEM_NAME_TO_ID.deadMansPlate].MAX_STACKS;

				const base = variableResolveFn(ITEMS_BY_NAME.deadMansPlate?.itemCalculations.MaxDamageCalc.mFormulaParts[0])?.(ITEMS_BY_NAME.deadMansPlate?.itemCalculations.MaxDamageCalc.mFormulaParts[0] as any, ITEMS_BY_NAME.deadMansPlate, {
					variableValueFn: itemVariableValue,
					variableValueParams: {
						item: ITEMS_BY_NAME.deadMansPlate,
					},
				})?.value;
				if (typeof base !== 'number') {
					console.warn(`[ITEM_SPECIFICS] dead man's plate failed to calculate base damage`);
				}

				const { BonusDamagePerStack } = ITEMS_BY_NAME.deadMansPlate?.dataValues ?? 0;

				return {
					DamageCalc: {
						value: (base as number) * baseRatio + BonusDamagePerStack * shipwrecker,
					},
				};
			},
			meta: {
				MaxDamageCalc: {
					type: VariableType.physical,
				},
				DamageCalc: {
					type: VariableType.physical,
					isCustom: true,
				},
			},
			uninteresting: ['MaxMovementSpeed', 'SlowResistTooltip'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					const { MaxStacks, MaxMovementSpeed } = ITEMS_BY_NAME.deadMansPlate?.dataValues ?? {};
					/* either the numbers in the game of the current stacks are wrong or the scaling isn't linear but it's not a priority at the moment so keeping it linear */
					calculatedVariables.deadMansMoveSpeed = (MaxMovementSpeed * (self.internalItemData.value as IInternalItemDataOf<'deadMansPlate'>).shipwrecker) / MaxStacks;
					itemPassivesStats.moveSpeed += calculatedVariables.deadMansMoveSpeed;
					itemPassivesStats.slowResist = addMultiplicative(itemPassivesStats.slowResist, ITEMS_BY_NAME.deadMansPlate?.dataValues.SlowResistTooltip);
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.bloodlettersCurse]: {
		MAX_STACKS: ITEMS_BY_NAME.bloodlettersCurse?.dataValues.MaxStacks,
		internalDataProperties: ['vDecay'],
		setupData(self) {
			self.internalItemData.value.vDecay = Math.max(0, Math.min(ITEM_SPECIFICS[ITEM_NAME_TO_ID.bloodlettersCurse].MAX_STACKS, self.internalItemData.value.vDecay ?? 0));
			return { vDecay: 0 };
		},
		imgTextLabel: 'Vile Decay stacks',
		imgText(self) {
			return self.internalItemData.value.vDecay;
		},
		variables: defineVariables({
			known: {
				Shred: [],
				MagicResistShredded: [],
			},
			calculate(self, target) {
				return {
					Shred: {
						value: self.effectsOntoTargetVars.value.bloodlettersVDecayShred ?? 0,
					},
					MagicResistShredded: {
						value: target?.stats.value.effectVars.bloodlettersMRReduced ?? 0,
					},
				};
			},
			meta: {
				Shred: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				MagicResistShredded: {
					isCustom: true,
				},
			},
			uninteresting: ['InternalCD', 'DebuffDuration', 'ShredPerStack', 'MaxStacks'],
		}),
		effectOntoTargetVars(self, vars) {
			vars.bloodlettersVDecayShred = (self.internalItemData.value as IInternalItemDataOf<'bloodlettersCurse'>).vDecay * ITEMS_BY_NAME.bloodlettersCurse?.dataValues.ShredPerStack;
		},
	},
	[ITEM_NAME_TO_ID.experimentalHexplate]: {
		internalDataProperties: ['overdrive'],
		setupData(self) {
			self.internalItemData.value.overdrive = clamp(0, self.internalItemData.value.overdrive ?? 0, 1);
			return { overdrive: 0 };
		},
		imgActive(internalData: { overdrive: number }) {
			return internalData.overdrive;
		},
		variables: defineVariables({
			uninteresting: ['UltimateHaste', 'HasteDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }, { calculatedVariables }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'experimentalHexplate'>).overdrive) {
						return;
					}

					const bonusAS = itemVariableValue('BonusAS', {
						item: ITEMS_BY_NAME.experimentalHexplate,
						isRanged: isRanged ?? true,
					});
					if (typeof bonusAS.value === 'number') {
						itemPassivesStats.bonusAttackSpeedPercent += bonusAS.value / 100;
					} else {
						console.warn('[ITEM_SPECIFICS experimental hexplate] failed to calculate bonus attack speed', bonusAS);
					}

					const bonusMS = itemVariableValue('BonusMS', {
						item: ITEMS_BY_NAME.experimentalHexplate,
						isRanged: isRanged ?? true,
					});
					if (typeof bonusMS.value === 'number') {
						calculatedVariables.totalBonusPercentMoveSpeed += bonusMS.value / 100;
					} else {
						console.warn('[ITEM_SPECIFICS experimental hexplate] failed to calculate bonus attack speed', bonusMS);
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.heartsteel]: {
		internalDataProperties: ['cConsumption'],
		setupData(self) {
			self.internalItemData.value.cConsumption = Math.max(0, self.internalItemData.value.cConsumption ?? 0);
			return { cConsumption: 0 };
		},
		imgTextLabel: 'Colosal Consumption health increase',
		imgText(self) {
			return (self.internalItemData.value as { cConsumption: number }).cConsumption;
		},
		variables: defineVariables({
			known: {
				f4: [],
				f5: [],
			},
			calculate(self) {
				const consumptionDamage = itemVariableValue('DamageProcCalc', {
					item: ITEMS_BY_NAME.heartsteel,
					damageSource: self,
				});
				return {
					f4: consumptionDamage,
					f5: {
						value: (consumptionDamage.value as number) * ITEMS_BY_NAME.heartsteel?.dataValues.DamageToMaxHealthRatio,
					},
				};
			},
			meta: {
				f4: {
					type: VariableType.physical,
					displayedName: 'ConsumptionDamage',
				},
				f5: {
					displayedName: 'ConsumptionHPGain',
				},
			},
			uninteresting: ['TotalDemolishTime', 'BaseDamage', 'MaxHPRatio', 'DamageToMaxHealthRatio', 'HealthSizeThreshold', 'SizeAmount', 'SizeCap'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, itemStatIncreases }) {
					const { cConsumption } = self.internalItemData.value as IInternalItemDataOf<'heartsteel'>;
					itemPassivesStats.hp += cConsumption ?? 0;

					itemStatIncreases[ITEM_NAME_TO_ID.heartsteel] ??= {};
					itemStatIncreases[ITEM_NAME_TO_ID.heartsteel]!.FlatHPPoolMod = (itemStatIncreases[ITEM_NAME_TO_ID.heartsteel]!.FlatHPPoolMod ?? 0) + cConsumption;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.guinsoo]: {
		MAX_STACKS: ITEMS_BY_NAME.guinsoo?.dataValues.MaxStacks,
		internalDataProperties: ['seething'],
		setupData(self) {
			self.internalItemData.value.seething = clamp(0, self.internalItemData.value.seething ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.guinsoo].MAX_STACKS);
			return { seething: 0 };
		},
		imgTextLabel: 'Seething Strikes stacks',
		imgText(self) {
			return (self.internalItemData.value as { seething: number }).seething;
		},
		variables: defineVariables({
			meta: {
				OnHitDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['AttackSpeedPerStack', 'BuffDuration', 'MaxStacks'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, baseStats }) {
					const { seething } = self.internalItemData.value;
					const bonusAttackSpeedPercent = seething * ITEMS_BY_NAME.guinsoo?.dataValues.AttackSpeedPerStack;
					itemPassivesStats.bonusAttackSpeedPercent += bonusAttackSpeedPercent;
					itemPassivesStats.attackSpeed += bonusAttackSpeedPercent * baseStats.attackSpeedRatio;
				},
				priority: HOOK_PRIORITIES.preItemTotal[ITEM_NAME_TO_ID.guinsoo],
			},
		},
	},
	[ITEM_NAME_TO_ID.terminus]: {
		MAX_STACKS: Math.round(ITEMS_BY_NAME.terminus?.dataValues.PenMax / ITEMS_BY_NAME.terminus?.dataValues.PenPerHit),
		internalDataProperties: ['jxtpL', 'jxtpD'],
		setupData(self) {
			self.internalItemData.value.jxtpL = clamp(0, self.internalItemData.value.jxtpL ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.terminus].MAX_STACKS);
			self.internalItemData.value.jxtpD = clamp(0, self.internalItemData.value.jxtpD ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.terminus].MAX_STACKS);
			return { jxtpL: 0, jxtpD: 0 };
		},
		imgTextLabel: 'Juxtaposition stacks (light | dark)',
		imgText(self, property?: 'jxtpL' | 'jxtpD') {
			const data = self.internalItemData.value as { jxtpL: number; jxtpD: number };
			return property ? data[property] : (data.jxtpD || data.jxtpL) && `${data.jxtpL} | ${data.jxtpD}`;
		},
		variables: defineVariables({
			known: {
				f1: [],
				TotalPen: [],
				TotalResists: [],
			},
			calculate(self) {
				return {
					f1: { value: 0 },
					TotalPen: { value: self.stats.value.variables.terminusPercentagePen ?? 0 },
					TotalResists: { value: self.stats.value.variables.terminusResists ?? 0 },
				};
			},
			meta: {
				OnHitDamage: {
					type: VariableType.magic,
				},
				TotalPen: {
					isCustom: true,
					resultsIsPercentage: true,
					resultsMultiplier: 100,
				},
				TotalResists: {
					isCustom: true,
				},
			},
			uninteresting: ['f1', 'ARMRMaxScaling', 'PenPerHit', 'PenMax', 'BuffDuration'],
		}),
		basicAttackVars(self, { onHit }) {
			const onHitDamage = itemVariableValue('OnHitDamage' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['terminus']>, {
				item: ITEMS_BY_NAME.terminus,
				damageSource: self,
			});
			if (typeof onHitDamage.value === 'number') {
				onHit.push({ type: VariableType.magic, value: onHitDamage.value });
			} else {
				console.warn('[ITEM_SPECIFICS terminus] failed to calculate OnHitDamage', onHitDamage);
			}
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					const { jxtpL, jxtpD } = self.internalItemData.value as IInternalItemDataOf<'terminus'>;
					const penPerStack = ITEMS_BY_NAME.terminus?.dataValues.PenPerHit;

					const totalPen = jxtpD * penPerStack;
					itemPassivesStats.percentArmorPen = addMultiplicative(itemPassivesStats.percentArmorPen, totalPen);
					itemPassivesStats.percentMagicPen = addMultiplicative(itemPassivesStats.percentMagicPen, totalPen);
					calculatedVariables.terminusPercentagePen = totalPen;

					const resistPerStack = itemVariableValue('ARMRPerHitScaling', {
						item: ITEMS_BY_NAME.terminus,
						damageSource: { level: { value: self.level.value } } as DamageSource,
					});
					if (typeof resistPerStack.value === 'number') {
						const totalResists = resistPerStack.value * jxtpL;
						itemPassivesStats.armor += totalResists;
						itemPassivesStats.magicResist += totalResists;
						calculatedVariables.terminusResists = totalResists;
					} else {
						console.warn('[ITEM_SPECIFICS terminus] failed to calculate resists per stack', resistPerStack);
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.cosmicDrive]: {
		internalDataProperties: ['spelldance'],
		setupData(self) {
			self.internalItemData.value.spelldance = clamp(0, self.internalItemData.value.spelldance ?? 0, 1);
			return { spelldance: 0 };
		},
		imgActive(internalData: { spelldance: number }) {
			return internalData.spelldance;
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'cosmicDrive'>).spelldance) {
						const moveSpeed = itemVariableValue('MovespeedAmount', {
							item: ITEMS_BY_NAME.cosmicDrive,
						});

						if (typeof moveSpeed.value === 'number') {
							itemPassivesStats.moveSpeed += moveSpeed.value;
						} else {
							console.warn('[ITEM_SPECIFICS cosmic drive] failed to calculate move speed', moveSpeed);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.endlessHunger]: {
		internalDataProperties: ['feast'],
		setupData(self) {
			self.internalItemData.value.feast = clamp(0, self.internalItemData.value.feast ?? 0, 1);
			return { feast: 0 };
		},
		imgActive(internalData: { feast: number }) {
			return internalData.feast;
		},
		variables: defineVariables({
			uninteresting: ['OmnivampDuration', 'OmnivampOnTakedown', 'TakedownWindow'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'endlessHunger'>).feast) {
						calculatedVariables.endlessOmnivamp = ITEMS_BY_NAME.endlessHunger?.dataValues.OmnivampOnTakedown;
						itemPassivesStats.omnivamp += calculatedVariables.endlessOmnivamp;
					}
				},
			},
			postTotal: {
				handler(_self, { isRanged, totalStats, bonusStats, itemPassivesStats, itemTotalStats }, { calculatedVariables, miscDebug }) {
					const hasteMultiplier = itemVariableValue('HasteFromAD', {
						item: ITEMS_BY_NAME.endlessHunger,
						isRanged: isRanged ?? true,
						damageSource: { stats: { value: { bonus: bonusStats } } } as DamageSource,
					});

					if (typeof hasteMultiplier.value === 'number') {
						miscDebug.endlessBonusAd = bonusStats.attackDamage;
						calculatedVariables.endlessHaste = hasteMultiplier.value;

						totalStats.abilityHaste += calculatedVariables.endlessHaste;
						bonusStats.abilityHaste += calculatedVariables.endlessHaste;
						itemPassivesStats.abilityHaste += calculatedVariables.endlessHaste;
						itemTotalStats.abilityHaste += calculatedVariables.endlessHaste;
					} else {
						console.warn('[ITEM_SPECIFICS endless hunger] failed to calculate haste multiplier', hasteMultiplier);
					}
				},
				priority: HOOK_PRIORITIES.postTotal[ITEM_NAME_TO_ID.endlessHunger],
			},
		},
	},
	[ITEM_NAME_TO_ID.hexdrinker]: {
		variables: defineVariables({
			meta: {
				MeleeRangedSplit: {
					displayedName: 'Shield',
				},
			},
			uninteresting: ['LowHealthThreshold', 'ShieldLifetime'],
		}),
	},
	[ITEM_NAME_TO_ID.mawOfMalmortius]: {
		internalDataProperties: ['mawLifeline'],
		setupData(self) {
			self.internalItemData.value.mawLifeline = clamp(0, self.internalItemData.value.mawLifeline ?? 0, 1);
			return { mawLifeline: 0 };
		},
		imgActive(internalData: { mawLifeline: number }) {
			return internalData.mawLifeline;
		},
		variables: defineVariables({
			known: {
				f4: [],
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					f4: { value: 0 },
					lolcalcChampRange: [
						itemVariableValue('MeleeItemCalcValue', {
							item: ITEMS_BY_NAME.mawOfMalmortius,
							damageSource: self,
							isRanged: false,
						}),
						itemVariableValue('RangedItemCalcValue', {
							item: ITEMS_BY_NAME.mawOfMalmortius,
							damageSource: self,
							isRanged: true,
						}),
					],
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'Shield',
				},
			},
			uninteresting: ['f4', 'LowHealthThreshold', 'ShieldDuration', 'BuffVamp'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'mawOfMalmortius'>).mawLifeline) {
						itemPassivesStats.omnivamp += ITEMS_BY_NAME.mawOfMalmortius.dataValues.BuffVamp;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.jakSho]: {
		internalDataProperties: ['vbResistance'],
		setupData(self) {
			self.internalItemData.value.vbResistance = clamp(0, self.internalItemData.value.vbResistance ?? 0, 1);
			return { vbResistance: 0 };
		},
		imgActive(internalData: { vbResistance: number }) {
			return internalData.vbResistance;
		},
		variables: defineVariables({
			known: {
				BonusArmor: [],
				BonusMagicResist: [],
			},
			calculate(self) {
				return {
					BonusArmor: {
						value: self.stats.value.variables.jakShoArmor ?? 0,
					},
					BonusMagicResist: {
						value: self.stats.value.variables.jakShoMagicResist ?? 0,
					},
				};
			},
			meta: {
				BonusArmor: {
					isCustom: true,
				},
				BonusMagicResist: {
					isCustom: true,
				},
			},
			uninteresting: ['MaxStacks', 'BonusResistPercentage'],
		}),
		calculateHooks: {
			onTotalPreMultipliers: {
				handler(self, { itemPassivesStats, itemTotalStats, bonusStats, totalMultipliersStats }, { calculatedVariables }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'jakSho'>).vbResistance) {
						return;
					}
					const resistPercentage = itemVariableValue('BonusResistPercentage', {
						item: ITEMS_BY_NAME.jakSho,
					});
					if (typeof resistPercentage.value === 'number') {
						calculatedVariables.jakShoBonusResistMultiplier = resistPercentage.value;
						calculatedVariables.jakShoArmor = bonusStats.armor * resistPercentage.value;
						calculatedVariables.jakShoMagicResist = bonusStats.magicResist * resistPercentage.value;
						itemPassivesStats.armor += calculatedVariables.jakShoArmor;
						itemPassivesStats.magicResist += calculatedVariables.jakShoMagicResist;
						itemTotalStats.armor += calculatedVariables.jakShoArmor;
						itemTotalStats.magicResist += calculatedVariables.jakShoMagicResist;
						totalMultipliersStats.armor += calculatedVariables.jakShoArmor;
						totalMultipliersStats.magicResist += calculatedVariables.jakShoMagicResist;
					} else {
						console.warn("[ITEM_SPECIFICS Jak'Sho] failed to calculate bonus resist percentage");
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.gluttonousGreaves]: gluttonousGreavesSpecific,
	[ITEM_NAME_TO_ID.immortalPath]: {
		...gluttonousGreavesSpecific,
		calculateHooks: {
			preItemTotal: gluttonousGreavesSpecific.calculateHooks.preItemTotal,
			postTotal: {
				handler(self, { totalStats }, { calculatedVariables }) {
					if (self.currentHealth.value < Math.ceil(totalStats.hp / 2)) {
						const value = ITEMS_BY_NAME.immortalPath?.dataValues.HealingMod;
						calculatedVariables.hpRegenMult += value;
						calculatedVariables.lifeStealOmnivampMult = combineRecursive(calculatedVariables.lifeStealOmnivampMult, value);
						calculatedVariables.healShieldMults.incoming.heal = combineCompounding(calculatedVariables.healShieldMults.incoming.heal, value);
						calculatedVariables.healShieldMults.incoming.shield = combineCompounding(calculatedVariables.healShieldMults.incoming.shield, value);
					}
				},
				priority: HOOK_PRIORITIES.postTotal[ITEM_NAME_TO_ID.immortalPath],
			},
		},
		damageIOVars(self, vars) {
			const maxHp = self.stats.value.total.hp;
			if (maxHp > 0 && self.currentHealth.value >= Math.ceil(maxHp / 2)) {
				vars.tracking.immortalPathBonusDamagePercent = ITEMS_BY_NAME.immortalPath?.dataValues.DamageMod;
				vars.dealt.additiveAmp.all += vars.tracking.immortalPathBonusDamagePercent;
			}
		},
	},
	[ITEM_NAME_TO_ID.rabadon]: {
		AP_MULTIPLIER: ITEMS_BY_NAME.rabadon?.dataValues.APAmp,
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate(self) {
				return {
					/** ap gained from passive */
					f1: {
						value: self.stats.value.variables.rabadonMagicalOpus ?? self.stats.value.variables.apMultipliersBase * ITEMS_BY_NAME.rabadon?.dataValues.APAmp,
					},
				};
			},
		}),
		calculateHooks: {
			postItemTotal: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
					const value = calculatedVariables.apMultipliersBase * ITEM_SPECIFICS[ITEM_NAME_TO_ID.rabadon].AP_MULTIPLIER;
					calculatedVariables.rabadonApMultiplier = ITEM_SPECIFICS[ITEM_NAME_TO_ID.rabadon].AP_MULTIPLIER;
					calculatedVariables.totalItemApMultipliers += ITEM_SPECIFICS[ITEM_NAME_TO_ID.rabadon].AP_MULTIPLIER;
					itemPassivesStats.abilityPower += value;
					itemTotalStats.abilityPower += value;
					calculatedVariables.rabadonMagicalOpus = value;
				},
				priority: HOOK_PRIORITIES.postItemTotal[ITEM_NAME_TO_ID.rabadon],
			},
			preBonus: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { calculatedVariables }) {
					const value = (calculatedVariables.apMultipliersBase - calculatedVariables.postItemTotalApMultipliersBase) * calculatedVariables.rabadonApMultiplier!;
					if (value) {
						calculatedVariables.rabadonMagicalOpus! += value;
						itemPassivesStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
					}
				},
				priority: HOOK_PRIORITIES.preBonus[ITEM_NAME_TO_ID.rabadon],
			},
			onTotalPreMultipliers: {
				handler(_self, { adaptiveForceMeta, itemPassivesStats, totalMultipliersStats, itemTotalStats }, { calculatedVariables }) {
					if (calculatedVariables.swiftmarchAdaptive && adaptiveForceMeta[0] === 'abilityPower') {
						const value = calculatedVariables.swiftmarchAdaptive * ITEM_SPECIFICS[ITEM_NAME_TO_ID.rabadon].AP_MULTIPLIER!;
						calculatedVariables.rabadonMagicalOpus! += value;
						itemPassivesStats.abilityPower += value;
						totalMultipliersStats.abilityPower += value;
						itemTotalStats.abilityPower += value;
					}
				},
				priority: HOOK_PRIORITIES.onTotalPreMultipliers[ITEM_NAME_TO_ID.rabadon],
			},
		},
	},
	[ITEM_NAME_TO_ID.knightsVow]: {
		variables: defineVariables({
			known: {
				f1: [],
				f3: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f3: { value: 0 },
				};
			},
		}),
	},
	[ITEM_NAME_TO_ID.doransShield]: {
		variables: {
			uninteresting: ['FlatHPRegenMod', 'RegenDuration', 'BonusDamageToMinions', 'RangeRegenMult'],
		},
	},
	[ITEM_NAME_TO_ID.lichBane]: {
		internalDataProperties: ['spActive'],
		setupData(self) {
			self.internalItemData.value.spActive = clamp(0, self.internalItemData.value.spActive ?? 0, 1);
			return { spActive: 0 };
		},
		imgActive(internalData: { spActive: number }) {
			return internalData.spActive;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'SpellBladeDuration', 'SheenASBuff'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats, baseStats }) {
					const { spActive } = self.internalItemData.value;
					const bonusAttackSpeedPercent = spActive * ITEMS_BY_NAME.lichBane?.dataValues.SheenASBuff;
					itemPassivesStats.bonusAttackSpeedPercent += bonusAttackSpeedPercent;
					itemPassivesStats.attackSpeed += bonusAttackSpeedPercent * baseStats.attackSpeedRatio;
				},
				priority: HOOK_PRIORITIES.preItemTotal[ITEM_NAME_TO_ID.guinsoo],
			},
		},
	},
	[ITEM_NAME_TO_ID.botrk]: {
		internalDataProperties: ['cShadows'],
		setupData(self) {
			self.internalItemData.value.cShadows = clamp(0, self.internalItemData.value.cShadows ?? 0, 1);
			return { cShadows: 0 };
		},
		imgActive(internalData: { cShadows: number }) {
			return internalData.cShadows;
		},
		variables: defineVariables({
			known: {
				f4: [],
				lolcalcChampRange: [],
				CurrentHealthDamage: [],
			},
			calculate(_self, target) {
				const { MeleeValue, RangedValue } = ITEMS_BY_NAME.botrk?.dataValues ?? {};
				const targetHealth = target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) : 0;

				return {
					f4: { value: 0 },
					lolcalcChampRange: {
						value: [MeleeValue, RangedValue],
					},
					CurrentHealthDamage: {
						value: [targetHealth * MeleeValue, targetHealth * RangedValue],
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					type: VariableType.physical,
					displayedName: 'CurrentHealthPercent',
					isPercentage: true,
					multiplier: 100,
				},
				CurrentHealthDamage: {
					type: VariableType.physical,
					isCustom: true,
				},
				MoveSpeedMod: {
					type: VariableType.affectedBySlowResist,
				},
				MoveSpeedDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['f4'],
		}),
		basicAttackVars(self, { onHit }, damageTarget) {
			if (!damageTarget) {
				return;
			}
			const multiplier = self.stats.value.isRanged ? ITEMS_BY_NAME.botrk?.dataValues.RangedValue : ITEMS_BY_NAME.botrk?.dataValues.MeleeValue;
			const targetHealth = Math.min(damageTarget.currentHealth.value, damageTarget.stats.value.total.hp);
			if (targetHealth > 0) {
				onHit.push({ type: VariableType.physical, value: targetHealth * multiplier });
			}
		},
	},
	[ITEM_NAME_TO_ID.overlordsBloodmail]: {
		internalDataProperties: ['retribution', 'tyranny'],
		setupData(self) {
			self.internalItemData.value.retribution = self.internalItemData.value.retribution ? Math.max(0, self.internalItemData.value.retribution) : undefined;
			self.internalItemData.value.tyranny = self.internalItemData.value.tyranny ? Math.max(0, self.internalItemData.value.tyranny) : undefined;
			return {
				retribution: 0 as number | undefined,
				tyranny: 0 as number | undefined,
			};
		},
		extraControls: {
			model: (self) =>
				computed({
					get() {
						return self.internalItemData.value.retribution || self.internalItemData.value.tyranny ? 1 : 0;
					},
					set(value) {
						if (value) {
							self.internalItemData.value.retribution = self.stats.value.variables.bloodmailRetribution;
							self.internalItemData.value.tyranny = self.stats.value.variables.bloodmailTyranny;
						} else {
							self.internalItemData.value.retribution = undefined;
							self.internalItemData.value.tyranny = undefined;
						}
					},
				}),
			refresh(self) {
				self.internalItemData.value.retribution = self.stats.value.variables.bloodmailRetribution;
				self.internalItemData.value.tyranny = self.stats.value.variables.bloodmailTyranny;
			},
			currentlySnapshot(_effectData, self) {
				return `Tyranny <scalead>%i:${STAT_ICON.attackDamage}% ${Math.round(self.internalItemData.value.tyranny ?? 0)}</scalead> | Retribution <scalead>%i:${STAT_ICON.attackDamage}% ${Math.round(self.internalItemData.value.retribution ?? 0)}</scalead>`;
			},
		} satisfies IEffectControlsProps<any>,
		imgTextLabel: 'Retribution ad increase',
		imgText(damageSource) {
			return damageSource.stats.value.variables.bloodmailRetribution ? Math.round(damageSource.stats.value.variables.bloodmailRetribution) : 0;
		},
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate(self) {
				return {
					f1: {
						value: self.stats.value.variables.bloodmailTyranny ?? self.stats.value.bonus.hp * ITEMS_BY_NAME.overlordsBloodmail?.dataValues.HPToADPercentage,
						calculatesFrom: [
							{
								stat: 'hp',
								value: ITEMS_BY_NAME.overlordsBloodmail?.dataValues.HPToADPercentage,
								isPercentage: true,
								type: 'bonus',
							},
						],
					},
					f2: {
						value: self.stats.value.variables.bloodmailRetribution ?? self.stats.value.bonus.attackDamage,
					},
				};
			},
			meta: {
				f1: {
					displayedName: 'BonusHPAD',
				},
				f2: {
					displayedName: 'MissingHPAD',
				},
				RemainingHealthThreshold: {
					isPercentage: true,
					multiplier: 100,
				},
			},
			uninteresting: ['HPToADPercentage', 'MissingHealthAD', 'RemainingHealthThreshold'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemBaseStats, itemPassivesStats }, { calculatedVariables, miscDebug }) {
					calculatedVariables.bloodmailTyrannyBonusHpToAd = ITEMS_BY_NAME.overlordsBloodmail?.dataValues.HPToADPercentage;
					const value = (itemBaseStats.hp + itemPassivesStats.hp) * calculatedVariables.bloodmailTyrannyBonusHpToAd;
					miscDebug.bloodmailBonusHp = itemBaseStats.hp + itemPassivesStats.hp;
					calculatedVariables.bloodmailTyranny = value;
					itemPassivesStats.attackDamage += value;

					const { tyranny, retribution } = self.internalItemData.value as IInternalItemDataOf<'overlordsBloodmail'>;
					calculatedVariables.additionalAdaptiveForceCheckAd += (tyranny ?? 0) + (retribution ?? 0);
					if (tyranny !== undefined) {
						calculatedVariables.additionalAdaptiveForceCheckAd -= calculatedVariables.bloodmailTyranny;
					}
				},
				priority: HOOK_PRIORITIES.preItemTotal[ITEM_NAME_TO_ID.overlordsBloodmail],
			},
			preBonus: {
				handler(_self, { runeShardStats, itemPassivesStats, itemTotalStats }, { calculatedVariables, miscDebug }) {
					if (runeShardStats.hp) {
						const value = runeShardStats.hp * ITEMS_BY_NAME.overlordsBloodmail?.dataValues.HPToADPercentage;
						miscDebug.bloodmailBonusHp! += runeShardStats.hp;
						calculatedVariables.bloodmailTyranny! += value;
						itemPassivesStats.attackDamage += value;
						itemTotalStats.attackDamage += value;
					}
				},
				priority: HOOK_PRIORITIES.preBonus[ITEM_NAME_TO_ID.overlordsBloodmail],
			},
			postTotal: {
				handler(self, { totalStats, bonusStats, championPassiveStats, totalMultipliersStats, itemPassivesStats, itemTotalStats, dragonStats, dragonStatMultipliers }, { calculatedVariables, miscDebug }) {
					if (championPassiveStats.hp) {
						let value = championPassiveStats.hp * ITEMS_BY_NAME.overlordsBloodmail?.dataValues.HPToADPercentage;
						miscDebug.bloodmailBonusHp! += championPassiveStats.hp;
						calculatedVariables.bloodmailTyranny! += value;
						if (dragonStatMultipliers.attackDamage) {
							const dragonMultiplierValue = value * dragonStatMultipliers.attackDamage;
							dragonStats.attackDamage = (dragonStats.attackDamage ?? 0) + dragonMultiplierValue;
							value += dragonMultiplierValue;
						}
						if (calculatedVariables.midQuestMultiplier) {
							const midQuestValue = value * calculatedVariables.midQuestMultiplier;
							calculatedVariables.midQuestAd = (calculatedVariables.midQuestAd ?? 0) + midQuestValue;
							value += midQuestValue;
						}
						itemPassivesStats.attackDamage += value;
						itemTotalStats.attackDamage += value;
						totalStats.attackDamage += value;
						bonusStats.attackDamage += value;
					}

					const retributionBaseTotal = totalStats.attackDamage - (dragonStats.attackDamage ?? 0) - calculatedVariables.bloodmailRetributionExcludedAd;

					const maxValueAt = itemVariableValue('RemainingHealthThreshold', {
						item: ITEMS_BY_NAME.overlordsBloodmail,
						damageSource: {} as DamageSource,
					});
					if (typeof maxValueAt?.value !== 'number') {
						console.error('[ITEM_SPECIFICS bloodmail] failed to calculate remaining health threshold', maxValueAt);
						return Number.NaN;
					}

					const currentHealthP = Math.min(1, self.currentHealth.value / Math.max(totalStats.hp, 1));

					calculatedVariables.bloodmailRetributionPercentage = ITEMS_BY_NAME.overlordsBloodmail?.dataValues.MissingHealthAD * Math.min(1, (1 - currentHealthP) / (1 - maxValueAt.value));
					calculatedVariables.bloodmailRetribution = retributionBaseTotal * calculatedVariables.bloodmailRetributionPercentage;

					itemPassivesStats.attackDamage += calculatedVariables.bloodmailRetribution;
					itemTotalStats.attackDamage += calculatedVariables.bloodmailRetribution;
					totalMultipliersStats.attackDamage += calculatedVariables.bloodmailRetribution;
					bonusStats.attackDamage += calculatedVariables.bloodmailRetribution;
					totalStats.attackDamage += calculatedVariables.bloodmailRetribution;
				},
				priority: HOOK_PRIORITIES.postTotal[ITEM_NAME_TO_ID.overlordsBloodmail],
			},
		},
	},
	[ITEM_NAME_TO_ID.steraksGage]: {
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemPassivesStats, baseOnLevelStats }, { calculatedVariables }) {
					const value = variableResolveFn(ITEMS_BY_NAME.steraksGage?.itemCalculations.BonusAD)?.(ITEMS_BY_NAME.steraksGage?.itemCalculations.BonusAD, ITEMS_BY_NAME.steraksGage, {
						variableValueFn: itemVariableValue,
						variableValueParams: {
							item: ITEMS_BY_NAME.steraksGage,
							damageSource: {
								stats: { value: { baseOnLevel: baseOnLevelStats } },
							} as DamageSource,
						},
					});
					if (typeof value?.value === 'number') {
						calculatedVariables.sterakAd = value.value;
						itemPassivesStats.attackDamage += calculatedVariables.sterakAd;
					} else {
						console.warn("[ITEM_SPECIFICS sterak's gage] failed to resolve BonusAD variable value");
					}
				},
			},
		},
		variables: defineVariables({
			known: {
				f5: [],
			},
			calculate() {
				return {
					f5: {
						value: 0,
					},
				};
			},
			meta: {
				ShieldSize: {
					type: VariableType.shield,
				},
			},
			uninteresting: ['f5', 'LowHealthThreshold', 'ShieldDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.bootsOfSwiftness]: {
		variables: defineVariables({
			uninteresting: ['SlowResistTooltip'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemPassivesStats }) {
					itemPassivesStats.slowResist = addMultiplicative(itemPassivesStats.slowResist, ITEMS_BY_NAME.bootsOfSwiftness?.dataValues.SlowResistTooltip / 100);
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.swiftmarch]: {
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemPassivesStats }) {
					itemPassivesStats.slowResist = addMultiplicative(itemPassivesStats.slowResist, ITEMS_BY_NAME.swiftmarch?.dataValues.SlowResistTooltip);
				},
			},
			onTotalPreMultipliers: {
				handler(_self, { totalPreMultipliersStats, totalMultipliersStats, itemTotalStats, itemPassivesStats, adaptiveForceMeta }, { calculatedVariables, miscDebug }) {
					miscDebug.swiftmarchTotalMs = totalPreMultipliersStats.moveSpeed;
					const adaptiveForce = itemVariableValue('MSToAdaptiveCalc', {
						item: ITEMS_BY_NAME.swiftmarch,
						damageSource: { stats: { value: { total: totalPreMultipliersStats } } } as DamageSource,
					});

					if (typeof adaptiveForce.value === 'number') {
						calculatedVariables.totalAdaptiveForce += adaptiveForce.value;
						calculatedVariables.swiftmarchAdaptive = adaptiveForce.value;
						const statValue = calculatedVariables.swiftmarchAdaptive * adaptiveForceMeta[2];

						totalMultipliersStats[adaptiveForceMeta[0]] += statValue;
						itemPassivesStats[adaptiveForceMeta[0]] += statValue;
						itemTotalStats[adaptiveForceMeta[0]] += statValue;

						if (adaptiveForceMeta[0] === 'abilityPower') {
							/** multiplied in blackfire torch's and rabadon's onTotalPreMultipliers hooks */
							calculatedVariables.apMultipliersBase += statValue;
						}
					} else {
						console.warn('[ITEM_SPECIFICS swiftmarch] failed to resolve MSToAdaptiveCalc variable value');
					}
				},
				priority: HOOK_PRIORITIES.onTotalPreMultipliers[ITEM_NAME_TO_ID.swiftmarch],
			},
		},
		variables: defineVariables({
			uninteresting: ['SlowResistTooltip', 'MSAdaptiveRatio'],
		}),
	},
	[ITEM_NAME_TO_ID.duskAndDawn]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.magic,
				},
				SpellbladeHealing: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['f1', 'f2'],
		}),
	},
	[ITEM_NAME_TO_ID.unendingDespair]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				DrainCalc: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'HealMultiplier', 'Cooldown'],
		}),
	},
	[ITEM_NAME_TO_ID.fatedAshes]: {
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
				};
			},
			meta: {
				BurnFlatDamagePerSecond: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f2', 'BurnDuration', 'MonsterDamageBonus'],
		}),
	},
	[ITEM_NAME_TO_ID.bastionBreaker]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			uninteresting: ['f1', 'TakedownWindow', 'BuffDuration', 'DoTDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.worldAtlas]: {
		variables: defineVariables({
			known: {
				f4: [],
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					f4: { value: 0 },
					lolcalcChampRange: {
						value: [
							itemVariableValue('MeleeItemCalcValue', {
								item: ITEMS_BY_NAME.worldAtlas,
								damageSource: self,
								isRanged: false,
							}).value as number,
							itemVariableValue('RangedItemCalcValue', {
								item: ITEMS_BY_NAME.worldAtlas,
								damageSource: self,
								isRanged: true,
							}).value as number,
						],
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'GoldOnEnemyDamage',
				},
			},
			uninteresting: ['f4', 'ChargeCooldown', 'QuestGoldRequirement', 'MaxCharges', 'ExecuteMinionGold'],
		}),
	},
	[ITEM_NAME_TO_ID.runicCompass]: {
		variables: defineVariables({
			known: {
				f4: [],
				f5: [],
				f6: [ITEMS_BY_NAME.runicCompass?.dataValues.StealthWardCap],
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					f4: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.runicCompass?.dataValues.StealthWardCap },
					lolcalcChampRange: {
						value: [
							itemVariableValue('MeleeItemCalcValue', {
								item: ITEMS_BY_NAME.runicCompass,
								damageSource: self,
								isRanged: false,
							}).value as number,
							itemVariableValue('RangedItemCalcValue', {
								item: ITEMS_BY_NAME.runicCompass,
								damageSource: self,
								isRanged: true,
							}).value as number,
						],
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'GoldOnEnemyDamage',
				},
			},
			uninteresting: ['f4', 'f5', 'f6', 'QuestGoldRequirement', 'ChargeCooldown', 'QuestGoldRequirement', 'MaxCharges', 'ExecuteMinionGold', 'StealthWardCap'],
		}),
	},
	[ITEM_NAME_TO_ID.zekesConvergence]: {
		internalDataProperties: ['fTempest'],
		setupData(self) {
			self.internalItemData.value.fTempest = clamp(0, self.internalItemData.value.fTempest ?? 0, 1);
			return { fTempest: 0 };
		},
		imgActive(internalData: { fTempest: number }) {
			return internalData.fTempest;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				DamagePerSecond: {
					type: VariableType.magic,
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['f1', 'UltimateHaste', 'Duration', 'ReadyDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.spiritVisage]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			uninteresting: ['f1', 'f2', 'HealingIncrease'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, _stats, { calculatedVariables }) {
					const { HealingIncrease, ShieldIncrease } = ITEMS_BY_NAME.spiritVisage?.dataValues ?? {};
					calculatedVariables.hpRegenMult += HealingIncrease;
					calculatedVariables.lifeStealOmnivampMult = combineRecursive(calculatedVariables.lifeStealOmnivampMult, HealingIncrease);
					calculatedVariables.healShieldMults.incomingAdditive.heal += HealingIncrease;
					calculatedVariables.healShieldMults.incomingAdditive.shield += ShieldIncrease;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.sunfireAegis]: {
		imgTextLabel: '',
		imgText(damageSource) {
			const value = damageSource.computed.items.value.find((item) => item && item.item.id === ITEM_NAME_TO_ID.sunfireAegis)?.variables.get('DPS')?.value;
			return typeof value === 'number' ? Math.round(value) : '';
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				DPS: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'AuraDuration', 'MinionMod', 'MonsterMod'],
		}),
	},
	[ITEM_NAME_TO_ID.brambleVest]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: [...grievousWoundItemSpecific.variables.uninteresting, 'f1'],
		}),
	},
	[ITEM_NAME_TO_ID.oblivionOrb]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			uninteresting: grievousWoundItemSpecific.variables.uninteresting,
		}),
	},
	[ITEM_NAME_TO_ID.executionersCalling]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			uninteresting: grievousWoundItemSpecific.variables.uninteresting,
		}),
	},
	[ITEM_NAME_TO_ID.thornmail]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			meta: {
				TotalDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: [...grievousWoundItemSpecific.variables.uninteresting, 'f1'],
		}),
	},
	[ITEM_NAME_TO_ID.mortalReminder]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			uninteresting: grievousWoundItemSpecific.variables.uninteresting,
		}),
	},
	[ITEM_NAME_TO_ID.chempunkChainsword]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			uninteresting: grievousWoundItemSpecific.variables.uninteresting,
		}),
	},
	[ITEM_NAME_TO_ID.morellonomicon]: {
		...grievousWoundItemSpecific,
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
				};
			},
			uninteresting: grievousWoundItemSpecific.variables.uninteresting,
		}),
	},
	[ITEM_NAME_TO_ID.ravenousHydra]: {
		variables: defineVariables({
			known: {
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					lolcalcChampRange: [
						itemVariableValue('MeleeItemCalcValue', {
							item: ITEMS_BY_NAME.ravenousHydra,
							damageSource: self,
							isRanged: false,
						}),
						itemVariableValue('RangedItemCalcValue', {
							item: ITEMS_BY_NAME.ravenousHydra,
							damageSource: self,
							isRanged: true,
						}),
					],
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'CleaveDamage',
				},
				PrimaryDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'itemActive',
					},
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.tiamat]: {
		variables: defineVariables({
			known: {
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					lolcalcChampRange: [
						itemVariableValue('MeleeItemCalcValue', {
							item: ITEMS_BY_NAME.tiamat,
							damageSource: self,
							isRanged: false,
						}),
						itemVariableValue('RangedItemCalcValue', {
							item: ITEMS_BY_NAME.tiamat,
							damageSource: self,
							isRanged: true,
						}),
					],
				};
			},
			meta: {
				lolcalcChampRange: {
					type: VariableType.physical,
					displayedName: 'CleaveDamage',
				},
				PrimaryDamage: {
					type: VariableType.physical,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.wardensMail]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			uninteresting: ['f1', 'BlockBase', 'WardenDamageMax'],
		}),
		damageIOVars(_self, vars) {
			vars.taken.basicAttackPostResistFlatReduction.push({
				amount: ITEMS_BY_NAME.wardensMail?.dataValues.BlockBase,
				maxPercent: ITEMS_BY_NAME.wardensMail?.dataValues.WardenDamageMax,
			});
		},
	},
	[ITEM_NAME_TO_ID.warmogsArmor]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate(self) {
				return {
					f1: { value: 0 },
					f2: {
						value: self.stats.value.variables.warmogsVitality ?? self.stats.value.itemBase.hp * ITEMS_BY_NAME.warmogsArmor?.dataValues.HPAmp,
					},
				};
			},
			meta: {
				f2: {
					displayedName: 'BonusMaxHP',
				},
			},
			uninteresting: ['f1', 'HealthThreshold', 'OOCTimerChampion', 'HPAmp', 'OOCTimer'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemBaseStats, itemPassivesStats }, { calculatedVariables }) {
					calculatedVariables.warmogsVitality = itemBaseStats.hp * ITEMS_BY_NAME.warmogsArmor?.dataValues.HPAmp;
					itemPassivesStats.hp += calculatedVariables.warmogsVitality;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.runaan]: {
		calculateBoltVars: calculateRunaanBoltVars,
		variables: defineVariables({
			known: {
				TotalBoltDamage: [],
				BoltDPS: [],
			},
			calculate(self, target) {
				const { normal } = calculateRunaanBoltVars(self, target);
				return {
					TotalBoltDamage: {
						value: normal.total,
					},
					BoltDPS: {
						value: normal.dps,
					},
				};
			},
			meta: {
				BoltDamage: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'basicAttack',
					},
				},
				TotalBoltDamage: {
					isCustom: true,
					additionalInfo: "Total bolt damage on this column's target (including on-hit effects). Uses the <b>basic attack section's</b> setting (normal/critical/average).",
				},
				BoltDPS: {
					isCustom: true,
					additionalInfo: "<var>TotalBoltDamage</var> multiplied by attack speed (same as basic attack <b>DPS</b>). Uses the <b>basic attack section's</b> setting (normal/critical/average).",
				},
			},
			uninteresting: ['Effect3Amount' as any],
		}),
	},
	[ITEM_NAME_TO_ID.statikkShiv]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			meta: {
				ChainDamage: {
					type: VariableType.magic,
				},
				NonChampChainDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'f2', 'BounceCount', 'BonusEnergizedStacks'],
		}),
	},
	[ITEM_NAME_TO_ID.witsEnd]: {
		variables: defineVariables({
			known: {
				f4: [],
			},
			calculate() {
				return {
					f4: { value: 0 },
				};
			},
			meta: {
				OnHitDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f4'],
		}),
		basicAttackVars(self, { onHit }) {
			const onHitDamage = itemVariableValue('OnHitDamage' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['witsEnd']>, {
				item: ITEMS_BY_NAME.witsEnd,
				damageSource: self,
			});
			if (typeof onHitDamage.value === 'number') {
				onHit.push({ type: VariableType.magic, value: onHitDamage.value });
			} else {
				console.warn("[ITEM_SPECIFICS wit's end] failed to calculate OnHitDamage", onHitDamage);
			}
		},
	},
	[ITEM_NAME_TO_ID.redemption]: {
		internalDataProperties: ['aLevel'],
		setupData(self) {
			self.internalItemData.value.aLevel = clamp(CHAMPION_LEVEL.min, self.internalItemData.value.aLevel ?? self.level.value, CHAMPION_LEVEL.topQuestMax);
			return { aLevel: 0 };
		},
		variables: defineVariables({
			known: {
				f1: [],
				HealAmount: [],
			},
			calculate(self) {
				return {
					f1: { value: 0 },
					HealAmount: itemVariableValue('HealAmount', {
						item: ITEMS_BY_NAME.redemption,
						damageSource: { level: { value: self.internalItemData.value.aLevel } } as DamageSource,
					}),
				};
			},
			meta: {
				HealAmount: {
					type: VariableType.heal,
					isCustom: true,
					/* the in game description has `(ally $i:level%)` so override the default generated 'level' to not have double */
					scalesWithStatIcon: undefined,
				},
			},
			uninteresting: ['f1', 'DamageToChampions', 'DiminishedEffect', 'HealMin', 'HealMax'],
		}),
		preplaceTextInventory(value) {
			return value.replace('@HealMin@ - @HealMax@', '@HealAmount@');
		},
	},
	[ITEM_NAME_TO_ID.ldr]: {
		variables: defineVariables({
			known: {
				f1: [],
				DamageIncrease: [],
			},
			calculate(self, target) {
				const { MaxBonusDamagePercent, MaxBonusHealth } = ITEMS_BY_NAME.ldr?.dataValues ?? {};
				const bonusPercent = self.damageIOVars.value.tracking.ldrBonusDamagePercent ?? (MaxBonusDamagePercent * Math.max(0, Math.min(target?.stats.value.bonus.hp ?? 0, MaxBonusHealth))) / MaxBonusHealth;
				return {
					f1: { value: 0 },
					DamageIncrease: {
						value: bonusPercent * 100,
					},
				};
			},
			meta: {
				DamageIncrease: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['f1', 'MaxBonusDamagePercent', 'MaxBonusHealth'],
		}),
		damageIOVars(_self, vars, damageTarget) {
			const { MaxBonusDamagePercent, MaxBonusHealth } = ITEMS_BY_NAME.ldr?.dataValues ?? {};
			vars.tracking.ldrBonusDamagePercent = (MaxBonusDamagePercent * Math.max(0, Math.min(damageTarget?.stats.value.bonus.hp ?? 0, MaxBonusHealth))) / MaxBonusHealth;
			vars.dealt.additiveAmp.all += vars.tracking.ldrBonusDamagePercent;
		},
	},
	[ITEM_NAME_TO_ID.nashorsTooth]: {
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
				};
			},
			meta: {
				TotalOnHitDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f2'],
		}),
		basicAttackVars(self, { onHit }) {
			const onHitDamage = itemVariableValue('TotalOnHitDamage' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['nashorsTooth']>, {
				item: ITEMS_BY_NAME.nashorsTooth,
				damageSource: self,
			});

			if (typeof onHitDamage.value === 'number') {
				onHit.push({ type: VariableType.magic, value: onHitDamage.value });
			} else {
				console.warn("[ITEM_SPECIFICS nashor's tooth] failed to calculate TotalOnHitDamage", onHitDamage);
			}
		},
	},
	[ITEM_NAME_TO_ID.malignance]: {
		internalDataProperties: ['hatefog'],
		setupData(self) {
			self.internalItemData.value.hatefog = clamp(0, self.internalItemData.value.hatefog ?? 0, 1);
			return { hatefog: 0 };
		},
		variables: defineVariables({
			known: {
				f4: [],
			},
			calculate() {
				return {
					f4: { value: 0 },
				};
			},
			meta: {
				GroundBurnDamagePerTickTooltipOnly: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f4', 'UltimateHaste', 'GroundDuration', 'MagicResistanceShred'],
		}),
	},
	[ITEM_NAME_TO_ID.cryptbloom]: {
		variables: defineVariables({
			known: {
				f5: [],
				f6: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
					f6: { value: 0 },
				};
			},
			meta: {
				TotalHealAmount: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['f5', 'f6', 'TakedownWindow'],
		}),
	},
	[ITEM_NAME_TO_ID.randuinsOmen]: {
		internalDataProperties: ['humility'],
		setupData(self) {
			self.internalItemData.value.humility = clamp(0, self.internalItemData.value.humility ?? 0, 1);
			return { humility: 0 };
		},
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
				};
			},
			uninteresting: ['f2', 'PercentCritDamageReduction', 'SlowAmount', 'SlowDuration'],
		}),
		damageIOVars(_self, vars) {
			vars.taken.critDamageReduction = 1 - (1 - vars.taken.critDamageReduction) * (1 - ITEMS_BY_NAME.randuinsOmen?.dataValues.PercentCritDamageReduction);
		},
	},
	[ITEM_NAME_TO_ID.rocketbelt]: {
		variables: defineVariables({
			known: {
				f5: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
				};
			},
			meta: {
				FireboltDamage: {
					type: VariableType.magic,
					modifyMeta: {
						source: 'itemActive',
					},
				},
			},
			uninteresting: ['f5'],
		}),
	},
	[ITEM_NAME_TO_ID.chainlacedCrushers]: {
		variables: defineVariables({
			known: {
				f5: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
				};
			},
			meta: {
				ShieldAmountCalc: {
					type: VariableType.magicShield,
				},
			},
			uninteresting: ['f5', 'ShieldDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.imperialMandate]: {
		internalDataProperties: ['command'],
		setupData(self) {
			self.internalItemData.value.command = clamp(0, self.internalItemData.value.command ?? 0, 1);
			return { command: 0 };
		},
		imgActive(internalData: { command: number }) {
			return internalData.command;
		},
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
				};
			},
			uninteresting: ['f2', 'ImmobilizingAbilityAH', 'DamageAmp', 'DamageAmpDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, { itemPassivesStats }) {
					itemPassivesStats.immobilizingHaste += ITEMS_BY_NAME.imperialMandate?.dataValues.ImmobilizingAbilityAH;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.forbiddenIdol]: {
		variables: defineVariables({
			known: {
				f4: [],
			},
			calculate(self) {
				return {
					f4: {
						value: self.stats.value.total.healShieldPower * 100,
					},
				};
			},
			uninteresting: ['f4'],
		}),
	},
	[ITEM_NAME_TO_ID.platedSteelcaps]: {
		damageIOVars(_self, vars) {
			vars.taken.basicAttackMult *= 1 - ITEMS_BY_NAME.platedSteelcaps?.effectAmount[0]!;
		},
	},
	[ITEM_NAME_TO_ID.armoredAdvance]: {
		variables: defineVariables({
			known: {
				f5: [],
				AttackDamageReduced: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
					AttackDamageReduced: { value: 123 },
				};
			},
			meta: {
				ShieldAmountCalc: {
					type: VariableType.shield,
				},
				AttackDamageReduced: {
					isCustom: true,
				},
			},
			uninteresting: ['f5', 'ShieldDuration', 'DamageReduction'],
		}),
		damageIOVars(_self, vars) {
			vars.taken.basicAttackMult *= 1 - ITEMS_BY_NAME.armoredAdvance?.dataValues.DamageReduction;
		},
	},
	[ITEM_NAME_TO_ID.umbralGlaive]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			uninteresting: ['f1', 'OutOfVisionDuration', 'Effect2Amount' as any, 'TotalWardDamage'],
		}),
	},
	[ITEM_NAME_TO_ID.hullbreaker]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			meta: {
				MaxStackDamage: {
					type: VariableType.physical,
				},
				MaxStackDamageVSStructures: {
					type: VariableType.physical,
				},
			},
			uninteresting: ['f1', 'f2'],
		}),
	},
	[ITEM_NAME_TO_ID.solariLocket]: {
		internalDataProperties: ['aLevel'],
		setupData(self) {
			self.internalItemData.value.aLevel = clamp(CHAMPION_LEVEL.min, self.internalItemData.value.aLevel ?? self.level.value, CHAMPION_LEVEL.topQuestMax);
			return { aLevel: 0 };
		},
		variables: defineVariables({
			known: {
				f3: [],
				ShieldAmount: [],
			},
			calculate(self) {
				return {
					f3: { value: 0 },
					ShieldAmount: itemVariableValue('ShieldAmount', {
						item: ITEMS_BY_NAME.solariLocket,
						damageSource: { level: { value: self.internalItemData.value.aLevel } } as DamageSource,
					}),
				};
			},
			meta: {
				ShieldAmount: {
					type: VariableType.shield,
					isCustom: true,
					displayedName: 'ShieldAmount',
					/* the in game description has `(ally $i:level%)` so override the default generated 'level' to not have double */
					scalesWithStatIcon: undefined,
				},
			},
			uninteresting: ['f3', 'ShieldDuration', 'DiminishedTimer', 'DiminishedEffectMulitplier', 'ShieldMinTOOLTIP', 'ShieldMaxTOOLTIP'],
		}),
		preplaceTextInventory(value) {
			return value.replace('@ShieldMinTOOLTIP@ - @ShieldMaxTOOLTIP@', '@ShieldAmount@');
		},
	},
	[ITEM_NAME_TO_ID.mikaelsBlessing]: {
		internalDataProperties: ['aLevel'],
		setupData(self) {
			self.internalItemData.value.aLevel = clamp(CHAMPION_LEVEL.min, self.internalItemData.value.aLevel ?? self.level.value, CHAMPION_LEVEL.topQuestMax);
			return { aLevel: 0 };
		},
		variables: defineVariables({
			known: {
				f2: [],
				AmountToHeal: [],
			},
			calculate(self) {
				return {
					f2: { value: 0 },
					AmountToHeal: itemVariableValue('AmountToHeal', {
						item: ITEMS_BY_NAME.mikaelsBlessing,
						damageSource: { level: { value: self.internalItemData.value.aLevel } } as DamageSource,
					}),
				};
			},
			meta: {
				AmountToHeal: {
					type: VariableType.heal,
					isCustom: true,
					/* the in game description has `(ally $i:level%)` so override the default generated 'level' to not have double */
					scalesWithStatIcon: undefined,
				},
			},
			uninteresting: ['f2', 'HealAmountMin', 'HealAmountMax'],
		}),
		preplaceTextInventory(value) {
			return value.replace('@HealAmountMin@ - @HealAmountMax@', '@AmountToHeal@');
		},
	},
	[ITEM_NAME_TO_ID.bountyOfWorlds]: {
		variables: defineVariables({
			known: {
				f5: [],
				f6: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.worldAtlas?.dataValues.MaxCharges },
				};
			},
			uninteresting: ['f5', 'f6', 'StealthWardCap'],
		}),
	},
	[ITEM_NAME_TO_ID.essenceReaver]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.physical,
				},
				TotalManaRefund: {
					/* deliberately different from the generated one. In game it doesn't have any extended equals and wiki puts it as 50% of the spellblade damage too */
					extendedEquals: `${Math.round(ITEMS_BY_NAME.essenceReaver?.itemCalculations.TotalManaRefund.mMultiplier.mNumber * 100)}% <var>Spellblade damage</var>`,
				},
			},
			uninteresting: ['f1', 'f2'],
		}),
	},
	[ITEM_NAME_TO_ID.zazZakRealmspike]: {
		variables: defineVariables({
			known: {
				f4: [],
				f5: [],
				f6: [ITEMS_BY_NAME.zazZakRealmspike?.dataValues.StealthWardCap],
				TotalDamage: [],
			},
			calculate(self, target) {
				const apDamage = itemVariableValue('TooltipDamage', {
					item: ITEMS_BY_NAME.zazZakRealmspike,
					damageSource: self,
					isRanged: self.stats.value.isRanged,
				});
				const { PercentHPDamage } = ITEMS_BY_NAME?.zazZakRealmspike.dataValues ?? {};
				return {
					f4: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.zazZakRealmspike?.dataValues.StealthWardCap },
					TotalDamage: {
						value: (apDamage.value as number) + (target?.stats.value.total.hp ?? 0) * PercentHPDamage,
					},
				};
			},
			meta: {
				TooltipDamage: {
					type: VariableType.magic,
				},
				TotalDamage: {
					type: VariableType.magic,
					isCustom: true,
				},
			},
			uninteresting: ['f4', 'f5', 'f6', 'StealthWardCap', 'MonsterDamageCap', 'PercentHPDamage'],
		}),
	},
	[ITEM_NAME_TO_ID.stormsurge]: {
		variables: defineVariables({
			known: {
				f5: [],
			},
			calculate() {
				return {
					f5: { value: 0 },
				};
			},
			meta: {
				SquallDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f5', 'DamageThreshold', 'WindowDuration', 'DelayDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.deathsDance]: {
		variables: defineVariables({
			known: {
				lolcalcChampRange: [],
			},
			calculate(self) {
				return {
					lolcalcChampRange: [
						itemVariableValue('MeleeItemCalcValue', {
							item: ITEMS_BY_NAME.deathsDance,
							damageSource: self,
							isRanged: false,
						}),
						itemVariableValue('RangedItemCalcValue', {
							item: ITEMS_BY_NAME.deathsDance,
							damageSource: self,
							isRanged: true,
						}),
					],
				};
			},
			meta: {
				lolcalcChampRange: {
					displayedName: 'IgnoreDamagePercent',
					isPercentage: true,
					multiplier: 100,
				},
				HealTotal: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['BleedDurationWorst', 'TakedownWindow', 'HealDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.sunderedSky]: {
		variables: defineVariables({
			known: {
				f2: [],
				lolcalcChampRange: [],
				Heal: [],
				FirstStrikeDamage: [],
			},
			calculate(self) {
				const baseMelee = itemVariableValue('HealADSplit', {
					item: ITEMS_BY_NAME.sunderedSky,
					damageSource: self,
					isRanged: false,
				});
				const baseRanged = itemVariableValue('HealADSplit', {
					item: ITEMS_BY_NAME.sunderedSky,
					damageSource: self,
					isRanged: true,
				});
				const missingHp = Math.max(0, self.stats.value.total.hp - self.currentHealth.value);
				const missingHpHeal = missingHp * ITEMS_BY_NAME.sunderedSky?.dataValues.MissingHealthHeal;

				return {
					f2: { value: 0 },
					lolcalcChampRange: [baseMelee, baseRanged],
					Heal: {
						value: [(baseMelee.value as number) + missingHpHeal, (baseRanged.value as number) + missingHpHeal],
					},
					FirstStrikeDamage: {
						value: self.stats.value.total.attackDamage * self.stats.value.total.critDamageMultiplier * ITEMS_BY_NAME.sunderedSky?.dataValues.CritModifier,
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					type: VariableType.heal,
					displayedName: 'BaseHeal',
				},
				Heal: {
					type: VariableType.heal,
					isCustom: true,
				},
				FirstStrikeDamage: {
					type: VariableType.physical,
					isCustom: true,
					modifyMeta: {
						source: 'basicAttack',
						isNativeCrit: true,
					},
				},
			},
			uninteresting: ['f2', 'CritModifier', 'MissingHealthHeal'],
		}),
	},
	[ITEM_NAME_TO_ID.moonstoneRenewer]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			uninteresting: ['f1', 'f2', 'ChainHeal', 'ChainShield', 'SingleHeal', 'SingleShield'],
		}),
	},
	[ITEM_NAME_TO_ID.echoesOfHelia]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				MaxCharges: {
					type: VariableType.heal,
				},
			},
			uninteresting: ['f1', 'DamageStorageRate', 'ChargeToHealConversion'],
		}),
	},
	[ITEM_NAME_TO_ID.dawncore]: {
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
			},
			calculate(self) {
				return {
					f2: {
						value: self.stats.value.variables.dawncoreAp ?? self.stats.value.variables.baseItemManaRegenPercent * ITEMS_BY_NAME.dawncore?.dataValues.APPerManaRegen,
						calculatesFrom: [
							{
								stat: 'manaRegen',
								type: 'base',
								value: ITEMS_BY_NAME.dawncore?.dataValues.APPerManaRegen / 100,
								isPercentage: true,
							},
						],
					},
					f3: {
						value: self.stats.value.variables.dawncoreHsp ?? self.stats.value.variables.baseItemManaRegenPercent * ITEMS_BY_NAME.dawncore?.dataValues.HSPowerPerManaRegen,
						calculatesFrom: [
							{
								stat: 'manaRegen',
								type: 'base',
								value: ITEMS_BY_NAME.dawncore?.dataValues.HSPowerPerManaRegen,
								isPercentage: true,
							},
						],
					},
				};
			},
			meta: {
				f2: {
					displayedName: 'TotalAP',
				},
				f3: {
					displayedName: 'TotalHSPower',
				},
			},
			uninteresting: ['HSPowerPerManaRegen', 'APPerManaRegen'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemBaseStats }, { calculatedVariables }) {
					if (!self.hasMana.value) {
						calculatedVariables.dawncoreAp = 0;
						calculatedVariables.dawncoreHsp = 0;
						return;
					}
					const { APPerManaRegen, HSPowerPerManaRegen } = ITEMS_BY_NAME.dawncore?.dataValues ?? {};
					calculatedVariables.dawncoreAp = APPerManaRegen * calculatedVariables.baseItemManaRegenPercent;
					calculatedVariables.dawncoreHsp = HSPowerPerManaRegen * calculatedVariables.baseItemManaRegenPercent;
					itemBaseStats.abilityPower += calculatedVariables.dawncoreAp;
					itemBaseStats.healShieldPower += calculatedVariables.dawncoreHsp;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.stridebreaker]: {
		PASSIVE_BONUS_MS: ((progress) => {
			const bonusMS = itemVariableValue('ActiveMS', {
				item: ITEMS_BY_NAME.stridebreaker,
			});

			if (typeof bonusMS.value === 'number') {
				return bonusMS.value * progress;
			}

			console.warn('[ITEM_SPECIFICS stridebreaker] failed to calculate bonus MS', bonusMS);
			return Number.NaN;
		}) satisfies IDeriveProgressFn,
		internalDataProperties: ['sBShockwaveHits', 'sBShockwave', 'tBShockwave'],
		setupData(self) {
			self.internalItemData.value.sBShockwaveHits = Math.max(0, self.internalItemData.value.sBShockwaveHits ?? 0);
			self.internalItemData.value.sBShockwave = clamp(0, self.internalItemData.value.sBShockwave ?? 100, 100);
			self.internalItemData.value.tBShockwave = clamp(0, self.internalItemData.value.tBShockwave ?? 0, 1);
			return {
				sBShockwaveHits: 0,
				/** decaying move speed gained from shockwave */
				sBShockwave: 0,
				tBShockwave: 0,
			};
		},
		/* should be 2 part, same as youmuu, when the 2nd part of the passive that applies the move speed bonus on self is implemented */
		imgActive(internalData: { sBShockwaveHits: number; sBShockwave: number; tBShockwave: number }) {
			return [internalData.sBShockwaveHits && internalData.sBShockwave, internalData.tBShockwave];
		},
		variables: defineVariables({
			known: {
				lolcalcChampRange: [],
				TotalBonusMS: [],
			},
			calculate(self) {
				const melee = itemVariableValue('MeleeItemCalcValue', {
					item: ITEMS_BY_NAME.stridebreaker,
					damageSource: self,
					isRanged: false,
				});
				const ranged = itemVariableValue('RangedItemCalcValue', {
					item: ITEMS_BY_NAME.stridebreaker,
					damageSource: self,
					isRanged: true,
				});

				return {
					lolcalcChampRange: [melee, ranged],
					TotalBonusMS: {
						value: self.stats.value.variables.stridebreakerBonusMS ?? 0,
					},
				};
			},
			meta: {
				lolcalcChampRange: {
					type: VariableType.physical,
					displayedName: 'CleaveDamage',
				},
				TotalBonusMS: {
					isCustom: true,
					resultsMultiplier: 100,
					resultsIsPercentage: true,
				},
				SlashDamage: {
					type: VariableType.physical,
				},
				MSSlow: {
					type: VariableType.affectedBySlowResist,
				},
			},
			uninteresting: ['ActiveMS', 'Duration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, _stats, { calculatedVariables }) {
					const { sBShockwaveHits, sBShockwave } = self.internalItemData.value as IInternalItemDataOf<'stridebreaker'>;
					const bonusMoveSpeed = ITEM_SPECIFICS[ITEM_NAME_TO_ID.stridebreaker].PASSIVE_BONUS_MS(sBShockwave);
					if (!Number.isNaN(bonusMoveSpeed)) {
						calculatedVariables.stridebreakerBonusMS = (bonusMoveSpeed / 100) * sBShockwaveHits;
						calculatedVariables.totalBonusPercentMoveSpeed += calculatedVariables.stridebreakerBonusMS;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.ludensEcho]: {
		variables: defineVariables({
			known: {
				f2: [],
			},
			calculate() {
				return {
					f2: { value: 0 },
				};
			},
			meta: {
				Damage: {
					type: VariableType.magic,
				},
				SingleTargetMax: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f2', 'MaxCharges', 'RepeatDamageReduction'],
		}),
	},
	[ITEM_NAME_TO_ID.bamisCinder]: {
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				DPS: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'AuraDuration', 'MinionMod', 'MonsterMod'],
		}),
	},
	[ITEM_NAME_TO_ID.dreamMaker]: {
		variables: defineVariables({
			known: {
				f2: [],
				f3: [],
				f5: [],
				f6: [ITEMS_BY_NAME.dreamMaker?.dataValues.StealthWardCap],
			},
			calculate() {
				return {
					f2: { value: 0 },
					f3: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.dreamMaker?.dataValues.StealthWardCap },
				};
			},
			meta: {
				ProcDmg: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f2', 'f3', 'f5', 'f6', 'StealthWardCap', 'PurpleBubbleAoEMod'],
		}),
	},
	[ITEM_NAME_TO_ID.icebornGauntlet]: {
		internalDataProperties: ['frostField'],
		setupData(self) {
			self.internalItemData.value.frostField = clamp(0, self.internalItemData.value.frostField ?? 0, 1);
			return { frostField: 0 };
		},
		imgActive(internalData: { frostField: number }) {
			return internalData.frostField;
		},
		variables: defineVariables({
			known: {
				f1: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.physical,
				},
				SlowAmountMeleeRangedSplit: {
					type: VariableType.affectedBySlowResist,
					isPercentage: true,
					multiplier: 100,
				},
			},
			uninteresting: ['f1', 'SlowFieldDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.hollowRadiance]: {
		variables: defineVariables({
			known: {
				f1: [],
				f2: [],
			},
			calculate() {
				return {
					f1: { value: 0 },
					f2: { value: 0 },
				};
			},
			meta: {
				DPS: {
					type: VariableType.magic,
				},
				ProcDamageTOOLTIPONLY: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['f1', 'f2', 'AuraDuration', 'MinionMod', 'MonsterMod'],
		}),
	},
	[ITEM_NAME_TO_ID.krakenSlayer]: {
		variables: defineVariables({
			known: {
				f2: [],
				Damage: [],
			},
			calculate(self, target) {
				return {
					f2: { value: 0 },
					Damage: {
						value: calculateKrakenSlayerDamage(self, target),
					},
				};
			},
			meta: {
				DamageAmount: {
					type: VariableType.physical,
					roundReplaced: true,
				},
				MaximumDamage: {
					type: VariableType.physical,
					roundReplaced: true,
				},
				Damage: {
					type: VariableType.physical,
					isCustom: true,
				},
			},
			uninteresting: ['f2'],
		}),
		basicAttackVars(self, { onHit }, damageTarget) {
			if (self.stats.value.isRanged === undefined) {
				return;
			}
			const damage = calculateKrakenSlayerDamage(self, damageTarget);
			if (typeof damage === 'number') {
				onHit.push({
					type: VariableType.physical,
					value: damage,
					everyNAttacks: ITEMS_BY_NAME.krakenSlayer?.dataValues.AttackCount,
					primaryTargetOnly: true,
				});
			} else {
				console.warn('[ITEM_SPECIFICS krakenSlayer] failed to calculate damage', damage);
			}
		},
	},
	[ITEM_NAME_TO_ID.immortalShieldbow]: {
		variables: defineVariables({
			known: {
				f3: [],
			},
			calculate() {
				return {
					f3: { value: 0 },
				};
			},
			meta: {
				ShieldAmount: {
					type: VariableType.shield,
					additionalInfo: `while the calculated value is affected by [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.serpentsFang))}Serpent's Fang's](https://wiki.leagueoflegends.com/en-us/Serpent%27s_Fang) Shield Reave, the actual shield in game will probably be bigger because of how the Lifeline triggers. See the [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.immortalShieldbow))}Shieldbow's wiki notes](https://wiki.leagueoflegends.com/en-us/Immortal_Shieldbow#Notes)`,
				},
			},
			uninteresting: ['f3', 'HealthThreshold', 'ShieldDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.eclipse]: {
		variables: defineVariables({
			known: {
				f3: [],
				MaxHealthDamage: [],
			},
			calculate(_self, target) {
				const meleeHpPercent = itemVariableValue('MaxHealthDamageCalc', {
					item: ITEMS_BY_NAME.eclipse,
					isRanged: false,
				}).value as number;
				const rangedHpPercent = itemVariableValue('MaxHealthDamageCalc', {
					item: ITEMS_BY_NAME.eclipse,
					isRanged: true,
				}).value as number;

				return {
					f3: { value: 0 },
					MaxHealthDamage: {
						value: [meleeHpPercent * (target?.stats.value.total.hp ?? 0), rangedHpPercent * (target?.stats.value.total.hp ?? 0)],
					},
				};
			},
			meta: {
				MaxHealthDamageCalc: {
					type: VariableType.physical,
				},
				MaxHealthDamage: {
					isCustom: true,
					type: VariableType.physical,
				},
			},
			uninteresting: ['f3', 'WindowDuration', 'ShieldDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.seryldasGrudge]: {
		internalDataProperties: ['bitterCold'],
		setupData(self) {
			self.internalItemData.value.bitterCold = clamp(0, self.internalItemData.value.bitterCold ?? 0, 1);
			return { bitterCold: 0 };
		},
		imgActive(internalData: { bitterCold: number }) {
			return internalData.bitterCold;
		},
		variables: defineVariables({
			meta: {
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
			uninteresting: ['SlowThreshold'],
		}),
	},
	[ITEM_NAME_TO_ID.bloodsong]: {
		internalDataProperties: ['bloodsonged'],
		setupData(self) {
			self.internalItemData.value.bloodsonged = clamp(0, self.internalItemData.value.bloodsonged ?? 0, 1);
			return { bloodsonged: 0 };
		},
		imgActive(internalData: { bloodsonged: number }) {
			return internalData.bloodsonged;
		},
		variables: defineVariables({
			known: {
				f3: [],
				f4: [],
				f5: [],
				f6: [ITEMS_BY_NAME.bloodsong?.dataValues.StealthWardCap],
				lolcalcChampRange: [ITEMS_BY_NAME.bloodsong?.dataValues.MeleeDamageAmp, ITEMS_BY_NAME.bloodsong?.dataValues.RangedDamageAmp],
			},
			calculate() {
				return {
					f3: { value: 0 },
					f4: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.bloodsong?.dataValues.StealthWardCap },
					lolcalcChampRange: {
						value: [ITEMS_BY_NAME.bloodsong?.dataValues.MeleeDamageAmp, ITEMS_BY_NAME.bloodsong?.dataValues.RangedDamageAmp],
					},
				};
			},
			meta: {
				SpellbladeDamage: {
					type: VariableType.physical,
				},
				lolcalcChampRange: {
					displayedName: 'DamageIncrease',
					isCustom: true,
					isPercentage: true,
					multiplier: 100,
					resultsMultiplier: 100,
				},
			},
			uninteresting: ['f3', 'f4', 'f5', 'f6', 'StealthWardCap', 'MeleeDamageAmp', 'RangedDamageAmp', 'DebuffDuration'],
		}),
		preplaceTextInventory(value) {
			return value.replace('%i:meleeActive% @MeleeDamageAmp*100@ % / %i:rangedActive% @RangedDamageAmp*100@%', '@lolcalcChampRange@');
		},
	},
	[ITEM_NAME_TO_ID.voltaicCyclosword]: {
		internalDataProperties: ['firmanent'],
		setupData(self) {
			self.internalItemData.value.firmanent = clamp(0, self.internalItemData.value.firmanent ?? 0, 1);
			return { firmanent: 0 };
		},
		imgActive(internalData: { firmanent: number }) {
			return internalData.firmanent;
		},
		variables: defineVariables({
			known: {
				f1: [],
				PercentHPDamage: [],
			},
			calculate(_self, target) {
				const { PercentCurrentHPMelee, PercentCurrentHPRanged } = ITEMS_BY_NAME.voltaicCyclosword?.dataValues ?? {};
				const currentHealth = target ? Math.min(target.currentHealth.value, target.stats.value.total.hp) : 0;
				return {
					f1: { value: 0 },
					PercentHPDamage: {
						value: [(currentHealth * PercentCurrentHPMelee) / 100, (currentHealth * PercentCurrentHPRanged) / 100],
					},
				};
			},
			meta: {
				PercentHPDamage: {
					isCustom: true,
				},
			},
			uninteresting: ['f1', 'LethalityBonusDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged, itemPassivesStats }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'voltaicCyclosword'>).firmanent) {
						const value = itemVariableValue('LethalityBonusModMeleeRangedSplit', {
							item: ITEMS_BY_NAME.voltaicCyclosword,
							isRanged: isRanged ?? false,
						});
						if (value.value === undefined) {
							console.warn('[ITEM_SPECIFICS voltaicCyclosword] failed to calculate firmanent lethality', value);
						} else {
							calculatedVariables.voltaicLethality = value.value as number;
							itemPassivesStats.lethality += calculatedVariables.voltaicLethality;
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.solsticeSleigh]: {
		PASSIVE_BONUS_MS: ((progress) => {
			const bonusMS = itemVariableValue('MoveSpeedBuff', {
				item: ITEMS_BY_NAME.solsticeSleigh,
			});

			if (typeof bonusMS.value === 'number') {
				return bonusMS.value * progress;
			}

			console.warn('[ITEM_SPECIFICS solstice sleigh] failed to calculate bonus MS', bonusMS);
			return Number.NaN;
		}) satisfies IDeriveProgressFn,
		internalDataProperties: ['sledding'],
		setupData(self) {
			self.internalItemData.value.sledding = clamp(0, self.internalItemData.value.sledding ?? 0, 100);
			return {
				sledding: 0,
			};
		},
		imgActive(internalData: { sledding: number }) {
			return internalData.sledding;
		},
		variables: defineVariables({
			known: {
				f3: [],
				f5: [],
				f6: [ITEMS_BY_NAME.solsticeSleigh?.dataValues.StealthWardCap],
				BonusMS: [],
			},
			calculate(self) {
				return {
					f3: { value: 0 },
					f5: { value: 0 },
					f6: { value: ITEMS_BY_NAME.solsticeSleigh?.dataValues.StealthWardCap },
					BonusMS: {
						value: self.stats.value.variables.solsticeSleighBonusMS ?? 0,
					},
				};
			},
			meta: {
				BonusHealthBuff: {
					type: VariableType.heal,
				},
				BonusMS: {
					isCustom: true,
					resultsIsPercentage: true,
				},
			},
			uninteresting: ['f3', 'f5', 'f6', 'StealthWardCap', 'BuffDuration', 'MoveSpeedBuff'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, _stats, { calculatedVariables }) {
					calculatedVariables.solsticeSleighBonusMS = ITEM_SPECIFICS[ITEM_NAME_TO_ID.solsticeSleigh].PASSIVE_BONUS_MS((self.internalItemData.value as IInternalItemDataOf<'solsticeSleigh'>).sledding);
					calculatedVariables.totalBonusPercentMoveSpeed += calculatedVariables.solsticeSleighBonusMS / 100;
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.scoutsSlingshot]: {
		variables: defineVariables({
			meta: {
				DamageAmount: {
					type: VariableType.magic,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.recurveBow]: {
		variables: defineVariables({
			meta: {
				OnHitDamage: {
					type: VariableType.physical,
				},
			},
		}),
		basicAttackVars(_self, { onHit }) {
			onHit.push({ type: VariableType.physical, value: ITEMS_BY_NAME.recurveBow?.dataValues.OnHitDamage });
		},
	},
	[ITEM_NAME_TO_ID.sheen]: {
		variables: defineVariables({
			meta: {
				SpellbladeDamage: {
					type: VariableType.physical,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.hextechAlternator]: {
		variables: defineVariables({
			meta: {
				DamageAmount: {
					type: VariableType.magic,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.crimsonLucidity]: {
		internalDataProperties: ['noxianHaste'],
		setupData(self) {
			self.internalItemData.value.noxianHaste = clamp(0, self.internalItemData.value.noxianHaste ?? 0, 1);
			return { noxianHaste: 0 };
		},
		variables: defineVariables({
			uninteresting: ['Duration', 'SummonerHaste'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, { isRanged }, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'crimsonLucidity'>).noxianHaste) {
						const moveSpeedPercent = itemVariableValue('MSAmount', {
							item: ITEMS_BY_NAME.crimsonLucidity,
							isRanged: isRanged ?? false,
						});
						if (typeof moveSpeedPercent.value === 'number') {
							calculatedVariables.crimsonLucidityMSPercent = moveSpeedPercent.value;
							calculatedVariables.totalBonusPercentMoveSpeed += calculatedVariables.crimsonLucidityMSPercent;
						} else {
							console.warn('[ITEM_SPECIFICS crimson lucidty] failed to calculate move speed', moveSpeedPercent);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.rfc]: {
		internalDataProperties: ['sharpshooter'],
		setupData(self) {
			self.internalItemData.value.sharpshooter = clamp(0, self.internalItemData.value.sharpshooter ?? 0, 1);
			return { sharpshooter: 0 };
		},
		variables: defineVariables({
			meta: {
				BonusDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['RangePercentIncrease'],
		}),
		calculateHooks: {
			onTotalPreMultipliers: {
				handler(self, { totalPreMultipliersStats, totalMultipliersStats, itemPassivesStats }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'rfc'>).sharpshooter) {
						/* not sure about the floor here, it fixes some results but not all. Also Akali passive reimplements this logic, make sure to update it if there are any changes */
						totalMultipliersStats.attackRange = Math.min(ITEMS_BY_NAME.rfc?.dataValues.MaxRangeIncrease, Math.floor(totalPreMultipliersStats.attackRange * ITEMS_BY_NAME.rfc?.dataValues.RangePercentIncrease));
						itemPassivesStats.attackRange ??= 0;
						itemPassivesStats.attackRange += totalMultipliersStats.attackRange;
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.kaenicRookern]: {
		variables: defineVariables({
			meta: {
				ShieldCalc: {
					type: VariableType.magicShield,
				},
			},
			uninteresting: ['OutOfCombatDuration'],
		}),
	},
	[ITEM_NAME_TO_ID.hextechGunblade]: {
		internalDataProperties: ['lBolt'],
		setupData(self) {
			self.internalItemData.value.lBolt = clamp(0, self.internalItemData.value.lBolt ?? 0, 1);
			return { lBolt: 0 };
		},
		variables: defineVariables({
			meta: {
				ActiveDamage: {
					type: VariableType.magic,
					modifyMeta: {
						source: 'itemActive',
					},
				},
				SlowAmount: {
					type: VariableType.affectedBySlowResist,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.stormrazor]: {
		internalDataProperties: ['bolt'],
		setupData(self) {
			self.internalItemData.value.bolt = clamp(0, self.internalItemData.value.bolt ?? 0, 1);
			return { bolt: 0 };
		},
		variables: defineVariables({
			meta: {
				TotalProcDamage: {
					type: VariableType.magic,
				},
			},
			uninteresting: ['BuffStrength', 'BuffDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, _args, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'stormrazor'>).bolt) {
						const moveSpeedPercent = ITEMS_BY_NAME.stormrazor?.dataValues.BuffStrength;
						if (typeof moveSpeedPercent === 'number') {
							calculatedVariables.stormrazorMSPercent = moveSpeedPercent;
							calculatedVariables.totalBonusPercentMoveSpeed += calculatedVariables.stormrazorMSPercent;
						} else {
							console.warn('[ITEM_SPECIFICS stormrazor] failed to calculate move speed', moveSpeedPercent);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.mercurialScimitar]: {
		internalDataProperties: ['quicksilver'],
		setupData(self) {
			self.internalItemData.value.quicksilver = clamp(0, self.internalItemData.value.quicksilver, 1);
			return { quicksilver: 0 };
		},
		variables: defineVariables({
			uninteresting: ['MSDuration'],
		}),
		calculateHooks: {
			preItemTotal: {
				handler(self, _args, { calculatedVariables }) {
					if ((self.internalItemData.value as IInternalItemDataOf<'mercurialScimitar'>).quicksilver) {
						const moveSpeedPercent = ITEMS_BY_NAME.mercurialScimitar?.dataValues.MoveSpeed;
						if (typeof moveSpeedPercent === 'number') {
							calculatedVariables.mercurialMSPercent = moveSpeedPercent;
							calculatedVariables.totalMultiplicativeMoveSpeed = combineCompounding(calculatedVariables.totalMultiplicativeMoveSpeed ?? 0, calculatedVariables.mercurialMSPercent);
						} else {
							console.warn('[ITEM_SPECIFICS mercurial scimitar] failed to calculate move speed', moveSpeedPercent);
						}
					}
				},
			},
		},
	},
	[ITEM_NAME_TO_ID.titanicHydra]: {
		variables: defineVariables({
			meta: {
				OnHitDamageCalc: {
					type: VariableType.physical,
				},
				ConeDamageCalc: {
					type: VariableType.physical,
				},
				CalcValueC: {
					type: VariableType.physical,
				},
				CalcValueD: {
					type: VariableType.physical,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.bloodthirster]: {
		variables: defineVariables({
			meta: {
				OvershieldCalc: {
					type: VariableType.shield,
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.axiomArc]: {
		variables: defineVariables({
			uninteresting: ['ResetWindow'],
		}),
	},
	[ITEM_NAME_TO_ID.profaneHydra]: {
		variables: defineVariables({
			meta: {
				CleaveDamage: {
					type: VariableType.physical,
				},
				SlashDamageBase: {
					type: VariableType.physical,
					modifyMeta: {
						source: 'itemActive',
					},
				},
			},
		}),
	},
	[ITEM_NAME_TO_ID.collector]: {
		variables: defineVariables({
			uninteresting: ['ExecuteThreshold', 'GoldAmount'],
		}),
	},
	[ITEM_NAME_TO_ID.shadowflame]: {
		variables: defineVariables({
			uninteresting: ['HealthThreshold', 'SpellItemDamageAmp'],
		}),
		damageIOVars(self, vars, damageTarget) {
			const targetMaxHp = damageTarget?.stats.value.total.hp ?? 0;
			vars.dealt.shadowflameCrit = Boolean(damageTarget && targetMaxHp > 0 && Math.min(damageTarget.currentHealth.value, targetMaxHp) / targetMaxHp < ITEMS_BY_NAME.shadowflame?.dataValues.HealthThreshold);
			vars.dealt.shadowflameCritBonus = ITEMS_BY_NAME.shadowflame?.dataValues.SpellItemDamageAmp * (1 + self.stats.value.bonus.critDamageMultiplier);
		},
	},
	[ITEM_NAME_TO_ID.ga]: {
		variables: defineVariables({
			known: {
				Health: [],
			},
			calculate(self) {
				return {
					Health: {
						value: self.stats.value.baseOnLevel.hp * ITEMS_BY_NAME.ga.effectAmount[0]!,
					},
				};
			},
			meta: {
				Health: {
					/* technically a heal but grievous wounds seems to go away/expires anyway when it resurrects */
					isCustom: true,
				},
			},
			uninteresting: ['Effect1Amount', 'Effect2Amount', 'Effect4Amount'] as any[],
		}),
	},
} satisfies IHypotheticalItemSpecifics;

export type TItemSpecifics = typeof ITEM_SPECIFICS;
export type IHypotheticalItemSpecifics = {
	[K in keyof TItems]?: IItemSpecific<K>;
};

export type IItemSpecific<T extends keyof TItems = keyof TItems> = IProviderGroupImageText &
	IProviderGroupInternalItemData & {
		/**
		 * whether to show the green dot that the item is active in the top right corner of the image
		 * when array, the indicator dot will be split in half and colored based on the array 1/2 being trueish, useful for youmuu
		 */
		imgActive?: (internalData: any, self: DamageSource) => [number | boolean, number | boolean] | number | boolean;
		calculateHooks?: ICalculateChampionStatsHookSource;
		variables?: ISpecificVariablesTyped<Exclude<DetectItemVariables<TItems[T]>, 'Cooldown'>, undefined, 'item'>;
		effectOntoTargetVars?: IEffectOntoTargetVarsHook;
		damageIOVars?: IDamageIOVarsHook;
		basicAttackVars?: IBasicAttackVarsHook;
		modifyVariable?: IItemModifyVariable[];
		/**
		 * called in `scripts/updateData`, if present the inventory text will be added/replaced based on the returned by this `textShop` (that's passed as the `value`)
		 * ATM done only for textShop and textInventory, used for redemption, which by default shows `\@HealMin\@ - \@HealMax\@` that depends on ally level. Calculator gives an option to set ally's level to a concrete value so we should display the heal for selected ally level
		 */
		preplaceTextInventory?: (value: string) => string;
		[key: string]: any;
	};

interface IItemModifyVariable {
	type: VariableType[];
	handler: IItemModifyVariableFunction;
	priority?: number;
	/** if true, this modify variable function will be applied when the item is present on the `DamageSource.damageCalculationTarget` */
	isTargetItem?: boolean;
}

export interface IItemModifyVariableFunction {
	(value: number, meta: IVariableModifyMeta, self: DamageSource, damageTarget?: DamageSource): number;
}

const RANGED_ONLY_ITEMS_SET = new Set<string>(RANGED_ONLY_ITEMS);
const UPGRADED_SUPPORT_ITEMS_SET = new Set<string>(UPGRADED_SUPPORT_ITEMS);

function unwrapInventory(inventory: (IItem | undefined)[]): (IItem | undefined)[] {
	const raw = toRaw(inventory);
	if (raw !== inventory) {
		/* track array mutations via ARRAY_ITERATE_KEY once so callers inside computed() stay reactive without per-element proxy traps */
		void inventory.includes(undefined);
	}
	return raw;
}

function hasInventoryItem(inventory: (IItem | undefined)[]): boolean {
	for (let i = 0; i < inventory.length; i++) {
		if (inventory[i]) {
			return true;
		}
	}
	return false;
}

function collectConsumedComponents(itemId: string, inventory: (IItem | undefined)[], consumedInventoryIndexes: number[] | undefined, inComponent: boolean): number[] | undefined {
	if (inComponent) {
		for (let i = 0; i < inventory.length; i++) {
			if (inventory[i]?.id === itemId && !consumedInventoryIndexes?.includes(i)) {
				if (consumedInventoryIndexes) {
					consumedInventoryIndexes.push(i);
				} else {
					consumedInventoryIndexes = [i];
				}
				return consumedInventoryIndexes;
			}
		}
	}

	const from = ITEMS[itemId]!.from;
	if (from) {
		for (let i = 0; i < from.length; i++) {
			consumedInventoryIndexes = collectConsumedComponents(from[i]!, inventory, consumedInventoryIndexes, true);
		}
	}

	return consumedInventoryIndexes;
}

export function calculateItemDiscount(itemId: string, inventory: (IItem | undefined)[], inComponent = false, consumedInventoryIndexes?: number[]): number {
	const rawInventory = unwrapInventory(inventory);
	if (!inComponent && (!ITEMS[itemId]!.from?.length || !hasInventoryItem(rawInventory))) {
		return 0;
	}

	const startLength = consumedInventoryIndexes?.length ?? 0;
	const consumed = collectConsumedComponents(itemId, rawInventory, consumedInventoryIndexes, inComponent);
	if (!consumed) {
		return 0;
	}

	let discount = 0;
	for (let i = startLength; i < consumed.length; i++) {
		discount += ITEMS[rawInventory[consumed[i]!]!.id]!.gold.total;
	}
	return discount;
}

export function consumeItemComponents(itemId: string, inventory: (IItem | undefined)[], consumedInventoryIndexes?: number[], inComponent = false): number[] {
	const rawInventory = unwrapInventory(inventory);
	if (!inComponent && (!ITEMS[itemId]!.from?.length || !hasInventoryItem(rawInventory))) {
		return consumedInventoryIndexes ?? [];
	}

	return collectConsumedComponents(itemId, rawInventory, consumedInventoryIndexes, inComponent) ?? [];
}

export function itemBuyability(item: IItem, target: DamageSource | undefined, consumeComponents = true, transformBoots = false, isMove = false): IShopItem['buyability'] {
	if (!target) {
		return 1;
	}

	const roleQuest = target.roleQuest.value;
	if (
		(RANGED_ONLY_ITEMS_SET.has(item.id) && target.champion.value && target.champion.value.id !== 'Jayce' && !target.stats.value.isRanged) ||
		(!transformBoots && roleQuest !== 'mid' && item.isBoots && item.epicness === 7) ||
		(roleQuest !== 'support' && UPGRADED_SUPPORT_ITEMS_SET.has(item.id))
	) {
		return -1;
	}

	const rawInventory = unwrapInventory(target.items.value);
	if (!hasInventoryItem(rawInventory)) {
		return 1;
	}

	const consumedIndexes = consumeComponents && item.from?.length ? collectConsumedComponents(item.id, rawInventory, undefined, false) : undefined;

	const itemGroups = item.itemGroups;
	if (itemGroups?.length && !(transformBoots && isMove && item.isBoots)) {
		for (let i = 0; i < rawInventory.length; i++) {
			if (consumedIndexes?.includes(i)) {
				continue;
			}
			const boughtGroups = rawInventory[i]?.itemGroups;
			if (!boughtGroups?.length) {
				continue;
			}
			for (let j = 0; j < boughtGroups.length; j++) {
				if (itemGroups.includes(boughtGroups[j]!)) {
					return -1;
				}
			}
		}
	}

	if (!isMove) {
		let hasEmptySlot = rawInventory.length < 6;
		if (!hasEmptySlot) {
			for (let i = 0; i < 6; i++) {
				if (!rawInventory[i] || consumedIndexes?.includes(i)) {
					hasEmptySlot = true;
					break;
				}
			}
		}
		if (!hasEmptySlot && (roleQuest !== 'bot' || (rawInventory[6] && !consumedIndexes?.includes(6)))) {
			return 0;
		}
	}

	return 1;
}

function calculateKrakenSlayerDamage(self: DamageSource, target?: DamageSource): number | [number, number] | undefined {
	const damage = itemVariableValue('DamageAmount', {
		item: ITEMS_BY_NAME.krakenSlayer,
		damageSource: self,
		isRanged: self.stats.value.isRanged,
	});
	if (damage.value === undefined) {
		return;
	}
	const maxMultiplier = (ITEMS_BY_NAME.krakenSlayer?.dataValues as any)[ITEMS_BY_NAME.krakenSlayer?.itemCalculations.MaximumDamage.mMultiplier.mDataValue!];
	const targetMissingHpPercent = target ? (target.currentHealth.value ? Math.max(0, target.stats.value.total.hp - target.currentHealth.value) / Math.max(target.stats.value.total.hp, 1) : 1) : 1;
	const damageMultiplier = 1 + (maxMultiplier - 1) * targetMissingHpPercent;

	return Array.isArray(damage.value) ? [(damage.value as number[])[0]! * damageMultiplier, (damage.value as number[])[1]! * damageMultiplier] : (damage.value as number) * damageMultiplier;
}
