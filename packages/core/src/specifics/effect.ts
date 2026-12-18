import type { IEffectData, TEffects } from '@lolcalc/data';
import { CONSTS, EFFECTS, ITEMS_BY_NAME, STAT_ICON, useChampion } from '@lolcalc/data';
import type { IChampion, IChampionId } from '@lolcalc/data/types.js';
import type { IDamageIOVars, IStatsCalculationEffectVars, IVariableModifyMeta } from '@lolcalc/shared';
import { AbilityType, EffectObjectName, GRIEVOUS_WOUND_ITEMS, ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import { clamp, roundNumber } from '@lolcalc/shared/utils.ts';
import { addMultiplicative, combineCompounding } from '../calculate/util.ts';
import type { DamageSource, IBasicAttackVarsHook, ICalculateChampionStatsHookSource, IDamageSourceEffect, IOverrides } from '../DamageSource.ts';
import type { IEffectAbilityId, IGameAbilityId } from '../GameAbilityId.ts';
import { GameAbilityId } from '../GameAbilityId.ts';
import type { DetectItemVariables } from '../types';
import { championAbilityVariableValue, itemVariableValue } from '../variables/game.ts';
import { getLoadedChampionSpecific, useChampionSpecific } from './championLoader.ts';
import { DRAGON_SPECIFICS } from './dragon.ts';
import { EFFECTS_META } from './effectsMeta.ts';
import type { IDeriveProgressFn, IEffectControlsProps, IExtraOnValueUpdate, IInternalDataOf, IInternalDragonDataOf, IInternalItemDataOf, ISelectEffectSourceProps, ISpecificVariables } from './index.ts';
import { defineVariables, HOOK_PRIORITIES } from './index.ts';
import { ITEM_SPECIFICS } from './item.ts';

const MeleeRangedEnumOptions = {
	none: 0,
	melee: 1,
	ranged: 2,
};

/** specific effects' helpers, utils and calculations */
export const EFFECT_SPECIFICS = {
	[EffectObjectName.ghost]: defineEffectSpecific<[ghost: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, _stats, { calculatedVariables }) {
					const bonusMs = championAbilityVariableValue('MovespeedMod', {
						abilityKey: 'passive',
						abilityVariant: (EFFECTS as TEffects)[EffectObjectName.ghost],
						allAbilitiesVariants: [],
						damageSource: { level: { value: self.level.value } } as DamageSource,
					});
					if (typeof bonusMs.value === 'number') {
						calculatedVariables.totalBonusPercentMoveSpeed += bonusMs.value;
					} else {
						console.warn('[EFFECT_SPECIFICS ghost] failed to calculate bonus ms');
					}
				},
			},
		},
	}),
	[EffectObjectName.cleanse]: defineEffectSpecific<[cleanse: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { calculatedVariables }) {
					calculatedVariables.tenacityBucketB = addMultiplicative(calculatedVariables.tenacityBucketB, (EFFECTS as TEffects)[EffectObjectName.cleanse].dataValues.TenacityValue[1]!);
				},
				priority: HOOK_PRIORITIES.onTotalPreMultipliers.cleanse,
			},
		},
	}),
	[EffectObjectName.heal]: defineEffectSpecific<[heal: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			preItemTotal: {
				handler(_self, _stats, { calculatedVariables }) {
					calculatedVariables.totalMultiplicativeMoveSpeed = combineCompounding(calculatedVariables.totalMultiplicativeMoveSpeed, (EFFECTS as TEffects)[EffectObjectName.heal].dataValues.MoveSpeed[1]!);
				},
			},
		},
	}),
	[EffectObjectName.exhaust]: defineEffectSpecific<[exhaust: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		variables: defineVariables({
			known: {
				Slow: [],
				SlowDuration: [],
			},
			calculate() {
				return {
					Slow: {
						value: (EFFECTS as TEffects).summonerExhaust.dataValues.Slow[1],
					},
					SlowDuration: {
						value: (EFFECTS as TEffects).summonerExhaust.dataValues.DebuffDuration[1]!,
					},
				};
			},
			meta: {
				Slow: {
					type: VariableType.affectedBySlowResist,
					resultsIsPercentage: true,
				},
				SlowDuration: {
					type: VariableType.affectedByTenacity,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs }) {
					const slow = (EFFECTS as TEffects).summonerExhaust.dataValues.Slow[1]! / 100;
					debuffs.percentageMSSlow.push(slow);
				},
			},
		},
		damageIOVars(_self, vars) {
			const reduction = (EFFECTS as TEffects).summonerExhaust.dataValues.DamageReduction[1]! / 100;
			vars.dealt.reductionMult *= 1 - reduction;
		},
	}),
	[EffectObjectName.hextechSoulSlow]: defineEffectSpecific<[taggedByLightning: number, isRanged?: number, bonusAD?: number, totalAP?: number, bonusHP?: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100), data?.[1] !== undefined ? Math.max(0, data[1]) : undefined, Math.max(0, data?.[2] ?? 0), Math.max(0, data?.[3] ?? 0), Math.max(0, data?.[4] ?? 0)];
		},
		maxValue: 100,
		imgText(_data, self): number {
			return Math.round(self.stats.value.effectVars.hextechSoulSlow ?? 0);
		},
		variables: simpleSlowEffectVariables('hextechSoulSlow'),
		setupDataFromDragonData(damageSource) {
			const { hextechTagged } = damageSource.internalDragonData.value as IInternalDragonDataOf<'Hextech', 'soul'>;
			if (hextechTagged) {
				const { isRanged, total, bonus } = damageSource.stats.value;
				return [hextechTagged, isRanged ? 1 : 0, bonus.attackDamage, total.abilityPower, bonus.hp];
			}
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.hextechSoulSlow ?? 0;
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.dragonSoul.value !== 'Hextech') {
					return 'hextech soul not set';
				}
			},
		},
		effectControls: {
			refresh(source) {
				const effect = source.getEffect(EffectObjectName.hextechSoulSlow)?.[0] ?? source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.hextechSoulSlow), [100]);

				if (effect.source.value) {
					const {
						isRanged,
						bonus: { attackDamage, hp },
						total: { abilityPower },
					} = effect.source.value.stats.value;
					effect.data.value[1] = isRanged ? 1 : isRanged === false ? 0 : undefined;
					effect.data.value[2] = attackDamage;
					effect.data.value[3] = abilityPower;
					effect.data.value[4] = hp;
				} else {
					effect.data.value[1] = undefined;
					effect.data.value[2] = 0;
					effect.data.value[3] = 0;
					effect.data.value[4] = 0;
				}
			},
			currentlySnapshot(effectData) {
				return `calculating using: <scalehealth>${roundNumber(effectData?.[4] ?? 0, 3)} bonus %i:${STAT_ICON.hp}%</scalehealth> | <scaleap>${roundNumber(effectData?.[3] ?? 0, 3)} %i:${STAT_ICON.abilityPower}%</scaleap> | <scalead>${roundNumber(effectData?.[2] ?? 0, 3)} bonus %i:${STAT_ICON.attackDamage}%</scalead>`;
			},
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs, effectVars }) {
					const effect = self.getEffect(EffectObjectName.hextechSoulSlow)?.[0];
					if (effect) {
						const [progress, isRanged, bonusAD, totalAP, bonusHP] = effect.data.value;
						effectVars.hextechSoulSlow = DRAGON_SPECIFICS.Hextech.soul.calculateSlow(progress, isRanged === 1, bonusAD, totalAP, bonusHP);
						debuffs.percentageMSSlow.push(effectVars.hextechSoulSlow / 100);
					}
				},
			},
		},
	}),
	[EffectObjectName.stun]: defineEffectSpecific<[isStunned: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		// TODO unused for now, only rune unflinching will need it?
	}),
	[EffectObjectName.slowFlat]: defineEffectSpecific<[slowedByFlat: number]>({
		minValue: 0,
		maxValue: Number.POSITIVE_INFINITY,
		setupData(data) {
			return [Math.max(0, data?.[0] ?? 0)];
		},
		imgText(data) {
			return data[0];
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs }) {
					const effect = self.getEffect(EffectObjectName.slowFlat)?.[0];
					if (effect?.data.value[0]) {
						debuffs.flatMSSlow.push(effect.data.value[0]);
					}
				},
			},
		},
	}),
	[EffectObjectName.slowPercent]: defineEffectSpecific<[slowedByPercent: number]>({
		setupData(data) {
			return [Math.max(0, data?.[0] ?? 0)];
		},
		imgText(data) {
			return `${data[0]}%`;
		},
		deriveProgressValue: (value) => value,
		variables: simpleSlowEffectVariables('lolcalcPercentSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs, effectVars }) {
					const effect = self.getEffect(EffectObjectName.slowPercent)?.[0];
					if (effect?.data.value[0]) {
						effectVars.lolcalcPercentSlow = effect.data.value[0] / 100;
						debuffs.percentageMSSlow.push(effectVars.lolcalcPercentSlow);
					}
				},
			},
		},
	}),
	[EffectObjectName.grievousWounds]: defineEffectSpecific<[gWounds: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		appliedByItems: GRIEVOUS_WOUND_ITEMS.map((itemId) => GameAbilityId.build(AbilityType.item, itemId)),
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'brambleVest'>).gWounds) {
				const item = damageSource.items.value.find((item) => item && (GRIEVOUS_WOUND_ITEMS as string[]).includes(item.id));
				const strength = item?.dataValues?.GrievousAmount;
				if (strength !== CONSTS.defaultGrievous) {
					console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.grievousWounds}] grievous wounds item gives a different than default grievous value`, item);
				}
				return [1];
			}
		},
		onValueUpdate(value, self) {
			if (value) {
				const effect = self.getEffect(EffectObjectName.grievousWoundsPercent)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
			}
		},
		modifyVariable: {
			type: [VariableType.heal, VariableType.hpRegen],
			handler(value) {
				return value * (typeof value === 'number' ? 1 - CONSTS.defaultGrievous : 1);
			},
		},
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs }) {
					debuffs.grievousWounds = CONSTS.defaultGrievous;
				},
			},
		},
	}),
	[EffectObjectName.grievousWoundsPercent]: defineEffectSpecific<[gWounds: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100)];
		},
		imgText(data) {
			return `${data[0]}%`;
		},
		deriveProgressValue: (value) => value,
		onValueUpdate(value, self) {
			if (value) {
				const effect = self.getEffect(EffectObjectName.grievousWounds)?.[0];
				if (effect) {
					effect.data.value[0] = 0;
				}
			}
		},
		modifyVariable: {
			type: [VariableType.heal, VariableType.hpRegen],
			handler(value, _meta, effectData) {
				return value * (typeof value === 'number' ? 1 - effectData[0] / 100 : 1);
			},
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs }) {
					const effect = self.getEffect(EffectObjectName.grievousWoundsPercent)?.[0];
					if (effect) {
						debuffs.grievousWounds = effect.data.value[0] / 100;
					}
				},
			},
		},
	}),
	[EffectObjectName.shurelyaInspiringSpeech]: defineEffectSpecific<[isInspired: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, _args, { calculatedVariables }) {
					/* checked and it doesn't stack */
					if (!(self.internalItemData.value as IInternalItemDataOf<'shurelya'>).iSpeech) {
						calculatedVariables.totalBonusPercentMoveSpeed += ITEMS_BY_NAME.shurelya?.dataValues.ActiveMoveSpeed;
					}
				},
			},
		},
	}),
	[EffectObjectName.ardentSanctify]: defineEffectSpecific<[isSanctified: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { itemPassivesStats }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'ardentCenser'>).sanctify) {
						ITEM_SPECIFICS[ITEM_NAME_TO_ID.ardentCenser].calculatePassive(itemPassivesStats);
					}
				},
			},
		},
		basicAttackVars(self, { onHit }) {
			if (!(self.internalItemData.value as IInternalItemDataOf<'ardentCenser'>).sanctify) {
				onHit.push({ type: VariableType.magic, value: ITEMS_BY_NAME.ardentCenser?.dataValues.OnHitMin });
			}
		},
	}),
	[EffectObjectName.flowingWaterRapids]: defineEffectSpecific<[isRapidsed: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { effectStats }, { calculatedVariables }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'staffOfFlowingWater'>).rapids) {
						ITEM_SPECIFICS[ITEM_NAME_TO_ID.staffOfFlowingWater].calculatePassive(effectStats, calculatedVariables);
					}
				},
			},
		},
	}),
	[EffectObjectName.bandlepipesFanfare]: defineEffectSpecific<[fanfare: number]>({
		setupData(data): [fanfare: number] {
			return [clamp(0, data?.[0] ?? 0, MeleeRangedEnumOptions.ranged)];
		},
		imgText(data) {
			return data[0] === MeleeRangedEnumOptions.melee ? 'm' : data[0] === MeleeRangedEnumOptions.ranged ? 'r' : '';
		},
		calculateHooks: {
			preItemTotal: {
				handler(self, { effectStats }) {
					/* checked and it doesn't stack */
					if ((self.internalItemData.value as IInternalItemDataOf<'bandlepipes'>).fanfare) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.bandlepipesFanfare);
					const attackSpeed = itemVariableValue('AuraAttackSpeed', {
						item: ITEMS_BY_NAME.bandlepipes,
						isRanged: effect?.[0].data.value[0] === MeleeRangedEnumOptions.ranged,
					});
					if (typeof attackSpeed.value === 'number') {
						effectStats.bonusAttackSpeedPercent += attackSpeed.value;
					} else {
						console.warn('[EFFECT_SPECIFICS Bandlepipes] failed to calculate bonus attack speed');
					}
				},
			},
		},
		enumOptions: MeleeRangedEnumOptions,
		maxValue: MeleeRangedEnumOptions.ranged,
	}),
	[EffectObjectName.knightsVowSacrifice]: defineEffectSpecific<[hasSacrifice: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		damageIOVars(_self, vars) {
			vars.taken.postMitigationMult *= 1 - ITEMS_BY_NAME.knightsVow?.dataValues.DamageRedirection;
		},
	}),
	[EffectObjectName.frozenHeartWintersCaress]: defineEffectSpecific<[wCaressed: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'frozenHeart'>).wCaress) {
				return [1];
			}
		},
		variables: defineVariables({
			known: {
				AttackSpeedReduction: [],
			},
			calculate(self) {
				return {
					AttackSpeedReduction: {
						value: self.stats.value.variables.frozenHeartCaress ?? 0,
					},
				};
			},
			meta: {
				AttackSpeedReduction: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			preItemTotal: {
				handler(_self, _stats, { calculatedVariables, debuffs, miscDebug }) {
					/* set here to multiplier, then in postTotal calculated into actual attack speed reduction */
					calculatedVariables.frozenHeartCaress = -1 * ITEMS_BY_NAME.frozenHeart?.dataValues.ASPDSlow;
					debuffs.cripple = addMultiplicative(debuffs.cripple, calculatedVariables.frozenHeartCaress);
					miscDebug.totalAdditiveCripple += calculatedVariables.frozenHeartCaress;
				},
			},
			postTotal: {
				handler(_self, _stats, { calculatedVariables, debuffs, miscDebug }) {
					calculatedVariables.frozenHeartCaress = (debuffs.totalCrippledAttackSpeed * calculatedVariables.frozenHeartCaress!) / (miscDebug.totalAdditiveCripple || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.serpentsFangVenom]: defineEffectSpecific<[shieldReavedBy: number]>({
		setupData(data): [shieldReavedBy: number] {
			return [clamp(0, data?.[0] ?? 0, MeleeRangedEnumOptions.ranged)];
		},
		imgText(data) {
			return data[0] === MeleeRangedEnumOptions.melee ? 'm' : data[0] === MeleeRangedEnumOptions.ranged ? 'r' : '';
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'serpentsFang'>).sVenom) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
		modifyVariable: {
			type: [VariableType.shield],
			handler(value, _meta, effectData) {
				if (typeof value === 'number') {
					const reducePercentage = itemVariableValue('ShieldWoundMeleeRangedSplit' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['serpentsFang']>, {
						item: ITEMS_BY_NAME.serpentsFang,
						isRanged: effectData[0] === MeleeRangedEnumOptions.ranged,
					});
					value *= 1 - (reducePercentage.value as number) / 100;
				}

				return value;
			},
		},
		enumOptions: MeleeRangedEnumOptions,
		maxValue: MeleeRangedEnumOptions.ranged,
	}),
	[EffectObjectName.rylaisRimefrost]: defineEffectSpecific<[isRimefrosted: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'rylaisScepter'>).rimefrost) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('rylaiSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.rylaiSlow = ITEMS_BY_NAME.rylaisScepter?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.rylaiSlow);
				},
			},
		},
	}),
	[EffectObjectName.abyssalMaskUnmake]: defineEffectSpecific<[isUnmade: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'abyssalMask'>).unmake) {
				return [1];
			}
		},
		damageIOVars(_self, vars) {
			vars.taken.ampMult.magic *= 1 + ITEMS_BY_NAME.abyssalMask?.dataValues.DamageAmp;
		},
	}),
	[EffectObjectName.horizonFocusHypershot]: defineEffectSpecific<[isHypershot: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'horizonFocus'>).hypershot) {
				return [1];
			}
		},
		damageIOVars(_self, vars) {
			vars.taken.attackerAdditiveAmp += ITEMS_BY_NAME.horizonFocus?.dataValues.DamageAmp;
		},
	}),
	[EffectObjectName.bloodletterVileDecay]: {
		...defineEffectSpecific<[vileDecayStacks: number]>({
			setupData(data): [vileDecayStacks: number] {
				return [clamp(0, data?.[0] ?? 0, EFFECT_SPECIFICS[EffectObjectName.bloodletterVileDecay].maxValue())];
			},
			imgText(data) {
				return data[0];
			},
			setupDataFromSourceItem(damageSource) {
				if ((damageSource.internalItemData.value as IInternalItemDataOf<'bloodlettersCurse'>).vDecay) {
					return [(damageSource.internalItemData.value as IInternalItemDataOf<'bloodlettersCurse'>).vDecay];
				}
			},
			variables: defineVariables({
				known: {
					Shred: [],
					MagicResistShredded: [],
				},
				calculate(self) {
					return {
						Shred: {
							value: self.stats.value.miscDebug.bloodlettersCurseCarveShred ?? 0,
						},
						MagicResistShredded: {
							value: self.stats.value.effectVars.bloodlettersMRReduced ?? 0,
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
			}),
			calculateHooks: {
				postInit: {
					handler(self, _stats, { debuffs, miscDebug }) {
						const effect = self.getEffect(EffectObjectName.bloodletterVileDecay)?.[0];
						if (effect) {
							miscDebug.bloodlettersCurseCarveShred = effect.data.value[0] * ITEMS_BY_NAME.bloodlettersCurse?.dataValues.ShredPerStack;
							miscDebug.totalAdditiveMRShred += miscDebug.bloodlettersCurseCarveShred;
							debuffs.percentageMRShred = addMultiplicative(debuffs.percentageMRShred, miscDebug.bloodlettersCurseCarveShred);
						}
					},
				},
				postTotal: {
					handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
						if (Number.isNaN(miscDebug.bloodlettersCurseCarveShred)) {
							effectVars.bloodlettersMRReduced = Number.NaN;
						} else {
							effectVars.bloodlettersMRReduced = (debuffs.shreddedMR * miscDebug.bloodlettersCurseCarveShred!) / (miscDebug.totalAdditiveMRShred || 1);
						}
					},
					priority: HOOK_PRIORITIES.postTotal.recordKeeping,
				},
			},
		}),
		maxValue: () => ITEM_SPECIFICS[ITEM_NAME_TO_ID.bloodlettersCurse].MAX_STACKS,
	},
	[EffectObjectName.blackCleaverCarve]: defineEffectSpecific<[carveStacks: number]>({
		maxValue: () => ITEM_SPECIFICS[ITEM_NAME_TO_ID.blackCleaver].MAX_STACKS,
		setupData(data): [carveStacks: number] {
			return [clamp(0, data?.[0] ?? 0, (EFFECT_SPECIFICS[EffectObjectName.blackCleaverCarve].maxValue! as () => number)())];
		},
		imgText(data) {
			return data[0];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'blackCleaver'>).carve) {
				return [(damageSource.internalItemData.value as IInternalItemDataOf<'blackCleaver'>).carve];
			}
		},
		variables: defineVariables({
			known: {
				Shred: [],
				ArmorShredded: [],
			},
			calculate(self) {
				return {
					Shred: {
						value: self.stats.value.miscDebug.blackCleaverCarveShred ?? 0,
					},
					ArmorShredded: {
						value: self.stats.value.effectVars.blackCleaverArmorReduced ?? 0,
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
		}),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs, miscDebug }) {
					const effect = self.getEffect(EffectObjectName.blackCleaverCarve)?.[0];
					if (effect) {
						miscDebug.blackCleaverCarveShred = effect.data.value[0] * ITEMS_BY_NAME.blackCleaver?.dataValues.ShredPerStack;
						miscDebug.totalAdditiveArmorShred += miscDebug.blackCleaverCarveShred;
						debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, miscDebug.blackCleaverCarveShred);
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
					if (Number.isNaN(miscDebug.blackCleaverCarveShred)) {
						effectVars.blackCleaverArmorReduced = Number.NaN;
					} else {
						effectVars.blackCleaverArmorReduced = (debuffs.shreddedArmor * miscDebug.blackCleaverCarveShred!) / (miscDebug.totalAdditiveArmorShred || 1);
					}
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.botrkClawingShadows]: defineEffectSpecific<[isClawed: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'botrk'>).cShadows) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('botrkSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.botrkSlow = ITEMS_BY_NAME.botrk?.dataValues.MoveSpeedMod * -1;
					debuffs.percentageMSSlow.push(effectVars.botrkSlow);
				},
			},
		},
	}),
	[EffectObjectName.zekesConvergenceFrostfireTempest]: defineEffectSpecific<[fTempested: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'zekesConvergence'>).fTempest) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('zekesConvergenceSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.zekesConvergenceSlow = ITEMS_BY_NAME.zekesConvergence?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.zekesConvergenceSlow);
				},
			},
		},
	}),
	[EffectObjectName.celestialOppositionBlessingShattered]: defineEffectSpecific<[mBlessingShattered: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'celestialOpposition'>).mbSlow) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('celestialOppositionSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.celestialOppositionSlow = ITEMS_BY_NAME.celestialOpposition?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.celestialOppositionSlow);
				},
			},
		},
	}),
	[EffectObjectName.randuinsHumility]: defineEffectSpecific<[humiliated: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'randuinsOmen'>).humility) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('randuinSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.randuinSlow = ITEMS_BY_NAME.randuinsOmen?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.randuinSlow);
				},
			},
		},
	}),
	[EffectObjectName.malignanceHatefog]: defineEffectSpecific<[hatefogged: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'malignance'>).hatefog) {
				return [1];
			}
		},
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs }) {
					const mrReduction = itemVariableValue('MagicResistanceShred', {
						item: ITEMS_BY_NAME.malignance,
					});
					if (typeof mrReduction.value === 'number') {
						debuffs.flatMRShred += mrReduction.value;
					} else {
						console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.malignanceHatefog}] failed to calculate flat mr reduction`, mrReduction);
					}
				},
			},
		},
	}),
	[EffectObjectName.imperialMandateCommand]: defineEffectSpecific<[commanded: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate'>).command) {
				return [1];
			}
		},
		damageIOVars(_self, vars) {
			vars.taken.ampMult.all *= 1 + ITEMS_BY_NAME.imperialMandate?.dataValues.DamageAmp;
		},
	}),
	[EffectObjectName.stridebreakerBShockwaveSlow]: defineEffectSpecific<[bShockwaved: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'stridebreaker'>).tBShockwave) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('stridebreakerSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.stridebreakerSlow = ITEMS_BY_NAME.stridebreaker?.dataValues.MSSlow * -1;
					debuffs.percentageMSSlow.push(effectVars.stridebreakerSlow);
				},
			},
		},
	}),
	[EffectObjectName.icebornGauntletFrostField]: defineEffectSpecific<[frostField: number]>({
		setupData(data): [frostField: number] {
			return [clamp(0, data?.[0] ?? 0, MeleeRangedEnumOptions.ranged)];
		},
		imgText(data) {
			return data[0] === MeleeRangedEnumOptions.melee ? 'm' : data[0] === MeleeRangedEnumOptions.ranged ? 'r' : '';
		},
		setupDataFromSourceItem(damageSource): [frostField: number] | undefined {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'icebornGauntlet'>).frostField) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
		enumOptions: MeleeRangedEnumOptions,
		maxValue: MeleeRangedEnumOptions.ranged,
		variables: simpleSlowEffectVariables('icebornGauntletSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { debuffs, effectVars }) {
					const effect = self.getEffect(EffectObjectName.icebornGauntletFrostField)?.[0];
					const slow = itemVariableValue('SlowAmountMeleeRangedSplit', {
						item: ITEMS_BY_NAME.icebornGauntlet,
						isRanged: effect?.data.value[0] === MeleeRangedEnumOptions.ranged,
					});
					if (typeof slow.value === 'number') {
						effectVars.icebornGauntletSlow = slow.value;
						debuffs.percentageMSSlow.push(effectVars.icebornGauntletSlow);
					} else {
						console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.icebornGauntletFrostField}] failed to calculate slow`, slow);
					}
				},
			},
		},
	}),
	[EffectObjectName.bloodsongSpellbladed]: defineEffectSpecific<[bloodsonged: number]>({
		setupData(data): [bloodsonged: number] {
			return [clamp(0, data?.[0] ?? 0, MeleeRangedEnumOptions.ranged)];
		},
		imgText(data) {
			return data[0] === MeleeRangedEnumOptions.melee ? 'm' : data[0] === MeleeRangedEnumOptions.ranged ? 'r' : '';
		},
		setupDataFromSourceItem(damageSource): [bloodsonged: number] | undefined {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'bloodsong'>).bloodsonged) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
		damageIOVars(_self, vars, effectData) {
			vars.taken.ampMult.all *= 1 + (effectData[0] === MeleeRangedEnumOptions.ranged ? ITEMS_BY_NAME.bloodsong?.dataValues.RangedDamageAmp : ITEMS_BY_NAME.bloodsong?.dataValues.MeleeDamageAmp);
		},
		enumOptions: MeleeRangedEnumOptions,
		maxValue: MeleeRangedEnumOptions.ranged,
	}),
	[EffectObjectName.seryldaBitterCold]: defineEffectSpecific<[bitterCold: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'seryldasGrudge'>).bitterCold) {
				return [1];
			}
		},
		componentTooltip: "The slow will be applied regardless of the target's current hp",
		variables: simpleSlowEffectVariables('seryldaSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.seryldaSlow = ITEMS_BY_NAME.seryldasGrudge?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.seryldaSlow);
				},
			},
		},
	}),
	[EffectObjectName.gunbladeLightningBolt]: defineEffectSpecific<[lightningBolt: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'hextechGunblade'>).lBolt) {
				return [1];
			}
		},
		variables: simpleSlowEffectVariables('hextechGunbladeSlow'),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					effectVars.hextechGunbladeSlow = ITEMS_BY_NAME.hextechGunblade?.dataValues.SlowAmount;
					debuffs.percentageMSSlow.push(effectVars.hextechGunbladeSlow);
				},
			},
		},
	}),
	[EffectObjectName.amumuPCursedTouch]: defineEffectSpecific<[isCursed: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Amumu'>).applyPassive];
		},
		damageIOVars(_self, vars, _effectData, effect) {
			if (effect.champion.value?.id === 'Amumu') {
				const damageAmp = championAbilityVariableValue('DamageAmp', {
					abilityKey: 'passive',
					abilityVariant: (effect.champion.value as IChampion).abilities.passive.variants[0]!,
				});
				if (typeof damageAmp.value === 'number') {
					vars.taken.amumuCurseTrueDamageRatio = damageAmp.value;
				} else {
					console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.amumuPCursedTouch}] failed to calculate passive damage amp`, damageAmp);
				}
			}
		},
	}),
	[EffectObjectName.jannaPTailwind]: defineEffectSpecific<[isTailwinded: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { calculatedVariables }) {
					const effect = self.getEffect(EffectObjectName.jannaPTailwind)?.[0];
					if (effect?.champion.value?.id === 'Janna') {
						const bonusMS = championAbilityVariableValue('MSPercentAlly', {
							abilityKey: 'passive',
							abilityVariant: (effect.champion.value as IChampion).abilities.passive.variants[0]!,
						});
						if (typeof bonusMS.value === 'number') {
							calculatedVariables.totalBonusPercentMoveSpeed += bonusMS.value;
						} else {
							console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.jannaPTailwind}] failed to calculate passive ms`, bonusMS);
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.apheliosGravitumSlow]: defineEffectSpecific<[gravitumed: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100)];
		},
		maxValue: 100,
		imgText(_data, self) {
			return Math.round(self.stats.value.effectVars.apheliosGravitumSlow ?? 0);
		},
		setupDataFromInternalData(damageSource) {
			const { gravitumSlowProgress } = damageSource.internalData.value as IInternalDataOf<'Aphelios'>;
			if (getLoadedChampionSpecific('Aphelios')?.q.gravitumSlowApplicable(damageSource.abilityVariantsIndexes.value) && gravitumSlowProgress) {
				return [gravitumSlowProgress];
			}
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.apheliosGravitumSlow ?? 0;
		},
		damageSourceOverrides: {
			abilityVariants: {
				/* hardcoded gravitum variant index (2); keep in sync with `Aphelios.ts` (`WEAPON_NAME_TO_VARIANT_INDEX.gravitum`) and `effectsMeta.ts` */
				q: 2,
			},
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.apheliosGravitumSlow)?.[0];
					const aphelios = effect?.champion.value?.id === 'Aphelios' ? getLoadedChampionSpecific('Aphelios') : undefined;
					if (aphelios && effect!.data.value[0]) {
						effectVars.apheliosGravitumSlow = aphelios.q.calculateGravitumSlow(effect!.champion.value as IChampion, effect!.data.value[0]);
						debuffs.percentageMSSlow.push(effectVars.apheliosGravitumSlow / 100);
					}
				},
			},
		},
	}),
	[EffectObjectName.ashePFrostShot]: defineEffectSpecific<[frostShot: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100)];
		},
		maxValue: 100,
		imgText(_data, self) {
			return `${Math.round((self.stats.value.effectVars.ashePSlow ?? 0) * 100)}%`;
		},
		deriveProgressValue: (_value, self) => {
			return (self?.stats.value.effectVars.ashePSlow ?? 0) * 100;
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Ashe'>).frostShot];
		},
		watch(effect) {
			return effect.source.value?.level.value;
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Ashe' satisfies IChampionId)) {
					return "it's not Ashe";
				}
			},
		},
		variables: simpleSlowEffectVariables('ashePSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.ashePFrostShot)?.[0];
					const ashe = effect?.champion.value?.id === 'Ashe' ? getLoadedChampionSpecific('Ashe') : undefined;
					if (ashe) {
						const slow = ashe.passive.calculateSlow(effect!.champion.value as IChampion, effect!.data.value[0], effect!.source.value?.level.value ?? 1);
						if (typeof slow === 'number') {
							effectVars.ashePSlow = slow;
							debuffs.percentageMSSlow.push(slow);
						} else {
							console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.ashePFrostShot}] failed to calculate passive slow`, slow);
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.lissandraPIcebornSubjugation]: defineEffectSpecific<[zombieSlow: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Lissandra'>).applyZombieSlow];
		},
		variables: simpleSlowEffectVariables('lissandraPSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.lissandraPIcebornSubjugation)?.[0];
					const lissandra = effect?.champion.value?.id === 'Lissandra' ? getLoadedChampionSpecific('Lissandra') : undefined;
					if (lissandra) {
						effectVars.lissandraPSlow = lissandra.passive.calculateSlow(effect!.champion.value as IChampion);
						debuffs.percentageMSSlow.push(effectVars.lissandraPSlow);
					}
				},
			},
		},
	}),
	[EffectObjectName.nunuPCallOfFreljord]: defineEffectSpecific<[isCalledByFreljord: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { calculatedVariables }) {
					if ((self.internalData.value as IInternalDataOf<'Nunu'>).isPassiveActive) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.nunuPCallOfFreljord)?.[0];
					const nunu = effect?.champion.value?.id === 'Nunu' ? getLoadedChampionSpecific('Nunu') : undefined;
					if (nunu) {
						const { bonusASPercent, bonusMSPercent } = nunu.passive.calculateBuffs(effect!.champion.value as IChampion);
						effectStats.bonusAttackSpeedPercent += bonusASPercent;
						calculatedVariables.totalBonusPercentMoveSpeed += bonusMSPercent;
					}
				},
			},
		},
	}),
	[EffectObjectName.ornnPLivingForge]: defineEffectSpecific<[livingForgeItemSlot: number]>({
		setupData(data): [livingForgeItemSlot: number] {
			return [clamp(0, data?.[0] ?? 1, 6)];
		},
		imgText(data) {
			return data[0];
		},
		enumOptions: {
			none: 0,
			1: 1,
			2: 2,
			3: 3,
			4: 4,
			5: 5,
			6: 6,
		},
		maxValue: 6,
	}),
	[EffectObjectName.rellPBreakMold]: {
		...defineEffectSpecific<[breakTheMoldStacks: number, totalArmor?: number, totalMR?: number]>({
			async setupData(data, self): Promise<[number, number | undefined, number | undefined]> {
				const { armor, magicResist } = self.stats.value.total;
				return [clamp(0, data?.[0] ?? 0, await EFFECT_SPECIFICS[EffectObjectName.rellPBreakMold].maxValue()), data?.[1] ?? armor, data?.[2] ?? magicResist];
			},
			imgText(data) {
				return data[0];
			},
			setupDataFromInternalData(damageSource, self): [number, number | undefined, number | undefined] | undefined {
				const { passiveStacksOnTarget } = damageSource.internalData.value as IInternalDataOf<'Rell'>;
				if (passiveStacksOnTarget) {
					const selfEffect = self.getEffect(EffectObjectName.rellPBreakMold)?.[0];
					const snapshotSource = selfEffect?.data.value ?? [];
					return [passiveStacksOnTarget, snapshotSource?.[1] ?? self.stats.value.total.armor, snapshotSource?.[2] ?? self.stats.value.total.magicResist] as [number, number, number];
				}
			},
			effectControls: {
				refresh(source, isSourceChange) {
					let effect = source.getEffect(EffectObjectName.rellPBreakMold)?.[0];
					const addedEffect = !effect;
					if (!effect) {
						effect = source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.rellPBreakMold));
						effect.newDataPromise?.then((effect) => {
							const rell = getLoadedChampionSpecific('Rell');
							if (rell) {
								effect!.data.value[0] = rell.passive.maxStacks({
									champion: { value: effect!.champion.value as IChampion },
								} as DamageSource);
							}
						});
					}

					if (addedEffect || !isSourceChange || effect.data.value[1] === undefined || effect.data.value[2] === undefined) {
						const {
							total: { armor, magicResist },
						} = source.stats.value;
						effect.data.value[1] = armor;
						effect.data.value[2] = magicResist;
					}
				},
				currentlySnapshot(effectData) {
					return `stealing from: <scalearmor>%i:${STAT_ICON.armor}% ${roundNumber(effectData?.[1] ?? 0, 3)}</scalearmor> | <scalemr>%i:${STAT_ICON.magicResist}% ${roundNumber(effectData?.[2] ?? 0, 3)}</scalemr>`;
				},
			},
			sourceControls: {
				invalidMessage: (source) => {
					if (source.listedChampion.value?.id !== ('Rell' satisfies IChampionId)) {
						return "it's not Rell";
					}
				},
			},
			variables: defineVariables({
				known: {
					ResistStealPercent: [],
					StolenArmor: [],
					StolenMagicResist: [],
				},
				calculate(self) {
					return {
						ResistStealPercent: {
							value: self.stats.value.effectVars.rellPResistsStealPercent ?? 0,
						},
						StolenArmor: {
							value: self.stats.value.effectVars.rellPArmorStolen ?? 0,
						},
						StolenMagicResist: {
							value: self.stats.value.effectVars.rellPMRStolen ?? 0,
						},
					};
				},
				meta: {
					ResistStealPercent: {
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
			}),
			calculateHooks: {
				postInit: {
					handler(self, { bonusStats }, { effectVars }) {
						const effect = self.getEffect(EffectObjectName.rellPBreakMold)?.[0];
						const rell = effect?.champion.value?.id === 'Rell' ? getLoadedChampionSpecific('Rell') : undefined;
						if (!rell) {
							return;
						}

						const { stealPercent, stolenArmor, stolenMR } = rell.passive.stolenResists(effect!.data.value, effect!.champion.value as IChampion, effect!.source.value?.level.value);
						effectVars.rellPResistsStealPercent = stealPercent;
						effectVars.rellPArmorStolen = stolenArmor;
						effectVars.rellPMRStolen = stolenMR;
						bonusStats.armor -= effectVars.rellPArmorStolen;
						bonusStats.magicResist -= effectVars.rellPMRStolen;
					},
				},
			},
		}),
		maxValue: async (): Promise<number> => {
			const [rell, rellSpecific] = await Promise.all([useChampion('Rell'), useChampionSpecific('Rell')]);
			return rellSpecific!.passive.maxStacks({
				champion: { value: rell },
			} as DamageSource);
		},
	},
	[EffectObjectName.viWDentingBlows]: defineEffectSpecific<[dentingBlows: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Vi'>).applyWPen];
		},
		variables: defineVariables({
			known: {
				ArmorReduced: [],
			},
			calculate(self) {
				return {
					ArmorReduced: {
						value: self.stats.value.effectVars.viWArmorReduced ?? 0,
					},
				};
			},
			meta: {
				ArmorReduced: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { miscDebug, debuffs }) {
					const effect = self.getEffect(EffectObjectName.viWDentingBlows)?.[0];
					const vi = effect?.champion.value?.id === 'Vi' ? getLoadedChampionSpecific('Vi') : undefined;
					if (vi) {
						miscDebug.viWArmorReductionPercent = vi.w.calculateArmorReduction(effect!.champion.value as IChampion);
						if (!Number.isNaN(miscDebug.viWArmorReductionPercent)) {
							debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, miscDebug.viWArmorReductionPercent);
							miscDebug.totalAdditiveArmorShred += miscDebug.viWArmorReductionPercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
					if (Number.isNaN(miscDebug.viWArmorReductionPercent)) {
						effectVars.viWArmorReduced = Number.NaN;
					} else {
						effectVars.viWArmorReduced = (debuffs.shreddedArmor * miscDebug.viWArmorReductionPercent!) / (miscDebug.totalAdditiveArmorShred || 1);
					}
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.jayceRResistShred]: defineEffectSpecific<[mercuryCannon: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Jayce'>).applyRShred];
		},
		watch(effect) {
			return effect.source.value?.level.value;
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Jayce' satisfies IChampionId)) {
					return "it's not Jayce";
				}
			},
		},
		variables: defineVariables({
			known: {
				ShreddedArmor: [],
				ShreddedMR: [],
			},
			calculate(self) {
				return {
					ShreddedArmor: {
						value: self.stats.value.effectVars.jayceRShreddedArmor ?? 0,
					},
					ShreddedMR: {
						value: self.stats.value.effectVars.jayceRShreddedMR ?? 0,
					},
				};
			},
			meta: {
				ShreddedArmor: {
					isCustom: true,
				},
				ShreddedMR: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { miscDebug, debuffs }) {
					const effect = self.getEffect(EffectObjectName.jayceRResistShred)?.[0];
					const jayce = effect?.champion.value?.id === 'Jayce' ? getLoadedChampionSpecific('Jayce') : undefined;
					if (jayce) {
						miscDebug.jayceRResistsReductionPercent = jayce.r.calculateResistsShred(effect!.champion.value as IChampion, effect!.source.value?.level.value ?? 1);
						if (!Number.isNaN(miscDebug.jayceRResistsReductionPercent)) {
							debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, miscDebug.jayceRResistsReductionPercent);
							debuffs.percentageMRShred = addMultiplicative(debuffs.percentageMRShred, miscDebug.jayceRResistsReductionPercent);
							miscDebug.totalAdditiveArmorShred += miscDebug.jayceRResistsReductionPercent;
							miscDebug.totalAdditiveMRShred += miscDebug.jayceRResistsReductionPercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
					if (Number.isNaN(miscDebug.jayceRResistsReductionPercent)) {
						effectVars.jayceRShreddedArmor = Number.NaN;
						effectVars.jayceRShreddedMR = Number.NaN;
					} else {
						effectVars.jayceRShreddedArmor = (debuffs.shreddedArmor * miscDebug.jayceRResistsReductionPercent!) / (miscDebug.totalAdditiveArmorShred || 1);
						effectVars.jayceRShreddedMR = (debuffs.shreddedMR * miscDebug.jayceRResistsReductionPercent!) / (miscDebug.totalAdditiveMRShred || 1);
					}
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.namiPSurgingTides]: defineEffectSpecific<[surgingTides: number, totalAP?: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100), Math.max(0, data?.[1] ?? 0)];
		},
		maxValue: 100,
		imgText(_data, self) {
			return Math.round(self.stats.value.effectVars.namiPassiveBonusMS ?? 0);
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.namiPassiveBonusMS ?? 0;
		},
		onValueUpdate(value, self) {
			if (value && (self.internalData.value as IInternalDataOf<'Nami'>).passiveSnapshotAP !== undefined) {
				(self.internalData.value as IInternalDataOf<'Nami'>).passiveSnapshotAP = undefined;
			}
		},
		progressComponentSymbol: '',
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Nami' satisfies IChampionId)) {
					return "it's not Nami";
				}
			},
		},
		effectControls: {
			refresh(source) {
				const effect = source.getEffect(EffectObjectName.namiPSurgingTides)?.[0] ?? source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.namiPSurgingTides), [100]);
				effect.data.value[1] = effect.source.value?.stats.value.total.abilityPower ?? 0;
			},
			currentlySnapshot(effectData) {
				return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(effectData?.[1] ?? 0, 3)}</scaleap>`;
			},
		},
		variables: defineVariables({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: {
						value: self.stats.value.effectVars.namiPassiveBonusMS,
					},
				};
			},
			meta: {
				BonusMS: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { effectVars }) {
					const effect = self.getEffect(EffectObjectName.namiPSurgingTides)?.[0];
					const nami = effect?.champion.value?.id === 'Nami' ? getLoadedChampionSpecific('Nami') : undefined;
					if (nami) {
						const [progress, totalAP] = effect!.data.value;
						effectVars.namiPassiveBonusMS = nami.passive.calculateMS(effect!.champion.value as IChampion, progress, totalAP ?? 0);
						const { passiveSnapshotAP } = self.internalData.value as IInternalDataOf<'Nami'>;
						if (passiveSnapshotAP === undefined) {
							effectStats.moveSpeed += effectVars.namiPassiveBonusMS;
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.nasusWWither]: defineEffectSpecific<[witherProgress: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100)];
		},
		maxValue: 100,
		imgText(_data, self) {
			return Math.round(self.stats.value.effectVars.nasusWSlow ?? 0);
		},
		setupDataFromInternalData(damageSource) {
			const { wProgress } = damageSource.internalData.value as IInternalDataOf<'Nasus'>;
			if (wProgress) {
				return [wProgress];
			}
		},
		watch(effect) {
			return effect.source.value?.abilityLevels.value.w;
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.nasusWSlow ?? 0;
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Nasus' satisfies IChampionId)) {
					return "it's not Nasus";
				}
			},
		},
		variables: defineVariables({
			known: {
				AttackSpeedSlow: [],
				MoveSpeedSlow: [],
				AttackSpeedReduction: [],
			},
			calculate(self) {
				return {
					MoveSpeedSlow: {
						value: self.stats.value.effectVars.nasusWSlow ?? 0,
					},
					AttackSpeedSlow: {
						value: self.stats.value.effectVars.nasusWCripple ?? 0,
					},
					AttackSpeedReduction: {
						value: self.stats.value.effectVars.nasusWASReduced ?? 0,
					},
				};
			},
			meta: {
				MoveSpeedSlow: {
					isCustom: true,
					resultsIsPercentage: true,
					type: VariableType.affectedBySlowResist,
				},
				AttackSpeedSlow: {
					isCustom: true,
					resultsMultiplier: 100,
					resultsIsPercentage: true,
				},
				AttackSpeedReduction: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { miscDebug, effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.nasusWWither)?.[0];
					const nasus = effect?.champion.value?.id === 'Nasus' ? getLoadedChampionSpecific('Nasus') : undefined;
					if (nasus) {
						const wLevel = effect!.source.value?.abilityLevels.value.w ?? 1;
						effectVars.nasusWSlow = nasus.w.calculateSlow(effect!.champion.value as IChampion, effect!.data.value[0], wLevel);
						debuffs.percentageMSSlow.push(effectVars.nasusWSlow / 100);

						const msToASSlowRatio = championAbilityVariableValue('AttackSpeedSlowMult', {
							abilityKey: 'w',
							abilityVariant: (effect!.champion.value as IChampion)!.abilities.w.variants[0]!,
							abilityLevel: wLevel,
						});
						if (typeof msToASSlowRatio.value === 'number') {
							effectVars.nasusWCripple = (effectVars.nasusWSlow * msToASSlowRatio.value) / 100;
							debuffs.cripple = addMultiplicative(debuffs.cripple, effectVars.nasusWCripple);
							miscDebug.totalAdditiveCripple += effectVars.nasusWCripple;
						} else {
							console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.nasusWWither}] failed to calculate ms to as slow ratio`, msToASSlowRatio);
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
					effectVars.nasusWASReduced = (debuffs.totalCrippledAttackSpeed * effectVars.nasusWCripple!) / (miscDebug.totalAdditiveCripple || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.oriannaWMS]: defineEffectSpecific<[msProgress: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 100)];
		},
		imgText(_data, self) {
			const { oriannaWBonusMS } = self.stats.value.effectVars;
			return oriannaWBonusMS ? `${Math.round(oriannaWBonusMS)}%` : 0;
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.oriannaWBonusMS ?? 0;
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Orianna' satisfies IChampionId)) {
					return "it's not Orianna";
				}
			},
		},
		watch(effect) {
			return effect.source.value?.abilityLevels.value.w;
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { calculatedVariables, effectVars }) {
					if (self.champion.value?.id === 'Orianna' && (self.internalData.value as IInternalDataOf<'Orianna'>).wMSProgress) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.oriannaWMS)?.[0];
					const orianna = effect?.champion.value?.id === 'Orianna' ? getLoadedChampionSpecific('Orianna') : undefined;
					if (orianna) {
						const ms = orianna.w.calculateMS(effect!.data.value[0], effect!.champion.value as IChampion, effect!.source.value?.abilityLevels.value.w ?? 1);
						if (!Number.isNaN(ms)) {
							calculatedVariables.totalBonusPercentMoveSpeed += ms * 0.01;
							effectVars.oriannaWBonusMS = ms;
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.oriannaETheBall]: defineEffectSpecific<[applyEResists: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Orianna' satisfies IChampionId)) {
					return "it's not Orianna";
				}
			},
		},
		watch(effect) {
			return effect.source.value?.abilityLevels.value.e;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { calculatedVariables }) {
					if (self.champion.value?.id === 'Orianna' && (self.internalData.value as IInternalDataOf<'Orianna'>).applyEResists) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.oriannaETheBall)?.[0];
					const orianna = effect?.champion.value?.id === 'Orianna' ? getLoadedChampionSpecific('Orianna') : undefined;
					if (orianna) {
						const resists = orianna.e.calculateResists(effect!.champion.value as IChampion, effect!.source.value?.abilityLevels.value.e ?? 1);
						if (!Number.isNaN(resists)) {
							effectStats.armor += resists;
							effectStats.magicResist += resists;
							calculatedVariables.ignoredMountainArmor += resists;
							calculatedVariables.ignoredMountainMR += resists;
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.vladimirRHemoplague]: defineEffectSpecific<[hemoplague: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Vladimir'>).applyR];
		},
		componentTooltip: 'TODO - calculation not implemented yet',
	}),
	[EffectObjectName.corkiEGatlingGun]: {
		...defineEffectSpecific<[gatlingGunStacks: number]>({
			async setupData(data): Promise<[number]> {
				return [clamp(0, data?.[0] ?? 0, await EFFECT_SPECIFICS[EffectObjectName.corkiEGatlingGun].maxValue())];
			},
			setupDataFromInternalData(damageSource) {
				return [(damageSource.internalData.value as IInternalDataOf<'Corki'>).eStacksOnTarget];
			},
			imgText(data) {
				return data[0];
			},
			watch(effect) {
				return effect.source.value?.abilityLevels.value.e;
			},
			sourceControls: {
				invalidMessage: (source) => {
					if (source.listedChampion.value?.id !== ('Corki' satisfies IChampionId)) {
						return "it's not Corki";
					}
				},
			},
			calculateHooks: {
				postInit: {
					handler(self, { effectStats }) {
						const effect = self.getEffect(EffectObjectName.corkiEGatlingGun)?.[0];
						const corki = effect?.champion.value?.id === 'Corki' ? getLoadedChampionSpecific('Corki') : undefined;
						if (!corki) {
							return;
						}

						const shreddedResists = corki.e.shreddedResists(effect!.data.value[0], effect!.champion.value as IChampion, effect!.source.value?.abilityLevels.value.e);
						effectStats.armor -= shreddedResists;
						effectStats.magicResist -= shreddedResists;
					},
				},
			},
		}),
		maxValue: async (): Promise<number> => {
			const [corki, corkiSpecific] = await Promise.all([useChampion('Corki'), useChampionSpecific('Corki')]);
			return corkiSpecific!.e.maxStacks({
				champion: { value: corki },
			} as DamageSource);
		},
	},
	[EffectObjectName.ivernWBrushmaker]: defineEffectSpecific<[brushmaker: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Ivern' satisfies IChampionId)) {
					return "it's not Ivern";
				}
			},
		},
		watch(effect) {
			const source = effect.source.value;
			if (!source) {
				return '';
			}
			const { total } = source.stats.value;
			const { dealt } = source.damageIOVars.value;
			const hasLdr = source.items.value.some((item) => item?.id === ITEM_NAME_TO_ID.ldr);
			return `${source.abilityLevels.value.w}-${total.abilityPower}-${total.flatMagicPen}-${total.percentMagicPen}-${dealt.additiveAmp.all}-${dealt.additiveAmp.abilityOnHit}-${dealt.shadowflameCrit}-${dealt.shadowflameCritBonus}-${dealt.reductionMult}-${hasLdr}`;
		},
		isAppliedBySelf(self) {
			return self.champion.value?.id === 'Ivern' && (self.internalData.value as IInternalDataOf<'Ivern'>).applyW;
		},
		variables: defineVariables({
			known: {
				OnHitDamage: [],
			},
			calculate(self) {
				const ivern = getLoadedChampionSpecific('Ivern');
				if (self.champion.value?.id === 'Ivern' && (self.internalData.value as IInternalDataOf<'Ivern'>).applyW) {
					return {
						OnHitDamage: {
							value: ivern?.w.calculateOnHitDamage(self.champion.value, true, self) ?? 0,
						},
					};
				}

				const effect = self.getEffect(EffectObjectName.ivernWBrushmaker)?.[0];
				const onHitDamage = ivern && effect?.champion.value?.id === 'Ivern' ? ivern.w.calculateOnHitDamage(effect.champion.value as IChampion, self.champion.value?.id === 'Ivern', effect.source.value) : 0;
				return {
					OnHitDamage: {
						value: onHitDamage,
					},
				};
			},
			meta: {
				OnHitDamage: {
					isCustom: true,
					type: VariableType.magic,
					modifyMeta: {
						source: 'abilityOnHit',
					},
				},
			},
		}),
		basicAttackVars(self, { onHit }, _effectData, effect) {
			if (self.champion.value?.id === 'Ivern' && (self.internalData.value as IInternalDataOf<'Ivern'>).applyW) {
				return;
			}

			const ivern = effect.champion.value?.id === 'Ivern' ? getLoadedChampionSpecific('Ivern') : undefined;
			if (ivern) {
				const onHitDamage = ivern.w.calculateOnHitDamage(effect.champion.value as IChampion, self.champion.value?.id === 'Ivern', effect.source.value);
				if (!Number.isNaN(onHitDamage)) {
					onHit.push({ type: VariableType.magic, value: onHitDamage, modifyMeta: { source: 'abilityOnHit' }, source: effect.source.value });
				}
			}
		},
	}),
	[EffectObjectName.luluWBuff]: defineEffectSpecific<[whimsy: number, totalAP?: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1), Math.max(0, data?.[1] ?? 0)];
		},
		onValueUpdate(value, self) {
			if (value && (self.internalData.value as IInternalDataOf<'Lulu'>).wSnapshotAP !== undefined) {
				(self.internalData.value as IInternalDataOf<'Lulu'>).wSnapshotAP = undefined;
			}
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Lulu' satisfies IChampionId)) {
					return "it's not Lulu";
				}
			},
		},
		effectControls: {
			refresh(source) {
				const effect = source.getEffect(EffectObjectName.luluWBuff)?.[0] ?? source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.luluWBuff), [1]);
				effect.data.value[1] = effect.source.value?.stats.value.total.abilityPower ?? 0;
			},
			currentlySnapshot(effectData) {
				return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(effectData?.[1] ?? 0, 3)}</scaleap>`;
			},
		},
		watch(effect) {
			return effect.source.value?.abilityLevels.value.w;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { calculatedVariables }) {
					if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).wSnapshotAP !== undefined) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.luluWBuff)?.[0];
					const lulu = effect?.champion.value?.id === 'Lulu' ? getLoadedChampionSpecific('Lulu') : undefined;
					if (lulu) {
						const [, totalAP] = effect!.data.value;
						const [bonusMS, bonusAS] = lulu.w.calculateBuff(effect!.champion.value as IChampion, effect!.source.value?.abilityLevels.value.w ?? 1, totalAP ?? 0);
						if (!Number.isNaN(bonusMS)) {
							calculatedVariables.totalBonusPercentMoveSpeed += bonusMS;
						}
						if (!Number.isNaN(bonusAS)) {
							effectStats.bonusAttackSpeedPercent += bonusAS;
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.luluEPixsAssistance]: defineEffectSpecific<[pixsAssistance: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		onValueUpdate(value, self) {
			if (value && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE) {
				(self.internalData.value as IInternalDataOf<'Lulu'>).applyE = 0;
			}
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Lulu' satisfies IChampionId)) {
					return "it's not Lulu";
				}
			},
		},
		watch(effect) {
			const source = effect.source.value;
			if (!source) {
				return '';
			}
			const { total } = source.stats.value;
			const { dealt } = source.damageIOVars.value;
			const hasLdr = source.items.value.some((item) => item?.id === ITEM_NAME_TO_ID.ldr);
			return `${source.level.value}-${total.abilityPower}-${total.flatMagicPen}-${total.percentMagicPen}-${dealt.additiveAmp.all}-${dealt.additiveAmp.abilityOnHit}-${dealt.shadowflameCrit}-${dealt.shadowflameCritBonus}-${dealt.reductionMult}-${hasLdr}`;
		},
		isAppliedBySelf(self) {
			return self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE;
		},
		variables: defineVariables({
			known: {
				OnHitDamage: [],
			},
			calculate(self) {
				const lulu = getLoadedChampionSpecific('Lulu');
				if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE) {
					return {
						OnHitDamage: {
							value: lulu?.e.calculateOnHitDamage(self.champion.value, self)[0] ?? 0,
						},
					};
				}

				const effect = self.getEffect(EffectObjectName.luluEPixsAssistance)?.[0];
				const onHitDamage = lulu && effect?.champion.value?.id === 'Lulu' ? lulu.e.calculateOnHitDamage(effect.champion.value as IChampion, effect.source.value)[0] : 0;
				return {
					OnHitDamage: {
						value: onHitDamage,
					},
				};
			},
			meta: {
				OnHitDamage: {
					isCustom: true,
					type: VariableType.magic,
					modifyMeta: {
						source: 'abilityOnHit',
						ticks: 3,
					},
				},
			},
		}),
		basicAttackVars(self, { onHit }, _effectData, effect) {
			if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE) {
				return;
			}

			const lulu = effect.champion.value?.id === 'Lulu' ? getLoadedChampionSpecific('Lulu') : undefined;
			if (lulu) {
				const [onHitDamage, ticks] = lulu.e.calculateOnHitDamage(effect.champion.value as IChampion, effect.source.value);
				if (!Number.isNaN(onHitDamage)) {
					onHit.push({ type: VariableType.magic, value: onHitDamage, modifyMeta: { source: 'abilityOnHit', ticks }, source: effect.source.value, primaryTargetOnly: true });
				}
			}
		},
	}),
	[EffectObjectName.luluRWildGrowth]: defineEffectSpecific<[wildGrowth: number, totalAP?: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1), Math.max(0, data?.[1] ?? 0)];
		},
		onValueUpdate(value, self) {
			if (value && (self.internalData.value as IInternalDataOf<'Lulu'>).rSnapshotAP !== undefined) {
				(self.internalData.value as IInternalDataOf<'Lulu'>).rSnapshotAP = undefined;
			}
		},
		sourceControls: {
			invalidMessage: (source) => {
				if (source.listedChampion.value?.id !== ('Lulu' satisfies IChampionId)) {
					return "it's not Lulu";
				}
			},
		},
		effectControls: {
			refresh(source) {
				const effect = source.getEffect(EffectObjectName.luluRWildGrowth)?.[0] ?? source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.luluRWildGrowth), [1]);
				effect.data.value[1] = effect.source.value?.stats.value.total.abilityPower ?? 0;
			},
			currentlySnapshot(effectData) {
				return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(effectData?.[1] ?? 0, 3)}</scaleap>`;
			},
		},
		watch(effect) {
			return effect.source.value?.abilityLevels.value.r;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { effectVars }) {
					if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).rSnapshotAP !== undefined) {
						return;
					}

					const effect = self.getEffect(EffectObjectName.luluRWildGrowth)?.[0];
					const lulu = effect?.champion.value?.id === 'Lulu' ? getLoadedChampionSpecific('Lulu') : undefined;
					if (lulu) {
						const [, totalAP] = effect!.data.value;
						const bonusHP = lulu.r.calculateBonusHP(effect!.champion.value as IChampion, effect!.source.value?.abilityLevels.value.r ?? 1, totalAP ?? 0);
						if (!Number.isNaN(bonusHP)) {
							effectVars.luluRBonusHP = bonusHP;
							effectStats.hp += bonusHP;
						}
					}
				},
			},
			preBonus: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { calculatedVariables, effectVars, miscDebug }) {
					if (effectVars.luluRBonusHP && calculatedVariables.riftmakerBonusHPToAP) {
						const ap = effectVars.luluRBonusHP * calculatedVariables.riftmakerBonusHPToAP;
						itemPassivesStats.abilityPower += ap;
						itemTotalStats.abilityPower += ap;
						calculatedVariables.riftmakerVoidInfusion! += ap;
						calculatedVariables.apMultipliersBase += ap;
						miscDebug.riftmakerBonusHp! += effectVars.luluRBonusHP;
					}
				},
			},
		},
	}),
	[EffectObjectName.fioraWRiposte]: defineEffectSpecific<[riposte: number]>({
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, 1)];
		},
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Fiora'>).applyW];
		},
		variables: defineVariables({
			known: {
				AttackSpeedReduction: [],
			},
			calculate(self) {
				return {
					AttackSpeedReduction: {
						value: self.stats.value.effectVars.fioraWASReduced ?? 0,
					},
				};
			},
			meta: {
				AttackSpeedReduction: {
					isCustom: true,
				},
			},
		}),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { miscDebug, debuffs }) {
					const effect = self.getEffect(EffectObjectName.fioraWRiposte)?.[0];
					const fiora = effect?.champion.value?.id === 'Fiora' ? getLoadedChampionSpecific('Fiora') : undefined;
					if (fiora) {
						miscDebug.fioraWCripplePercent = fiora.w.calculateAttackSpeedSlow(effect!.champion.value as IChampion);
						if (!Number.isNaN(miscDebug.fioraWCripplePercent)) {
							debuffs.cripple = addMultiplicative(debuffs.cripple, miscDebug.fioraWCripplePercent);
							miscDebug.totalAdditiveCripple += miscDebug.fioraWCripplePercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, miscDebug }) {
					if (Number.isNaN(miscDebug.fioraWCripplePercent)) {
						effectVars.fioraWASReduced = Number.NaN;
					} else {
						effectVars.fioraWASReduced = (debuffs.totalCrippledAttackSpeed * miscDebug.fioraWCripplePercent!) / (miscDebug.totalAdditiveCripple || 1);
					}
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
} satisfies IHypotheticalEffectSpecifics;

for (const [effectObjectName, effectSpecific] of Object.entries(EFFECT_SPECIFICS)) {
	Object.assign(effectSpecific, EFFECTS_META[effectObjectName as EffectObjectName]);
}

export type TEffectSpecifics = typeof EFFECT_SPECIFICS;
export type IHypotheticalEffectSpecifics = Record<EffectObjectName, IEffectSpecific<any>>;

/** note that while most of the properties on a specific are meant to be for its component, not all of them have been connected yet. If something's not working as expected, make sure it's passed to the component */
export interface IEffectSpecific<T extends (number | undefined)[] = [number]> {
	sourceAbility: IGameAbilityId;
	/** used when an effect is applied by multiple items, overrides `sourceAbility` when creating EFFECTS_APPLIED_BY_ITEMS_TO_TARGET */
	appliedByItems?: IGameAbilityId[];
	label: string;
	/**
	 * same as `IDamageSourceInternalDataProvider.setupData` for `DamageSource.appliedEffects[number].data`
	 * @param data the existing effect's data for cloning
	 */
	setupData: (data: T | undefined, self: DamageSource) => Promise<T> | T;
	/** checks if effect's data is not the default value, if not present, `defaultEffectIsActive` will be used */
	isActive?: (data: NoInfer<T>) => number | boolean;
	imgText?: (data: NoInfer<T>, self: DamageSource) => number | string;
	/**
	 * used for getting the `appliedEffect`'s data that's being added (`applyEffectsFromTo`) because a source has an item which applies its effect on target
	 * for example, if `damageSource` has Serpent's Fang, there's a checkbox for applying it's effect, Shield Reave, to all targets used in calculations. This sets `internalItemData.sVenom` to `1`. Based on that, this function (which is expected to be found on all effect specifics that can be applied by items found on source to target) creates the data for appliedEffect of `EffectObjectName.serpentsFangVenom`
	 * in this case it would be
	 *	- `0` when `internalItemData.sVenom` is `0`
	 *	- `1` when `internalItemData.sVenom` is `1` **AND** `damageSource.isRanged` is `false`
	 *	- `2` when `internalItemData.sVenom` is `1` **AND** `damageSource.isRanged` is `true`
	 */
	setupDataFromSourceItem?: (damageSource: DamageSource, self: DamageSource) => NoInfer<T> | undefined;
	/** same as setupDataFromSourceItem but for dragon effects */
	setupDataFromDragonData?: (damageSource: DamageSource, self: DamageSource) => NoInfer<T> | undefined;
	/** same as setupDataFromSourceItem but for champion effects */
	setupDataFromInternalData?: (damageSource: DamageSource, self: DamageSource) => NoInfer<T> | undefined;
	/** checks if `self` already applies this effect directly via its own internal data (e.g. Ivern `applyW`), without an entry in `appliedEffects` */
	isAppliedBySelf?: (self: DamageSource) => boolean | number | undefined;
	watch?: IDamageSourceEffect['watch'];
	/**
	 * based on this and `maxValue` ConfigEl components are created.
	 * - both `undefined` = `ConfigElBoolean`
	 * - `minValue` or `maxValue` specified = `ConfigElNumber`
	 * @default 0
	 */
	minValue?: number;
	/**
	 * see `minValue`
	 * @default 1
	 */
	maxValue?: number | (() => Promise<number> | number);
	/** if specified, the component for this effect will be `VExtraEnum` */
	enumOptions?: Record<string, number>;
	/** if present, component for this will be `VExtraProgress` */
	deriveProgressValue?: IDeriveProgressFn<true>;
	/** will be called when the value is updated through the config element */
	onValueUpdate?: IExtraOnValueUpdate;
	componentTooltip?: string;
	progressComponentSymbol?: string;
	sourceControls?: ISelectEffectSourceProps;
	effectControls?: IEffectControlsProps<T>;
	calculateHooks?: ICalculateChampionStatsHookSource;
	damageIOVars?: IEffectDamageIOVarsHook<T>;
	basicAttackVars?: IEffectBasicAttackVarsHook<T>;
	/** function that will be called on a resolved `gameVariable` with a matching type, for example Serpent's Fang passive shield reave effect will reduce all `VARIABLE_TYPE.shield` */
	modifyVariable?: {
		type: VariableType[];
		handler: IEffectModifyVariableFunction<T>;
	};
	/** variables to be showned in results */
	variables?: ISpecificVariables<never, any>;
	/** for component extra `overrideDamageSource`, check its jsdoc for more info */
	damageSourceOverrides?: IOverrides;
}

type IEffectDamageIOVarsHook<T extends (number | undefined)[] = [number]> = (self: DamageSource, vars: IDamageIOVars, effectData: T, effect: IDamageSourceEffect) => void;

type IEffectBasicAttackVarsHook<T extends (number | undefined)[] = [number]> = (self: DamageSource, vars: Parameters<IBasicAttackVarsHook>[1], effectData: T, effect: IDamageSourceEffect, damageTarget?: DamageSource) => void;

type IEffectModifyVariableFunction<T extends (number | undefined)[] = [number]> = (value: number, meta: IVariableModifyMeta, effectData: T) => number;

export const EFFECT_SPECIFICS_OBJECT_ENTRIES = Object.entries(EFFECT_SPECIFICS) as [EffectObjectName, IEffectSpecific][];

const slowEffectDescriptionObj = {
	stringtable: 'game_buff_tooltip_slow',
};

/** `effect.json` values for purely custom effects - if an effectObjectName has this specified, it will be put in `effect.json` during `scripts/updateData` */
export const CUSTOM_EFFECTS: Partial<
	Record<
		EffectObjectName,
		| Omit<IEffectData[EffectObjectName], 'dataKey'>
		| { objectName: string }
		| {
				/* effect sources like summoner spells can have their effect description in a separate object from the spell description, like Cleanse's summoner spell is in shared/SummonerBoost but the effect "this unit has increased tenacity" is in shared/Cleanse, so specify the effect object key if needed, otherwise will use just the main spell object */
				sharedSpellObjectKey: string;
				sharedSpellEffectObjectKey?: string | string[];
		  }
		| { championSpellObjectName: string }
		| string
	>
> = {
	/* items */
	[EffectObjectName.knightsVowSacrifice]: {
		description: "This unit takes reduced damage thanks to a nearby ally's sacrifice.",
	},
	[EffectObjectName.celestialOppositionBlessingShattered]: slowEffectDescriptionObj,
	[EffectObjectName.randuinsHumility]: slowEffectDescriptionObj,
	[EffectObjectName.stridebreakerBShockwaveSlow]: slowEffectDescriptionObj,
	[EffectObjectName.icebornGauntletFrostField]: slowEffectDescriptionObj,
	[EffectObjectName.seryldaBitterCold]: {
		/* effect seems to have identical text to rylai  */
		objectName: EffectObjectName.rylaisRimefrost,
	},
	[EffectObjectName.bloodsongSpellbladed]: {
		description: 'This unit takes increased damage.',
	},
	[EffectObjectName.gunbladeLightningBolt]: {
		/* effect seems to have identical text to botrk  */
		objectName: EffectObjectName.botrkClawingShadows,
	},
	/* champion passives */
	[EffectObjectName.ashePFrostShot]: {
		championSpellObjectName: 'AshePassiveSlow',
	},
	[EffectObjectName.viWDentingBlows]: {
		championSpellObjectName: 'ViWMarker',
	},
	[EffectObjectName.jayceRResistShred]: {
		championSpellObjectName: 'JaycePassiveShred',
	},
	[EffectObjectName.apheliosGravitumSlow]: {
		championSpellObjectName: 'ApheliosGravitumDebuff',
	},
	[EffectObjectName.nunuPCallOfFreljord]: 'game_buff_tooltip_nunup',
	[EffectObjectName.ornnPLivingForge]: {
		description: "This unit's item is upgraded thanks to ally Ornn.",
	},
	[EffectObjectName.namiPSurgingTides]: {
		championSpellObjectName: 'NamiPassivett',
	},
	[EffectObjectName.nasusWWither]: {
		championSpellObjectName: 'NasusW',
	},
	[EffectObjectName.lissandraPIcebornSubjugation]: slowEffectDescriptionObj,
	/* other */
	[EffectObjectName.ghost]: {
		sharedSpellObjectKey: 'Shared/Spells/SummonerHaste',
		sharedSpellEffectObjectKey: 'Shared/Spells/Haste',
	},
	[EffectObjectName.cleanse]: {
		sharedSpellObjectKey: 'Shared/Spells/SummonerBoost',
		sharedSpellEffectObjectKey: 'Shared/Spells/Cleanse',
	},
	[EffectObjectName.heal]: {
		sharedSpellObjectKey: 'Shared/Spells/SummonerHeal',
	},
	[EffectObjectName.exhaust]: {
		sharedSpellObjectKey: 'Shared/Spells/SummonerExhaust',
		sharedSpellEffectObjectKey: ['Shared/Spells/SummonerExhaustDebuff', 'Shared/Spells/SummonerExhaustSlow'],
	},
	[EffectObjectName.grievousWounds]: {
		sharedSpellObjectKey: 'Shared/Spells/GrievousWound',
	},
	[EffectObjectName.grievousWoundsPercent]: {
		sharedSpellObjectKey: 'Shared/Spells/GrievousWound',
	},
	[EffectObjectName.stun]: {
		description: 'This unit is <keyword>stunned</keyword>.',
	},
	[EffectObjectName.slowFlat]: {
		description: 'This unit is <keyword>slowed</keyword> by a flat amount.',
	},
	[EffectObjectName.slowPercent]: {
		description: 'This unit is <keyword>slowed</keyword> by a percentage amount.',
	},
	[EffectObjectName.hextechSoulSlow]: {
		sharedSpellObjectKey: 'Shared/Spells/SRX_DragonSoulBuffHextech_Slow',
	},
};

function defineEffectSpecific<T extends (number | undefined)[]>(config: Omit<IEffectSpecific<T>, 'sourceAbility' | 'label'>): IEffectSpecific<T> {
	return config as IEffectSpecific<T>;
}

type IApplicableEffect = [IEffectAbilityId, IEffectSpecific<any>];

/** map (item id to effect) of all effects that can be applied by toggling item's extra `apply X to target` checkbox */
const EFFECTS_APPLIED_BY_ITEMS_TO_TARGET = Object.fromEntries(
	EFFECT_SPECIFICS_OBJECT_ENTRIES.filter(([, effectSpecific]) => effectSpecific.setupDataFromSourceItem).flatMap(([effectObjectName, effectSpecific]): [string, IApplicableEffect][] => {
		const value: IApplicableEffect = [GameAbilityId.build(AbilityType.effect, effectObjectName), effectSpecific];
		return effectSpecific.appliedByItems ? effectSpecific.appliedByItems.map((itemAbilityId) => [itemAbilityId.id, value]) : [[effectSpecific.sourceAbility.id, value]];
	}),
) as Record<string, IApplicableEffect>;

const DRAGON_EFFECTS_APPLICABLE_TO_TARGET = EFFECT_SPECIFICS_OBJECT_ENTRIES.filter(([, effectSpecific]) => effectSpecific.setupDataFromDragonData).map(
	([effectObjectName, effectSpecific]) => [GameAbilityId.build(AbilityType.effect, effectObjectName), effectSpecific] as IApplicableEffect,
);

const EFFECTS_APPLIED_BY_CHAMPIONS_TO_TARGET = EFFECT_SPECIFICS_OBJECT_ENTRIES.filter(([, effectSpecific]) => effectSpecific.setupDataFromInternalData).reduce(
	(acc, [effectObjectName, effectSpecific]) => {
		if (effectSpecific.sourceAbility.type !== AbilityType.champion) {
			console.error('[specifics/effect] setupDataFromInternalData found on non-champion effect', effectObjectName, effectSpecific);
			return acc;
		}

		const value: IApplicableEffect = [GameAbilityId.build(AbilityType.effect, effectObjectName), effectSpecific];
		if (acc[effectSpecific.sourceAbility.id]) {
			acc[effectSpecific.sourceAbility.id]!.push(value);
		} else {
			acc[effectSpecific.sourceAbility.id] = [value];
		}
		return acc;
	},
	{} as Partial<Record<IChampionId, IApplicableEffect[]>>,
);

const EFFECTS_APPLICABLE_TO_SELF_BY_CHAMPION = EFFECT_SPECIFICS_OBJECT_ENTRIES.filter(([, effectSpecific]) => effectSpecific.isAppliedBySelf).reduce(
	(acc, [effectObjectName, effectSpecific]) => {
		if (effectSpecific.sourceAbility.type !== AbilityType.champion) {
			console.error('[specifics/effect] isAppliedBySelf found on non-champion effect', effectObjectName, effectSpecific);
			return acc;
		}

		const value: IApplicableEffect = [GameAbilityId.build(AbilityType.effect, effectObjectName), effectSpecific];
		if (acc[effectSpecific.sourceAbility.id]) {
			acc[effectSpecific.sourceAbility.id]!.push(value);
		} else {
			acc[effectSpecific.sourceAbility.id] = [value];
		}
		return acc;
	},
	{} as Partial<Record<IChampionId, IApplicableEffect[]>>,
);

/** get all effects a damage source can apply directly to itself (e.g. Ivern W via `applyW`) */
export function effectsApplicableToSelf(source: DamageSource): IApplicableEffect[] {
	const championId = source.listedChampion.value?.id as IChampionId | undefined;
	return (championId && EFFECTS_APPLICABLE_TO_SELF_BY_CHAMPION[championId]) || [];
}

/** get all effects a damage source applies to its target (e.g. Amumu passive via `applyPassive`) */
export function effectsAppliedBy(source: DamageSource): IApplicableEffect[] {
	const rv: IApplicableEffect[] = [];

	for (const item of source.items.value) {
		if (item) {
			const itemEffect = EFFECTS_APPLIED_BY_ITEMS_TO_TARGET[item.id];
			itemEffect && rv.push(itemEffect);
		}
	}

	for (const dragonApplicableEffect of DRAGON_EFFECTS_APPLICABLE_TO_TARGET) {
		if (source.dragonSoul.value === dragonApplicableEffect[1].sourceAbility.id) {
			rv.push(dragonApplicableEffect);
		}
	}

	const championApplicableEffects = source.champion.value?.id && EFFECTS_APPLIED_BY_CHAMPIONS_TO_TARGET[source.champion.value.id];
	if (championApplicableEffects) {
		for (const championEffect of championApplicableEffects) {
			rv.push(championEffect);
		}
	}

	return rv;
}

export function applyEffectsFromTo(source: DamageSource, target: DamageSource): DamageSource {
	for (const [effectAbilityId, effectSpecific] of source.effectsAppliedToTarget.value) {
		let effectData;
		let champion;

		if (effectSpecific.setupDataFromSourceItem) {
			effectData = effectSpecific.setupDataFromSourceItem!(source, target);
		} else if (effectSpecific.setupDataFromDragonData) {
			effectData = effectSpecific.setupDataFromDragonData!(source, target);
		} else if (effectSpecific.setupDataFromInternalData) {
			effectData = effectSpecific.setupDataFromInternalData!(source, target);
			champion = source.champion.value;
		}

		effectData && (effectSpecific.isActive ?? defaultEffectIsActive)(effectData) && target.addEffect(effectAbilityId, effectData as any, true, source, champion, true);
	}
	return target;
}

export function defaultEffectIsActive(data: (number | undefined)[]): number | boolean | undefined {
	return data[0];
}

function simpleSlowEffectVariables(effectVarsKey: keyof IStatsCalculationEffectVars): ISpecificVariables<never, any> {
	return defineVariables<never, any>({
		known: {
			Slow: [],
		},
		calculate(self) {
			return {
				Slow: {
					value: self.stats.value.effectVars[effectVarsKey] ?? 0,
				},
			};
		},
		meta: {
			Slow: {
				type: VariableType.affectedBySlowResist,
				isCustom: true,
				resultsMultiplier: 100,
				resultsIsPercentage: true,
			},
		},
	});
}
