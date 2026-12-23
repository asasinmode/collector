import type { IBasicAttackVars, IDamageIOVars, IEffectOntoTargetVars, IVariableModifyMeta } from '@lolcalc/shared';
import { AbilityType, ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import type { DamageSource, IBasicAttackOnHitEntry, IBasicAttackVarsHook } from '../DamageSource';
import { GameAbilityId } from '../GameAbilityId.ts';
import type { IGameAbilityId } from '../GameAbilityId.ts';

export function calculateEffectsOntoTargetVars(self: DamageSource): IEffectOntoTargetVars {
	const rv: IEffectOntoTargetVars = {};

	for (const hook of self.effectOntoTargetVarsHooks.all.value) {
		hook(self, rv);
	}

	return rv;
}

export function calculateResistPercentageReduction(resists: number): number {
	return resists >= 0 ? resists / (resists + 100) : resists / (100 - resists);
}

export function modifyByResists(value: number, flatPen: number, percentPen: number, resists = 0): number {
	const effectiveResists = resists < 0 ? resists : Math.max(0, resists * (1 - percentPen) - flatPen);
	return value * (1 - calculateResistPercentageReduction(effectiveResists));
}

export interface IModifiedDamageOptions {
	/** populated with intermediate damage values: `stage2Damage` after Stage 2 (used for Corki passive) and `preResistDamage` after Stage 2 & Stage 3 (used for Amumu's Curse) */
	out?: { preResistDamage?: number; stage2Damage?: number };
	/** skip Stage 3 target damage amplifiers (`taken.ampMult`); used for Amumu's Curse true damage which already inherited them from its triggering magic hit */
	skipTargetAmps?: boolean;
}

/**
 * 6-stage damage calculation pipeline matching in-game observations (see `packages/core/docs/damage.md`).
 * used by both ability/item/dragon variables (`GLOBAL_MODIFY_VARIABLE_FNS`) and basic attacks (`sourceDamageBasicAttackVars`).
 */
export function calculateModifiedDamage(
	rawValue: number,
	damageType: typeof VariableType.physical | typeof VariableType.magic | typeof VariableType.true | typeof VariableType.adaptive,
	source: DamageSource,
	target: DamageSource | undefined,
	modifyMeta: IVariableModifyMeta = {},
	options?: IModifiedDamageOptions,
): number {
	const out = options?.out;
	if (rawValue <= 0 || !Number.isFinite(rawValue)) {
		if (out) {
			out.stage2Damage = rawValue;
			out.preResistDamage = rawValue;
		}
		return rawValue;
	}

	if (modifyMeta.ticks && modifyMeta.ticks > 1) {
		const tickOut: { preResistDamage?: number; stage2Damage?: number } | undefined = out ? {} : undefined;
		const singleTick = calculateModifiedDamage(rawValue / modifyMeta.ticks, damageType, source, target, { ...modifyMeta, ticks: 1 }, { ...options, out: tickOut });
		if (out) {
			if (tickOut?.stage2Damage !== undefined) {
				out.stage2Damage = tickOut.stage2Damage * modifyMeta.ticks;
			}
			if (tickOut?.preResistDamage !== undefined) {
				out.preResistDamage = tickOut.preResistDamage * modifyMeta.ticks;
			}
		}
		return singleTick * modifyMeta.ticks;
	}

	const resolvedType = damageType === VariableType.adaptive ? (source.stats.value.meta.adaptiveDamageType as typeof VariableType.physical | typeof VariableType.magic) : damageType;

	const dealt = (source.calculationDamageTarget.value === target ? source.damageIOVars.value : sourceDamageIOVars(source, target)).dealt;
	const taken = target?.damageIOVars.value.taken;
	const sourceAdditiveAmp =
		modifyMeta.source === 'ability' || modifyMeta.source === 'passive'
			? dealt.additiveAmp.abilityAndPassive
			: modifyMeta.source === 'abilityOnHit'
				? dealt.additiveAmp.abilityOnHit
				: modifyMeta.source === 'dragon'
					? dealt.additiveAmp.dragon
					: modifyMeta.source === 'itemActive'
						? dealt.additiveAmp.itemActive
						: 0;

	if (modifyMeta.fromBasicAttackStage2) {
		const damage = rawValue * (1 + dealt.additiveAmp.all + (taken?.attackerAdditiveAmp ?? 0)) * dealt.physicalBasicAttackMult;
		if (out) {
			out.stage2Damage = damage;
			out.preResistDamage = damage;
		}
		return damage;
	}

	// Stage 2: Attacker boosts (applies to physical, magic, and true)
	let damage = rawValue * (1 + dealt.additiveAmp.all + (taken?.attackerAdditiveAmp ?? 0) + sourceAdditiveAmp);

	if (modifyMeta.source === 'basicAttack' && resolvedType === VariableType.physical) {
		damage *= dealt.physicalBasicAttackMult;
	}

	if ((resolvedType === VariableType.magic || resolvedType === VariableType.true) && dealt.shadowflameCrit && !(modifyMeta.source === 'basicAttack' && resolvedType === VariableType.magic)) {
		damage *= 1 + dealt.shadowflameCritBonus * (1 - (taken?.critDamageReduction ?? 0));
	}

	if (out) {
		out.stage2Damage = damage;
	}

	// Stage 3: Pre-resist percentage multipliers (target amps apply to direct true damage too; reductions are non-true only)
	if (resolvedType === VariableType.true) {
		if (taken && !options?.skipTargetAmps) {
			damage *= taken.ampMult.all;
		}
		if (out) {
			out.preResistDamage = damage;
		}
		return damage;
	}

	damage *= dealt.reductionMult;
	if (taken) {
		damage *= (options?.skipTargetAmps ? 1 : taken.ampMult.all * taken.ampMult[resolvedType]) * taken.reductionMult.all * taken.reductionMult[resolvedType];
	}

	if (out) {
		out.preResistDamage = damage;
	}

	// Stage 4: Pre-resist flat reductions (Fizz passive, Amumu E passive; non-true only)
	if (taken) {
		for (const entry of taken.preResistFlatReduction.all) {
			damage -= Math.min(entry.amount, damage * entry.maxPercent);
		}
		for (const entry of taken.preResistFlatReduction[resolvedType]) {
			damage -= Math.min(entry.amount, damage * entry.maxPercent);
		}
	}

	// Stage 5: Resists & Plated Steelcaps (non-true only)
	const { percentArmorPen, lethality, percentMagicPen, flatMagicPen } = source.stats.value.total;
	if (resolvedType === VariableType.physical) {
		damage = modifyByResists(damage, lethality, percentArmorPen, target?.stats.value.total.armor);
	} else {
		damage = modifyByResists(damage, flatMagicPen, percentMagicPen, target?.stats.value.total.magicResist);
	}
	if (modifyMeta.source === 'basicAttack' && taken) {
		damage *= taken.basicAttackMult;
	}

	// Stage 6: Post-resist attack/crit/redirection reductions (non-true only)
	if (taken) {
		if (modifyMeta.source === 'basicAttack' && resolvedType === VariableType.physical) {
			for (const entry of taken.basicAttackPostResistFlatReduction) {
				damage -= Math.min(entry.amount, damage * entry.maxPercent);
			}
		}

		if (modifyMeta.isNativeCrit && taken.critDamageReduction) {
			damage *= 1 - taken.critDamageReduction;
		}

		damage *= taken.postMitigationMult;
	}

	return damage;
}

/** everything related to source damage output and incoming damage modifiers */
export function sourceDamageIOVars(self: DamageSource, target: DamageSource | undefined = self.calculationDamageTarget.value): IDamageIOVars {
	const rv: IDamageIOVars = {
		dealt: {
			additiveAmp: {
				all: 0,
				abilityAndPassive: 0,
				abilityOnHit: 0,
				dragon: 0,
				itemActive: 0,
			},
			physicalBasicAttackMult: 1,
			shadowflameCrit: false,
			shadowflameCritBonus: 0,
			reductionMult: 1,
			attackBonusTrueDamageRatio: 0,
		},
		taken: {
			attackerAdditiveAmp: 0,
			ampMult: {
				all: 1,
				magic: 1,
				physical: 1,
			},
			reductionMult: {
				all: 1,
				magic: 1,
				physical: 1,
			},
			preResistFlatReduction: {
				all: [],
				physical: [],
				magic: [],
			},
			basicAttackMult: 1,
			basicAttackPostResistFlatReduction: [],
			critDamageReduction: 0,
			postMitigationMult: 1,
			amumuCurseTrueDamageRatio: 0,
		},
		tracking: {},
	};

	for (const hook of self.damageIOVarsHooks.all.value) {
		hook(self, rv, target);
	}

	return rv;
}

export interface IBasicAttackVarsOptions {
	/** when `true`, externally granted on-hit effects (e.g. Lulu Pix, Ivern W) use the attacking ally's (`self`) damage multipliers and penetration instead of the effect caster's (`entry.source`), matching in-game killing-blow credit redirection. Defaults to `false` (caster-owned, matching all non-killing hits). */
	killingBlow?: boolean;
}

// item on hit
//   guinsoo
//   check tiamat items damage
// champions
//   sion passive, ashe passive, akshan passive, braum passive, graves passive, irelia passive, jinx Q, locke passive, orianna passive, rell passive, tahm kench passive, volibear passive, ekko W, elise passive
//   jhin passive
//   kayn passive assassin at the start of combat
/** everything needed for basic attacks results section */
export function sourceDamageBasicAttackVars(self: DamageSource, options?: IBasicAttackVarsOptions): IBasicAttackVars {
	const target = self.calculationDamageTarget.value;
	const { total: totalStats } = self.stats.value;

	const attack: Pick<IBasicAttackVars['raw'], 'physical' | 'magic' | 'true'> = {
		physical: totalStats.attackDamage,
		magic: 0,
		true: 0,
	};
	const onHitEntries: IBasicAttackOnHitEntry[] = [];
	const hookVars: Parameters<IBasicAttackVarsHook>[1] = { attack, onHit: onHitEntries, critBonusTrueDamage: [] };

	for (const hook of self.basicAttackHooks.all.value) {
		hook(self, hookVars, target);
	}

	const attackHits = hookVars.attacks?.length ? hookVars.attacks : [hookVars.attack];
	const hitCount = attackHits.length;

	let rawAttackPhysical = 0;
	let rawAttackMagic = 0;
	let rawAttackTrue = 0;
	for (const hit of attackHits) {
		rawAttackPhysical += hit.physical;
		rawAttackMagic += hit.magic;
		rawAttackTrue += hit.true;
	}
	rawAttackPhysical /= hitCount;
	rawAttackMagic /= hitCount;
	rawAttackTrue /= hitCount;

	const raw: IBasicAttackVars['raw'] = {
		physical: rawAttackPhysical,
		magic: rawAttackMagic,
		true: rawAttackTrue,
		total: 0,
		dps: 0,
	};

	const amumuCurseRatio = target?.damageIOVars.value.taken.amumuCurseTrueDamageRatio ?? 0;
	let selfOnHitPreResistMagic = 0;
	let externalAmumuCurseTrueDamage = 0;
	const normalForcedMult = hookVars.normalForcedCritMultiplier;
	let boltOnHitTotal = 0;
	let boltCritOnHitTotal = 0;
	let boltSelfOnHitPreResistMagic = 0;
	let boltExternalAmumuCurseTrueDamage = 0;
	let periodicRawPerAttack = 0;
	let periodicOnHitPerAttack = 0;
	let periodicNormalOnHitPerAttack = 0;
	let periodicCritOnHitPerAttack = 0;
	const normalOnHit = { physical: 0, magic: 0, true: 0 };
	const critOnHit = { physical: 0, magic: 0, true: 0 };
	const onHit: IBasicAttackVars['onHit'] = {
		physical: 0,
		magic: 0,
		true: 0,
		total: 0,
		dps: 0,
		boltTotal: 0,
		boltCritTotal: 0,
		periodicTotal: 0,
	};

	for (const entry of onHitEntries) {
		const everyN = entry.everyNAttacks;
		const modifyMeta: IVariableModifyMeta = { source: 'onHit', ...entry.modifyMeta };
		const entrySource = options?.killingBlow ? self : (entry.source ?? self);
		let entryDamage: number;
		if (entry.type === VariableType.magic) {
			const entryOut: { preResistDamage?: number } = {};
			entryDamage = calculateModifiedDamage(entry.value, VariableType.magic, entrySource, target, modifyMeta, { out: entryOut });
			if (!(everyN && everyN > 1)) {
				const preResist = entryOut.preResistDamage ?? 0;
				if (entrySource === self) {
					selfOnHitPreResistMagic += preResist;
					if (!entry.primaryTargetOnly) {
						boltSelfOnHitPreResistMagic += preResist;
					}
				} else if (amumuCurseRatio > 0 && preResist > 0) {
					const externalCurse = calculateModifiedDamage(preResist * amumuCurseRatio, VariableType.true, entrySource, target, { source: 'onHit' }, { skipTargetAmps: true });
					externalAmumuCurseTrueDamage += externalCurse;
					if (!entry.primaryTargetOnly) {
						boltExternalAmumuCurseTrueDamage += externalCurse;
					}
				}
			}
		} else {
			entryDamage = calculateModifiedDamage(entry.value, entry.type, entrySource, target, modifyMeta);
		}
		const critEntryDamage = entry.affectedByCritDamageReduction ? calculateModifiedDamage(entry.value, entry.type, entrySource, target, { ...modifyMeta, isNativeCrit: true }) : entryDamage;
		const normalEntryDamage = normalForcedMult !== undefined ? critEntryDamage : entryDamage;
		if (everyN && everyN > 1) {
			periodicRawPerAttack += entry.value / everyN;
			periodicOnHitPerAttack += entryDamage / everyN;
			periodicNormalOnHitPerAttack += normalEntryDamage / everyN;
			periodicCritOnHitPerAttack += critEntryDamage / everyN;
		} else {
			raw[entry.type] += entry.value;
			onHit[entry.type] += entryDamage;
			normalOnHit[entry.type] += normalEntryDamage;
			critOnHit[entry.type] += critEntryDamage;
			if (!entry.primaryTargetOnly) {
				boltOnHitTotal += entryDamage;
				boltCritOnHitTotal += critEntryDamage;
			}
		}
	}

	const attackBonusTrueRatio = self.damageIOVars.value.dealt.attackBonusTrueDamageRatio;
	if (attackBonusTrueRatio > 0) {
		raw.true += rawAttackPhysical * attackBonusTrueRatio;
	}

	raw.total = raw.physical + raw.magic + raw.true;
	raw.dps = (raw.total + periodicRawPerAttack) * totalStats.attackSpeed;

	const normalModifyMeta: IVariableModifyMeta = normalForcedMult !== undefined ? { source: 'basicAttack', isNativeCrit: true } : { source: 'basicAttack' };
	const critModifyMeta: IVariableModifyMeta = { source: 'basicAttack', isNativeCrit: true };
	let attackNormalPhysical = 0;
	let attackCritPhysical = 0;
	let attackNormalMagic = 0;
	let attackCritMagic = 0;
	let attackTrue = 0;
	let attackNormalBonusTrue = 0;
	let attackCritBonusTrue = 0;
	let attackNormalPreResistMagic = 0;
	let attackCritPreResistMagic = 0;

	for (const hit of attackHits) {
		const hitNormalPhysicalOut: { stage2Damage?: number } = {};
		const hitCritPhysicalOut: { stage2Damage?: number } = {};
		const hitNormalMagicOut: { preResistDamage?: number } = {};
		const hitCritMagicOut: { preResistDamage?: number } = {};
		const normalPhysicalRaw = normalForcedMult !== undefined ? hit.physical * totalStats.critDamageMultiplier * normalForcedMult : hit.physical;
		const normalMagicRaw = normalForcedMult !== undefined ? hit.magic * totalStats.critDamageMultiplier * normalForcedMult : hit.magic;
		attackNormalPhysical += calculateModifiedDamage(normalPhysicalRaw, VariableType.physical, self, target, normalModifyMeta, { out: hitNormalPhysicalOut });
		attackCritPhysical += calculateModifiedDamage(hit.physical * totalStats.critDamageMultiplier, VariableType.physical, self, target, critModifyMeta, { out: hitCritPhysicalOut });
		attackNormalMagic += calculateModifiedDamage(normalMagicRaw, VariableType.magic, self, target, normalModifyMeta, { out: hitNormalMagicOut });
		attackCritMagic += calculateModifiedDamage(hit.magic * totalStats.critDamageMultiplier, VariableType.magic, self, target, critModifyMeta, { out: hitCritMagicOut });
		attackTrue += calculateModifiedDamage(hit.true, VariableType.true, self, target, { source: 'basicAttack' });
		if (attackBonusTrueRatio > 0) {
			attackNormalBonusTrue += (hitNormalPhysicalOut.stage2Damage ?? 0) * attackBonusTrueRatio;
			attackCritBonusTrue += (hitCritPhysicalOut.stage2Damage ?? 0) * attackBonusTrueRatio;
		}
		attackNormalPreResistMagic += hitNormalMagicOut.preResistDamage ?? 0;
		attackCritPreResistMagic += hitCritMagicOut.preResistDamage ?? 0;
	}

	attackNormalPhysical /= hitCount;
	attackCritPhysical /= hitCount;
	attackNormalMagic /= hitCount;
	attackCritMagic /= hitCount;
	attackTrue /= hitCount;
	attackNormalBonusTrue /= hitCount;
	attackCritBonusTrue /= hitCount;
	attackNormalPreResistMagic /= hitCount;
	attackCritPreResistMagic /= hitCount;

	let extraCritTrue = 0;
	for (const entry of hookVars.critBonusTrueDamage) {
		extraCritTrue += calculateModifiedDamage(entry.value, VariableType.true, self, target, { source: 'item', ...entry.modifyMeta });
	}

	/* should be turned into hooks like `basicAttackHooks.all.value.postResists` if more things need to be put in different spots of this function */
	const selfNormalPreResistMagic = attackNormalPreResistMagic + selfOnHitPreResistMagic;
	const selfCritPreResistMagic = attackCritPreResistMagic + selfOnHitPreResistMagic;
	const selfNormalAmumuCurse = amumuCurseRatio > 0 && selfNormalPreResistMagic > 0 ? calculateModifiedDamage(selfNormalPreResistMagic * amumuCurseRatio, VariableType.true, self, target, { source: 'onHit' }, { skipTargetAmps: true }) : 0;
	const selfCritAmumuCurse =
		attackCritPreResistMagic === attackNormalPreResistMagic
			? selfNormalAmumuCurse
			: amumuCurseRatio > 0 && selfCritPreResistMagic > 0
				? calculateModifiedDamage(selfCritPreResistMagic * amumuCurseRatio, VariableType.true, self, target, { source: 'onHit' }, { skipTargetAmps: true })
				: 0;
	const normalAmumuCurse = selfNormalAmumuCurse + externalAmumuCurseTrueDamage;
	const critAmumuCurse = selfCritAmumuCurse + externalAmumuCurseTrueDamage;
	const boltSelfAmumuCurseTrueDamage =
		boltSelfOnHitPreResistMagic === selfNormalPreResistMagic
			? selfNormalAmumuCurse
			: amumuCurseRatio > 0 && boltSelfOnHitPreResistMagic > 0
				? calculateModifiedDamage(boltSelfOnHitPreResistMagic * amumuCurseRatio, VariableType.true, self, target, { source: 'onHit' }, { skipTargetAmps: true })
				: 0;
	onHit.boltTotal = boltOnHitTotal + boltSelfAmumuCurseTrueDamage + boltExternalAmumuCurseTrueDamage;
	onHit.boltCritTotal = boltCritOnHitTotal + boltSelfAmumuCurseTrueDamage + boltExternalAmumuCurseTrueDamage;

	const normal: IBasicAttackVars['normal'] = {
		physical: attackNormalPhysical + normalOnHit.physical,
		magic: attackNormalMagic + normalOnHit.magic,
		true: attackTrue + attackNormalBonusTrue + normalOnHit.true + normalAmumuCurse,
		total: 0,
		dps: 0,
	};

	const crit: IBasicAttackVars['crit'] = {
		physical: attackCritPhysical + critOnHit.physical,
		magic: attackCritMagic + critOnHit.magic,
		true: attackTrue + attackCritBonusTrue + extraCritTrue + critOnHit.true + critAmumuCurse,
		total: 0,
		dps: 0,
	};

	const average: IBasicAttackVars['average'] = {
		physical: normal.physical * (1 - totalStats.critChance) + crit.physical * totalStats.critChance,
		magic: normal.magic * (1 - totalStats.critChance) + crit.magic * totalStats.critChance,
		true: normal.true * (1 - totalStats.critChance) + crit.true * totalStats.critChance,
		total: 0,
		dps: 0,
	};

	const periodicAverageOnHitPerAttack = periodicNormalOnHitPerAttack * (1 - totalStats.critChance) + periodicCritOnHitPerAttack * totalStats.critChance;
	normal.total = normal.physical + normal.magic + normal.true;
	normal.dps = (normal.total + periodicNormalOnHitPerAttack) * totalStats.attackSpeed;
	crit.total = crit.physical + crit.magic + crit.true;
	crit.dps = (crit.total + periodicCritOnHitPerAttack) * totalStats.attackSpeed;
	average.total = average.physical + average.magic + average.true;
	average.dps = (average.total + periodicAverageOnHitPerAttack) * totalStats.attackSpeed;
	onHit.total = onHit.physical + onHit.magic + onHit.true;
	onHit.periodicTotal = periodicOnHitPerAttack;
	onHit.dps = (onHit.total + periodicOnHitPerAttack) * totalStats.attackSpeed;

	return { raw, normal, crit, average, onHit };
}

export const IMPLEMENTED_BASIC_ATTACK_THINGS: IGameAbilityId[] = [
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.witsEnd),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.nashorsTooth),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.muramana),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.botrk),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.krakenSlayer),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.terminus),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.ardentCenser),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.recurveBow),
	GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.fiendhunterBolts),
	GameAbilityId.build(AbilityType.champion, 'Ivern', 'w', 0),
	GameAbilityId.build(AbilityType.champion, 'Lulu', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Amumu', 'e', 0),
	GameAbilityId.build(AbilityType.champion, 'Corki', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Fizz', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Kassadin', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Senna', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Warwick', 'passive', 0),
	GameAbilityId.build(AbilityType.champion, 'Yone', 'passive', 0),
];
