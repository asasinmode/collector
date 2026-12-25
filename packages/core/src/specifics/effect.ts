import type { IEffectData, TEffects } from '@lolcalc/data';
import { CONSTS, EFFECTS, ITEMS_BY_NAME, STAT_ICON } from '@lolcalc/data';
import type { IChampion, IChampionId } from '@lolcalc/data/types.js';
import type { IDamageIOVars, IStatsCalculationEffectVars, IVariableModifyMeta, TItemNameToId } from '@lolcalc/shared';
import { AbilityType, EffectObjectName, GRIEVOUS_WOUND_ITEMS, ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import { clamp, roundNumber } from '@lolcalc/shared/utils.ts';
import { addMultiplicative, combineCompounding } from '../calculate/util.ts';
import type { DamageSource, IBasicAttackVarsHook, ICalculateChampionStatsHookSource, IDamageSourceEffect, IOverrides } from '../DamageSource.ts';
import type { IEffectAbilityId, IGameAbilityId } from '../GameAbilityId.ts';
import { GameAbilityId } from '../GameAbilityId.ts';
import type { DetectItemVariables } from '../types';
import { championAbilityVariableValue, itemVariableValue } from '../variables/game.ts';
import { getLoadedChampionSpecific } from './championLoader.ts';
import { DRAGON_SPECIFICS } from './dragon.ts';
import { EFFECTS_META } from './effectsMeta.ts';
import type { IDeriveProgressFn, IEffectControlsProps, IExtraOnValueUpdate, IInternalDataOf, IInternalDragonDataOf, IInternalItemDataOf, ISelectEffectSourceProps, ISpecificVariablesTyped } from './index.ts';
import { defineVariables, HOOK_PRIORITIES } from './index.ts';
import { ITEM_SPECIFICS } from './item.ts';

const MeleeRangedEnumOptions = {
	none: 0,
	melee: 1,
	ranged: 2,
};

/* kept in sync with Rell.abilities.passive.variants[0].dataValues.MaxStacks[1] by invariants.test.ts */
const RELL_P_MAX_STACKS = 5;
/* kept in sync with Corki.abilities.e.variants[0].dataValues.ShredCap[1] by invariants.test.ts */
const CORKI_E_MAX_STACKS = 4;

function booleanSetupData(data: [number] | undefined): [number] {
	return [clamp(0, data?.[0] ?? 0, 1)];
}

function progressSetupData(data: [number] | undefined): [number] {
	return [clamp(0, data?.[0] ?? 0, 100)];
}

const meleeRangedEnumEffect = {
	setupData(data: [number] | undefined): [number] {
		return [clamp(0, data?.[0] ?? 0, MeleeRangedEnumOptions.ranged)];
	},
	imgText(data: [number]) {
		return data[0] === MeleeRangedEnumOptions.melee ? 'm' : data[0] === MeleeRangedEnumOptions.ranged ? 'r' : '';
	},
	enumOptions: MeleeRangedEnumOptions,
	maxValue: MeleeRangedEnumOptions.ranged,
};

function championSourceControls(championId: IChampionId): ISelectEffectSourceProps {
	return {
		invalidMessage: (source) => {
			if (source.listedChampion.value?.id !== championId) {
				return `it's not ${championId}`;
			}
		},
	};
}

function getLoadedChampionEffect<Name extends EffectObjectName, Id extends IChampionId>(self: DamageSource, effectName: Name, championId: Id) {
	const effect = self.getEffect(effectName)?.[0];
	if (effect?.champion.value?.id !== championId) {
		return undefined;
	}
	const specific = getLoadedChampionSpecific(championId);
	return specific && { effect, champion: effect.champion.value as IChampion, specific };
}

function apSnapshotEffectControls(effectName: EffectObjectName, defaultValue: number): IEffectControlsProps<[number, number?]> {
	return {
		refresh(source) {
			const effect = source.getEffect(effectName)?.[0] ?? source.addEffect(GameAbilityId.build(AbilityType.effect, effectName), [defaultValue]);
			effect.data.value[1] = effect.source.value?.stats.value.total.abilityPower ?? 0;
		},
		currentlySnapshot(effectData) {
			return `calculating using: <scaleap>%i:${STAT_ICON.abilityPower}% ${roundNumber(effectData?.[1] ?? 0, 3)}</scaleap>`;
		},
	};
}

function allyMagicOnHitWatchKey(effect: IDamageSourceEffect, scaleKey: (source: DamageSource) => number): string {
	const source = effect.source.value;
	if (!source) {
		return '';
	}
	const { total } = source.stats.value;
	const { dealt } = source.damageIOVars.value;
	const hasLdr = source.items.value.some((item) => item?.id === ITEM_NAME_TO_ID.ldr);
	return `${scaleKey(source)}-${total.abilityPower}-${total.flatMagicPen}-${total.percentMagicPen}-${dealt.additiveAmp.all}-${dealt.additiveAmp.abilityOnHit}-${dealt.shadowflameCrit}-${dealt.shadowflameCritBonus}-${dealt.reductionMult}-${hasLdr}`;
}

function simpleItemSlowEffect<K extends keyof TItemNameToId>(itemDataProp: keyof IInternalItemDataOf<K>, effectVarKey: keyof IStatsCalculationEffectVars, getSlow: () => number, componentTooltip?: string) {
	return defineEffectSpecific<[isSlowed: number]>({
		setupData: booleanSetupData,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<K>)[itemDataProp]) {
				return [1];
			}
		},
		...(componentTooltip && { componentTooltip }),
		variables: simpleSlowEffectVariables(effectVarKey),
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { debuffs, effectVars }) {
					const slow = getSlow();
					effectVars[effectVarKey] = slow;
					debuffs.percentageMSSlow.push(slow);
				},
			},
		},
	});
}

/** specific effects' helpers, utils and calculations */
export const EFFECT_SPECIFICS = {
	[EffectObjectName.ghost]: defineEffectSpecific<[ghost: number]>({
		setupData: booleanSetupData,
		calculateHooks: {
			preItemTotal: {
				handler(self, _stats, { pipeline }) {
					const bonusMs = championAbilityVariableValue('MovespeedMod', {
						abilityKey: 'passive',
						abilityVariant: (EFFECTS as TEffects)[EffectObjectName.ghost],
						allAbilitiesVariants: [],
						damageSource: { level: { value: self.level.value } } as DamageSource,
					});
					if (typeof bonusMs.value === 'number') {
						pipeline.totalBonusPercentMoveSpeed += bonusMs.value;
					} else {
						console.warn('[EFFECT_SPECIFICS ghost] failed to calculate bonus ms');
					}
				},
			},
		},
	}),
	[EffectObjectName.cleanse]: defineEffectSpecific<[cleanse: number]>({
		setupData: booleanSetupData,
		calculateHooks: {
			postInit: {
				handler(_self, _stats, { pipeline }) {
					pipeline.tenacityBucketB = addMultiplicative(pipeline.tenacityBucketB, (EFFECTS as TEffects)[EffectObjectName.cleanse].dataValues.TenacityValue[1]!);
				},
			},
		},
	}),
	[EffectObjectName.heal]: defineEffectSpecific<[heal: number]>({
		setupData: booleanSetupData,
		calculateHooks: {
			preItemTotal: {
				handler(_self, _stats, { pipeline }) {
					pipeline.totalMultiplicativeMoveSpeed = combineCompounding(pipeline.totalMultiplicativeMoveSpeed, (EFFECTS as TEffects)[EffectObjectName.heal].dataValues.MoveSpeed[1]!);
				},
			},
		},
	}),
	[EffectObjectName.exhaust]: defineEffectSpecific<[exhaust: number]>({
		setupData: booleanSetupData,
		variables: defineVariables({
			staticKnown: {
				Slow: [(EFFECTS as TEffects).summonerExhaust.dataValues.Slow[1]],
				SlowDuration: [(EFFECTS as TEffects).summonerExhaust.dataValues.DebuffDuration[1]!],
			},
			meta: {
				Slow: {
					type: VariableType.affectedBySlowResist,
					resultsIsPercentage: true,
				},
				SlowDuration: VariableType.affectedByTenacity,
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
		setupData: booleanSetupData,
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
				return value * (1 - CONSTS.defaultGrievous);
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
		setupData: progressSetupData,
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
				return value * (1 - effectData[0] / 100);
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
		setupData: booleanSetupData,
		calculateHooks: {
			preItemTotal: {
				handler(self, _args, { pipeline }) {
					/* checked and it doesn't stack */
					if (!(self.internalItemData.value as IInternalItemDataOf<'shurelya'>).iSpeech) {
						pipeline.totalBonusPercentMoveSpeed += ITEMS_BY_NAME.shurelya?.dataValues.ActiveMoveSpeed;
					}
				},
			},
		},
	}),
	[EffectObjectName.ardentSanctify]: defineEffectSpecific<[isSanctified: number]>({
		setupData: booleanSetupData,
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
		setupData: booleanSetupData,
		calculateHooks: {
			preItemTotal: {
				handler(self, { effectStats }, { pipeline }) {
					if (!(self.internalItemData.value as IInternalItemDataOf<'staffOfFlowingWater'>).rapids) {
						ITEM_SPECIFICS[ITEM_NAME_TO_ID.staffOfFlowingWater].calculatePassive(effectStats, pipeline);
					}
				},
			},
		},
	}),
	[EffectObjectName.bandlepipesFanfare]: defineEffectSpecific<[fanfare: number]>({
		...meleeRangedEnumEffect,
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
	}),
	[EffectObjectName.knightsVowSacrifice]: defineEffectSpecific<[hasSacrifice: number]>({
		setupData: booleanSetupData,
		damageIOVars(_self, vars) {
			vars.taken.postMitigationMult *= 1 - ITEMS_BY_NAME.knightsVow?.dataValues.DamageRedirection;
		},
	}),
	[EffectObjectName.frozenHeartWintersCaress]: defineEffectSpecific<[wCaressed: number]>({
		setupData: booleanSetupData,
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
					AttackSpeedReduction: self.stats.value.effectVars.frozenHeartCaress ?? 0,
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
				handler(_self, _stats, { effectVars, debuffs }) {
					/* set here to multiplier, then in postTotal calculated into actual attack speed reduction */
					effectVars.frozenHeartCaress = -1 * ITEMS_BY_NAME.frozenHeart?.dataValues.ASPDSlow;
					debuffs.cripple = addMultiplicative(debuffs.cripple, effectVars.frozenHeartCaress);
					debuffs.totalAdditiveCripple += effectVars.frozenHeartCaress;
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs }) {
					effectVars.frozenHeartCaress = (debuffs.totalCrippledAttackSpeed * effectVars.frozenHeartCaress!) / (debuffs.totalAdditiveCripple || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.serpentsFangVenom]: defineEffectSpecific<[shieldReavedBy: number]>({
		...meleeRangedEnumEffect,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'serpentsFang'>).sVenom) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
		modifyVariable: {
			type: [VariableType.shield],
			handler(value, _meta, effectData) {
				const reducePercentage = itemVariableValue('ShieldWoundMeleeRangedSplit' satisfies DetectItemVariables<(typeof ITEMS_BY_NAME)['serpentsFang']>, {
					item: ITEMS_BY_NAME.serpentsFang,
					isRanged: effectData[0] === MeleeRangedEnumOptions.ranged,
				});
				return value * (1 - (reducePercentage.value as number) / 100);
			},
		},
	}),
	[EffectObjectName.rylaisRimefrost]: simpleItemSlowEffect<'rylaisScepter'>('rimefrost', 'rylaiSlow', () => ITEMS_BY_NAME.rylaisScepter?.dataValues.SlowAmount),
	[EffectObjectName.abyssalMaskUnmake]: defineEffectSpecific<[isUnmade: number]>({
		setupData: booleanSetupData,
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
		setupData: booleanSetupData,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'horizonFocus'>).hypershot) {
				return [1];
			}
		},
		damageIOVars(_self, vars) {
			vars.taken.attackerAdditiveAmp += ITEMS_BY_NAME.horizonFocus?.dataValues.DamageAmp;
		},
	}),
	[EffectObjectName.bloodletterVileDecay]: defineEffectSpecific<[vileDecayStacks: number]>({
		maxValue: ITEM_SPECIFICS[ITEM_NAME_TO_ID.bloodlettersCurse].MAX_STACKS,
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.bloodlettersCurse].MAX_STACKS)];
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
					Shred: self.stats.value.effectVars.bloodlettersCurseCarveShred ?? 0,
					MagicResistShredded: self.stats.value.effectVars.bloodlettersMRReduced ?? 0,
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
				handler(self, _stats, { effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.bloodletterVileDecay)?.[0];
					if (effect) {
						effectVars.bloodlettersCurseCarveShred = effect.data.value[0] * ITEMS_BY_NAME.bloodlettersCurse?.dataValues.ShredPerStack;
						debuffs.totalAdditiveMRShred += effectVars.bloodlettersCurseCarveShred;
						debuffs.percentageMRShred = addMultiplicative(debuffs.percentageMRShred, effectVars.bloodlettersCurseCarveShred);
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs }) {
					effectVars.bloodlettersMRReduced = (debuffs.shreddedMR * effectVars.bloodlettersCurseCarveShred!) / (debuffs.totalAdditiveMRShred || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.blackCleaverCarve]: defineEffectSpecific<[carveStacks: number]>({
		maxValue: ITEM_SPECIFICS[ITEM_NAME_TO_ID.blackCleaver].MAX_STACKS,
		setupData(data) {
			return [clamp(0, data?.[0] ?? 0, ITEM_SPECIFICS[ITEM_NAME_TO_ID.blackCleaver].MAX_STACKS)];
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
					Shred: self.stats.value.effectVars.blackCleaverCarveShred ?? 0,
					ArmorShredded: self.stats.value.effectVars.blackCleaverArmorReduced ?? 0,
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
				handler(self, _stats, { effectVars, debuffs }) {
					const effect = self.getEffect(EffectObjectName.blackCleaverCarve)?.[0];
					if (effect) {
						effectVars.blackCleaverCarveShred = effect.data.value[0] * ITEMS_BY_NAME.blackCleaver?.dataValues.ShredPerStack;
						debuffs.totalAdditiveArmorShred += effectVars.blackCleaverCarveShred;
						debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, effectVars.blackCleaverCarveShred);
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs }) {
					effectVars.blackCleaverArmorReduced = (debuffs.shreddedArmor * effectVars.blackCleaverCarveShred!) / (debuffs.totalAdditiveArmorShred || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.botrkClawingShadows]: simpleItemSlowEffect<'botrk'>('cShadows', 'botrkSlow', () => ITEMS_BY_NAME.botrk?.dataValues.MoveSpeedMod * -1),
	[EffectObjectName.zekesConvergenceFrostfireTempest]: simpleItemSlowEffect<'zekesConvergence'>('fTempest', 'zekesConvergenceSlow', () => ITEMS_BY_NAME.zekesConvergence?.dataValues.SlowAmount),
	[EffectObjectName.celestialOppositionBlessingShattered]: simpleItemSlowEffect<'celestialOpposition'>('mbSlow', 'celestialOppositionSlow', () => ITEMS_BY_NAME.celestialOpposition?.dataValues.SlowAmount),
	[EffectObjectName.randuinsHumility]: simpleItemSlowEffect<'randuinsOmen'>('humility', 'randuinSlow', () => ITEMS_BY_NAME.randuinsOmen?.dataValues.SlowAmount),
	[EffectObjectName.malignanceHatefog]: defineEffectSpecific<[hatefogged: number]>({
		setupData: booleanSetupData,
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
		setupData: booleanSetupData,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate'>).command) {
				return [1];
			}
		},
		damageIOVars(_self, vars) {
			vars.taken.ampMult.all *= 1 + ITEMS_BY_NAME.imperialMandate?.dataValues.DamageAmp;
		},
	}),
	[EffectObjectName.stridebreakerBShockwaveSlow]: simpleItemSlowEffect<'stridebreaker'>('tBShockwave', 'stridebreakerSlow', () => ITEMS_BY_NAME.stridebreaker?.dataValues.MSSlow * -1),
	[EffectObjectName.icebornGauntletFrostField]: defineEffectSpecific<[frostField: number]>({
		...meleeRangedEnumEffect,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'icebornGauntlet'>).frostField) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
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
		...meleeRangedEnumEffect,
		setupDataFromSourceItem(damageSource) {
			if ((damageSource.internalItemData.value as IInternalItemDataOf<'bloodsong'>).bloodsonged) {
				return [damageSource.stats.value.isRanged ? MeleeRangedEnumOptions.ranged : MeleeRangedEnumOptions.melee];
			}
		},
		damageIOVars(_self, vars, effectData) {
			vars.taken.ampMult.all *= 1 + (effectData[0] === MeleeRangedEnumOptions.ranged ? ITEMS_BY_NAME.bloodsong?.dataValues.RangedDamageAmp : ITEMS_BY_NAME.bloodsong?.dataValues.MeleeDamageAmp);
		},
	}),
	[EffectObjectName.seryldaBitterCold]: simpleItemSlowEffect<'seryldasGrudge'>('bitterCold', 'seryldaSlow', () => ITEMS_BY_NAME.seryldasGrudge?.dataValues.SlowAmount, "The slow will be applied regardless of the target's current hp"),
	[EffectObjectName.gunbladeLightningBolt]: simpleItemSlowEffect<'hextechGunblade'>('lBolt', 'hextechGunbladeSlow', () => ITEMS_BY_NAME.hextechGunblade?.dataValues.SlowAmount),
	[EffectObjectName.amumuPCursedTouch]: defineEffectSpecific<[isCursed: number]>({
		setupData: booleanSetupData,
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
		setupData: booleanSetupData,
		calculateHooks: {
			postInit: {
				handler(self, _stats, { pipeline }) {
					const effect = self.getEffect(EffectObjectName.jannaPTailwind)?.[0];
					if (effect?.champion.value?.id === 'Janna') {
						const bonusMS = championAbilityVariableValue('MSPercentAlly', {
							abilityKey: 'passive',
							abilityVariant: (effect.champion.value as IChampion).abilities.passive.variants[0]!,
						});
						if (typeof bonusMS.value === 'number') {
							pipeline.totalBonusPercentMoveSpeed += bonusMS.value;
						} else {
							console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.jannaPTailwind}] failed to calculate passive ms`, bonusMS);
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.apheliosGravitumSlow]: defineEffectSpecific<[gravitumed: number]>({
		setupData: progressSetupData,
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
					const match = getLoadedChampionEffect(self, EffectObjectName.apheliosGravitumSlow, 'Aphelios');
					if (match && match.effect.data.value[0]) {
						effectVars.apheliosGravitumSlow = match.specific.q.calculateGravitumSlow(match.champion, match.effect.data.value[0]);
						debuffs.percentageMSSlow.push(effectVars.apheliosGravitumSlow / 100);
					}
				},
			},
		},
	}),
	[EffectObjectName.ashePFrostShot]: defineEffectSpecific<[frostShot: number]>({
		setupData: progressSetupData,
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
		sourceControls: championSourceControls('Ashe'),
		variables: simpleSlowEffectVariables('ashePSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { effectVars, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.ashePFrostShot, 'Ashe');
					if (match) {
						const slow = match.specific.passive.calculateSlow(match.champion, match.effect.data.value[0], match.effect.source.value?.level.value ?? 1);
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
		setupData: booleanSetupData,
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Lissandra'>).applyZombieSlow];
		},
		variables: simpleSlowEffectVariables('lissandraPSlow'),
		calculateHooks: {
			postInit: {
				handler(self, _stats, { effectVars, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.lissandraPIcebornSubjugation, 'Lissandra');
					if (match) {
						effectVars.lissandraPSlow = match.specific.passive.calculateSlow(match.champion);
						debuffs.percentageMSSlow.push(effectVars.lissandraPSlow);
					}
				},
			},
		},
	}),
	[EffectObjectName.nunuPCallOfFreljord]: defineEffectSpecific<[isCalledByFreljord: number]>({
		setupData: booleanSetupData,
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { pipeline }) {
					if ((self.internalData.value as IInternalDataOf<'Nunu'>).isPassiveActive) {
						return;
					}

					const match = getLoadedChampionEffect(self, EffectObjectName.nunuPCallOfFreljord, 'Nunu');
					if (match) {
						const { bonusASPercent, bonusMSPercent } = match.specific.passive.calculateBuffs(match.champion);
						effectStats.bonusAttackSpeedPercent += bonusASPercent;
						pipeline.totalBonusPercentMoveSpeed += bonusMSPercent;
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
	[EffectObjectName.rellPBreakMold]: defineEffectSpecific<[breakTheMoldStacks: number, totalArmor?: number, totalMR?: number]>({
		maxValue: RELL_P_MAX_STACKS,
		setupData(data, self): [number, number | undefined, number | undefined] {
			const { armor, magicResist } = self.stats.value.total;
			return [clamp(0, data?.[0] ?? 0, RELL_P_MAX_STACKS), data?.[1] ?? armor, data?.[2] ?? magicResist];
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
				const effect = source.getEffect(EffectObjectName.rellPBreakMold)?.[0];
				if (!effect) {
					source.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.rellPBreakMold), [RELL_P_MAX_STACKS]);
					return;
				}

				if (!isSourceChange || effect.data.value[1] === undefined || effect.data.value[2] === undefined) {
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
		sourceControls: championSourceControls('Rell'),
		variables: defineVariables({
			known: {
				ResistStealPercent: [],
				StolenArmor: [],
				StolenMagicResist: [],
			},
			calculate(self) {
				return {
					ResistStealPercent: self.stats.value.effectVars.rellPResistsStealPercent ?? 0,
					StolenArmor: self.stats.value.effectVars.rellPArmorStolen ?? 0,
					StolenMagicResist: self.stats.value.effectVars.rellPMRStolen ?? 0,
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
					const match = getLoadedChampionEffect(self, EffectObjectName.rellPBreakMold, 'Rell');
					if (!match) {
						return;
					}

					const { stealPercent, stolenArmor, stolenMR } = match.specific.passive.stolenResists(match.effect.data.value, match.champion, match.effect.source.value?.level.value);
					effectVars.rellPResistsStealPercent = stealPercent;
					effectVars.rellPArmorStolen = stolenArmor;
					effectVars.rellPMRStolen = stolenMR;
					bonusStats.armor -= effectVars.rellPArmorStolen;
					bonusStats.magicResist -= effectVars.rellPMRStolen;
				},
			},
		},
	}),
	[EffectObjectName.viWDentingBlows]: defineEffectSpecific<[dentingBlows: number]>({
		setupData: booleanSetupData,
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Vi'>).applyWPen];
		},
		variables: defineVariables({
			known: {
				ArmorReduced: [],
			},
			calculate(self) {
				return {
					ArmorReduced: self.stats.value.effectVars.viWArmorReduced ?? 0,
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
				handler(self, _stats, { pipeline, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.viWDentingBlows, 'Vi');
					if (match) {
						pipeline.viWArmorReductionPercent = match.specific.w.calculateArmorReduction(match.champion);
						if (!Number.isNaN(pipeline.viWArmorReductionPercent)) {
							debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, pipeline.viWArmorReductionPercent);
							debuffs.totalAdditiveArmorShred += pipeline.viWArmorReductionPercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, pipeline }) {
					effectVars.viWArmorReduced = (debuffs.shreddedArmor * pipeline.viWArmorReductionPercent!) / (debuffs.totalAdditiveArmorShred || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.jayceRResistShred]: defineEffectSpecific<[mercuryCannon: number]>({
		setupData: booleanSetupData,
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Jayce'>).applyRShred];
		},
		watch(effect) {
			return effect.source.value?.level.value;
		},
		sourceControls: championSourceControls('Jayce'),
		variables: defineVariables({
			known: {
				ShreddedArmor: [],
				ShreddedMR: [],
			},
			calculate(self) {
				return {
					ShreddedArmor: self.stats.value.effectVars.jayceRShreddedArmor ?? 0,
					ShreddedMR: self.stats.value.effectVars.jayceRShreddedMR ?? 0,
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
				handler(self, _stats, { pipeline, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.jayceRResistShred, 'Jayce');
					if (match) {
						pipeline.jayceRResistsReductionPercent = match.specific.r.calculateResistsShred(match.champion, match.effect.source.value?.level.value ?? 1);
						if (!Number.isNaN(pipeline.jayceRResistsReductionPercent)) {
							debuffs.percentageArmorShred = addMultiplicative(debuffs.percentageArmorShred, pipeline.jayceRResistsReductionPercent);
							debuffs.percentageMRShred = addMultiplicative(debuffs.percentageMRShred, pipeline.jayceRResistsReductionPercent);
							debuffs.totalAdditiveArmorShred += pipeline.jayceRResistsReductionPercent;
							debuffs.totalAdditiveMRShred += pipeline.jayceRResistsReductionPercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, pipeline }) {
					effectVars.jayceRShreddedArmor = (debuffs.shreddedArmor * pipeline.jayceRResistsReductionPercent!) / (debuffs.totalAdditiveArmorShred || 1);
					effectVars.jayceRShreddedMR = (debuffs.shreddedMR * pipeline.jayceRResistsReductionPercent!) / (debuffs.totalAdditiveMRShred || 1);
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
		sourceControls: championSourceControls('Nami'),
		effectControls: apSnapshotEffectControls(EffectObjectName.namiPSurgingTides, 100),
		variables: defineVariables({
			known: {
				BonusMS: [],
			},
			calculate(self) {
				return {
					BonusMS: self.stats.value.effectVars.namiPassiveBonusMS ?? 0,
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
					const match = getLoadedChampionEffect(self, EffectObjectName.namiPSurgingTides, 'Nami');
					if (match) {
						const [progress, totalAP] = match.effect.data.value;
						effectVars.namiPassiveBonusMS = match.specific.passive.calculateMS(match.champion, progress, totalAP ?? 0);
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
		setupData: progressSetupData,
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
		sourceControls: championSourceControls('Nasus'),
		variables: defineVariables({
			known: {
				AttackSpeedSlow: [],
				MoveSpeedSlow: [],
				AttackSpeedReduction: [],
			},
			calculate(self) {
				return {
					MoveSpeedSlow: self.stats.value.effectVars.nasusWSlow ?? 0,
					AttackSpeedSlow: self.stats.value.effectVars.nasusWCripple ?? 0,
					AttackSpeedReduction: self.stats.value.effectVars.nasusWASReduced ?? 0,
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
				handler(self, _stats, { effectVars, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.nasusWWither, 'Nasus');
					if (match) {
						const wLevel = match.effect.source.value?.abilityLevels.value.w ?? 1;
						effectVars.nasusWSlow = match.specific.w.calculateSlow(match.champion, match.effect.data.value[0], wLevel);
						debuffs.percentageMSSlow.push(effectVars.nasusWSlow / 100);

						const msToASSlowRatio = championAbilityVariableValue('AttackSpeedSlowMult', {
							abilityKey: 'w',
							abilityVariant: match.champion.abilities.w.variants[0]!,
							abilityLevel: wLevel,
						});
						if (typeof msToASSlowRatio.value === 'number') {
							effectVars.nasusWCripple = (effectVars.nasusWSlow * msToASSlowRatio.value) / 100;
							debuffs.cripple = addMultiplicative(debuffs.cripple, effectVars.nasusWCripple);
							debuffs.totalAdditiveCripple += effectVars.nasusWCripple;
						} else {
							console.warn(`[EFFECT_SPECIFICS ${EffectObjectName.nasusWWither}] failed to calculate ms to as slow ratio`, msToASSlowRatio);
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs }) {
					effectVars.nasusWASReduced = (debuffs.totalCrippledAttackSpeed * effectVars.nasusWCripple!) / (debuffs.totalAdditiveCripple || 1);
				},
				priority: HOOK_PRIORITIES.postTotal.recordKeeping,
			},
		},
	}),
	[EffectObjectName.oriannaWMS]: defineEffectSpecific<[msProgress: number]>({
		setupData: progressSetupData,
		imgText(_data, self) {
			const { oriannaWBonusMS } = self.stats.value.effectVars;
			return oriannaWBonusMS ? `${Math.round(oriannaWBonusMS)}%` : 0;
		},
		deriveProgressValue: (_value, self) => {
			return self?.stats.value.effectVars.oriannaWBonusMS ?? 0;
		},
		sourceControls: championSourceControls('Orianna'),
		watch(effect) {
			return effect.source.value?.abilityLevels.value.w;
		},
		calculateHooks: {
			postInit: {
				handler(self, _stats, { pipeline, effectVars }) {
					if (self.champion.value?.id === 'Orianna' && (self.internalData.value as IInternalDataOf<'Orianna'>).wMSProgress) {
						return;
					}

					const match = getLoadedChampionEffect(self, EffectObjectName.oriannaWMS, 'Orianna');
					if (match) {
						const ms = match.specific.w.calculateMS(match.effect.data.value[0], match.champion, match.effect.source.value?.abilityLevels.value.w ?? 1);
						if (!Number.isNaN(ms)) {
							pipeline.totalBonusPercentMoveSpeed += ms * 0.01;
							effectVars.oriannaWBonusMS = ms;
						}
					}
				},
			},
		},
	}),
	[EffectObjectName.oriannaETheBall]: defineEffectSpecific<[applyEResists: number]>({
		setupData: booleanSetupData,
		sourceControls: championSourceControls('Orianna'),
		watch(effect) {
			return effect.source.value?.abilityLevels.value.e;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { pipeline }) {
					if (self.champion.value?.id === 'Orianna' && (self.internalData.value as IInternalDataOf<'Orianna'>).applyEResists) {
						return;
					}

					const match = getLoadedChampionEffect(self, EffectObjectName.oriannaETheBall, 'Orianna');
					if (match) {
						const resists = match.specific.e.calculateResists(match.champion, match.effect.source.value?.abilityLevels.value.e ?? 1);
						if (!Number.isNaN(resists)) {
							effectStats.armor += resists;
							effectStats.magicResist += resists;
							pipeline.ignoredMountainArmor += resists;
							pipeline.ignoredMountainMR += resists;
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
	[EffectObjectName.corkiEGatlingGun]: defineEffectSpecific<[gatlingGunStacks: number]>({
		maxValue: CORKI_E_MAX_STACKS,
		setupData(data): [number] {
			return [clamp(0, data?.[0] ?? 0, CORKI_E_MAX_STACKS)];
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
		sourceControls: championSourceControls('Corki'),
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.corkiEGatlingGun, 'Corki');
					if (!match) {
						return;
					}

					const shreddedResists = match.specific.e.shreddedResists(match.effect.data.value[0], match.champion, match.effect.source.value?.abilityLevels.value.e);
					effectStats.armor -= shreddedResists;
					effectStats.magicResist -= shreddedResists;
				},
			},
		},
	}),
	[EffectObjectName.ivernWBrushmaker]: defineEffectSpecific<[brushmaker: number]>({
		setupData: booleanSetupData,
		sourceControls: championSourceControls('Ivern'),
		watch: (effect) => allyMagicOnHitWatchKey(effect, (source) => source.abilityLevels.value.w),
		isAppliedBySelf(self) {
			return self.champion.value?.id === 'Ivern' && (self.internalData.value as IInternalDataOf<'Ivern'>).applyW;
		},
		variables: defineVariables({
			known: {
				OnHitDamage: [],
			},
			calculate(self) {
				if (self.champion.value?.id === 'Ivern' && (self.internalData.value as IInternalDataOf<'Ivern'>).applyW) {
					return {
						OnHitDamage: getLoadedChampionSpecific('Ivern')?.w.calculateOnHitDamage(self.champion.value, true, self) ?? 0,
					};
				}

				const match = getLoadedChampionEffect(self, EffectObjectName.ivernWBrushmaker, 'Ivern');
				return {
					OnHitDamage: match ? match.specific.w.calculateOnHitDamage(match.champion, self.champion.value?.id === 'Ivern', match.effect.source.value) : 0,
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
		sourceControls: championSourceControls('Lulu'),
		effectControls: apSnapshotEffectControls(EffectObjectName.luluWBuff, 1),
		watch(effect) {
			return effect.source.value?.abilityLevels.value.w;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { pipeline }) {
					if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).wSnapshotAP !== undefined) {
						return;
					}

					const match = getLoadedChampionEffect(self, EffectObjectName.luluWBuff, 'Lulu');
					if (match) {
						const [, totalAP] = match.effect.data.value;
						const [bonusMS, bonusAS] = match.specific.w.calculateBuff(match.champion, match.effect.source.value?.abilityLevels.value.w ?? 1, totalAP ?? 0);
						if (!Number.isNaN(bonusMS)) {
							pipeline.totalBonusPercentMoveSpeed += bonusMS;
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
		setupData: booleanSetupData,
		onValueUpdate(value, self) {
			if (value && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE) {
				(self.internalData.value as IInternalDataOf<'Lulu'>).applyE = 0;
			}
		},
		sourceControls: championSourceControls('Lulu'),
		watch: (effect) => allyMagicOnHitWatchKey(effect, (source) => source.level.value),
		isAppliedBySelf(self) {
			return self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE;
		},
		variables: defineVariables({
			known: {
				OnHitDamage: [],
			},
			calculate(self) {
				if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).applyE) {
					return {
						OnHitDamage: getLoadedChampionSpecific('Lulu')?.e.calculateOnHitDamage(self.champion.value, self)[0] ?? 0,
					};
				}

				const match = getLoadedChampionEffect(self, EffectObjectName.luluEPixsAssistance, 'Lulu');
				return {
					OnHitDamage: match ? match.specific.e.calculateOnHitDamage(match.champion, match.effect.source.value)[0] : 0,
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
		sourceControls: championSourceControls('Lulu'),
		effectControls: apSnapshotEffectControls(EffectObjectName.luluRWildGrowth, 1),
		watch(effect) {
			return effect.source.value?.abilityLevels.value.r;
		},
		calculateHooks: {
			postInit: {
				handler(self, { effectStats }, { effectVars }) {
					if (self.champion.value?.id === 'Lulu' && (self.internalData.value as IInternalDataOf<'Lulu'>).rSnapshotAP !== undefined) {
						return;
					}

					const match = getLoadedChampionEffect(self, EffectObjectName.luluRWildGrowth, 'Lulu');
					if (match) {
						const [, totalAP] = match.effect.data.value;
						const bonusHP = match.specific.r.calculateBonusHP(match.champion, match.effect.source.value?.abilityLevels.value.r ?? 1, totalAP ?? 0);
						if (!Number.isNaN(bonusHP)) {
							effectVars.luluRBonusHP = bonusHP;
							effectStats.hp += bonusHP;
						}
					}
				},
			},
			preBonus: {
				handler(_self, { itemPassivesStats, itemTotalStats }, { variables, pipeline, effectVars }) {
					if (effectVars.luluRBonusHP && pipeline.riftmakerBonusHPToAP) {
						const ap = effectVars.luluRBonusHP * pipeline.riftmakerBonusHPToAP;
						itemPassivesStats.abilityPower += ap;
						itemTotalStats.abilityPower += ap;
						variables.riftmakerVoidInfusion! += ap;
						pipeline.apMultipliersBase += ap;
					}
				},
			},
		},
	}),
	[EffectObjectName.fioraWRiposte]: defineEffectSpecific<[riposte: number]>({
		setupData: booleanSetupData,
		setupDataFromInternalData(damageSource) {
			return [(damageSource.internalData.value as IInternalDataOf<'Fiora'>).applyW];
		},
		variables: defineVariables({
			known: {
				AttackSpeedReduction: [],
			},
			calculate(self) {
				return {
					AttackSpeedReduction: self.stats.value.effectVars.fioraWASReduced ?? 0,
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
				handler(self, _stats, { pipeline, debuffs }) {
					const match = getLoadedChampionEffect(self, EffectObjectName.fioraWRiposte, 'Fiora');
					if (match) {
						pipeline.fioraWCripplePercent = match.specific.w.calculateAttackSpeedSlow(match.champion);
						if (!Number.isNaN(pipeline.fioraWCripplePercent)) {
							debuffs.cripple = addMultiplicative(debuffs.cripple, pipeline.fioraWCripplePercent);
							debuffs.totalAdditiveCripple += pipeline.fioraWCripplePercent;
						}
					}
				},
			},
			postTotal: {
				handler(_self, _stats, { effectVars, debuffs, pipeline }) {
					effectVars.fioraWASReduced = (debuffs.totalCrippledAttackSpeed * pipeline.fioraWCripplePercent!) / (debuffs.totalAdditiveCripple || 1);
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
	setupData: (data: T | undefined, self: DamageSource) => T;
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
	maxValue?: number;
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
	variables?: ISpecificVariablesTyped<never>;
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

function defineEffectSpecific<T extends (number | undefined)[] = [number]>(config: Omit<IEffectSpecific<T>, 'sourceAbility' | 'label'>): IEffectSpecific<T> {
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

function groupChampionEffectsBy(prop: 'setupDataFromInternalData' | 'isAppliedBySelf'): Partial<Record<IChampionId, IApplicableEffect[]>> {
	const acc: Partial<Record<IChampionId, IApplicableEffect[]>> = {};
	for (const [effectObjectName, effectSpecific] of EFFECT_SPECIFICS_OBJECT_ENTRIES) {
		if (!effectSpecific[prop]) {
			continue;
		}
		if (effectSpecific.sourceAbility.type !== AbilityType.champion) {
			console.error(`[specifics/effect] ${prop} found on non-champion effect`, effectObjectName, effectSpecific);
			continue;
		}
		const value: IApplicableEffect = [GameAbilityId.build(AbilityType.effect, effectObjectName), effectSpecific];
		(acc[effectSpecific.sourceAbility.id] ??= []).push(value);
	}
	return acc;
}

const EFFECTS_APPLIED_BY_CHAMPIONS_TO_TARGET = groupChampionEffectsBy('setupDataFromInternalData');
const EFFECTS_APPLICABLE_TO_SELF_BY_CHAMPION = groupChampionEffectsBy('isAppliedBySelf');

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
		let effectData: (number | undefined)[] | undefined;
		let champion: IChampion | undefined;

		if (effectSpecific.setupDataFromSourceItem) {
			effectData = effectSpecific.setupDataFromSourceItem(source, target);
		} else if (effectSpecific.setupDataFromDragonData) {
			effectData = effectSpecific.setupDataFromDragonData(source, target);
		} else if (effectSpecific.setupDataFromInternalData) {
			effectData = effectSpecific.setupDataFromInternalData(source, target);
			champion = source.champion.value;
		}

		if (effectData?.[0]) {
			target.addEffect(effectAbilityId, effectData, true, source, champion, true);
		}
	}
	return target;
}

function simpleSlowEffectVariables(effectVarsKey: keyof IStatsCalculationEffectVars): ISpecificVariablesTyped<never> {
	return defineVariables({
		known: {
			Slow: [],
		},
		calculate(self) {
			return {
				Slow: self.stats.value.effectVars[effectVarsKey] ?? 0,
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
