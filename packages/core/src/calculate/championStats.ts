import type { TMiscData } from '@lolcalc/data';
import { CONSTS, MISC } from '@lolcalc/data';
import { ADAPTIVE_FORCE_AD_BIAS_CHAMPIONS_SET, ITEM_TO_CHAMPION_STATS, MULTIPLICATIVE_CHAMPION_STATS, MULTIPLICATIVE_CHAMPION_STATS_SET } from '@lolcalc/data/meta.ts';
import type { IChampionId, IItem, IItemStat } from '@lolcalc/data/types';
import type { IAdaptiveForceStatRv, IChampionStatName, IChampionStats, IStatsCalculationDebuffs, IStatsCalculationEffectVars, IStatsCalculationMiscDebug, IStatsCalculationResult, IStatsCalculationVariables } from '@lolcalc/shared';
import type { DamageSource } from '../DamageSource';
import { calculateMSCapPenalty, combineCompounding, cooldownReductionPercentageFromHaste } from './util.ts';

/** used for returning by `getAdaptiveForceStat` to avoid new object creation */
const ADAPTIVE_FORCE_AD_RV: IAdaptiveForceStatRv = ['attackDamage', 0, 0.6];
/** used for returning by `getAdaptiveForceStat` to avoid new object creation */
const ADAPTIVE_FORCE_AP_RV: IAdaptiveForceStatRv = ['abilityPower', 1, 1];

export function calculateChampionStats(source: DamageSource): IStatsCalculationResult {
	const level = source.level.value;
	const champion = source.champion.value;
	const items = source.items.value;
	const hooks = source.calculateStatsHooks.all.value;
	const hasMana = source.hasMana.value;
	const masterworkItemSlotIndex = source.computed.masterworkItemSlotIndex.value;

	const initialStats: IChampionStats = {
		hp: champion?.stats.hp ?? 0,
		hpRegen: champion?.stats.hpregen ?? 0,
		mana: champion?.stats.mp ?? 0,
		manaRegen: champion?.stats.mpregen ?? 0,
		healShieldPower: 0,
		lethality: 0,
		percentArmorPen: 0,
		flatMagicPen: 0,
		percentMagicPen: 0,
		lifeSteal: 0,
		omnivamp: 0,
		attackRange: champion?.stats.attackrange ?? 0,
		tenacity: 0,
		attackDamage: champion?.stats.attackdamage ?? 0,
		abilityPower: 0,
		armor: champion?.stats.armor ?? 0,
		magicResist: champion?.stats.spellblock ?? 0,
		attackSpeed: champion?.stats.attackspeed ?? 0,
		attackSpeedRatio: champion?.stats.attackspeedratio ?? 0,
		bonusAttackSpeedPercent: 0,
		abilityHaste: 0,
		critChance: champion?.stats.crit ?? 0,
		critDamageMultiplier: CONSTS.defaultCritDamageMult,
		moveSpeed: champion?.stats.movespeed ?? 0,
		slowResist: 0,
		summonerHaste: 0,
		ultimateHaste: 0,
		basicHaste: 0,
		immobilizingHaste: 0,
	};

	const calculatedVariables: IStatsCalculationVariables = {
		apMultipliersBase: 0,
		postItemTotalApMultipliersBase: 0,
		totalAdaptiveForce: 0,
		baseItemManaRegenPercent: 0,
		totalItemApMultipliers: 1,
		totalBonusPercentMoveSpeed: 0,
		totalMultiplicativeMoveSpeed: 0,
		movespeedSoftCapPenalty: 0,
		preCrippleBonusAS: 0,
		attackSpeedCap: CONSTS.baseAttackSpeedCap,
		midQuestMultiplier: source.roleQuest.value === 'mid' ? (MISC as TMiscData).roleQuests.mid.dataValues.BonusADAP : 0,
		bloodmailRetributionExcludedAd: 0,
		healShieldMults: {
			self: { heal: 1, shield: 1 },
			outgoing: { heal: 0, shield: 0 },
			incoming: { heal: 0, shield: 0 },
			incomingAdditive: { heal: 0, shield: 0 },
			selfOnlyHealAdditive: 0,
		},
		hpRegenMult: 0,
		lifeStealOmnivampMult: 0,
		tenacityBucketB: 1,
		additionalAdaptiveForceCheckAd: 0,
		additionalAdaptiveForceCheckAp: 0,
		critMultiplierMod: 1,
		totalAttackSpeedMult: 0,
		ignoredMountainArmor: 0,
		ignoredMountainMR: 0,
	};
	const debuffs: IStatsCalculationDebuffs = {
		grievousWounds: 0,
		totalGrievousedRegen: 0,
		cripple: 1,
		totalCrippledAttackSpeed: 0,
		percentageMSSlow: [],
		flatMSSlow: [],
		appliedSlow: 0,
		appliedFlatSlow: 0,
		percentageArmorShred: 1,
		flatArmorShred: 0,
		shreddedArmor: 0,
		percentageMRShred: 1,
		flatMRShred: 0,
		shreddedMR: 0,
	};
	const effectVars: IStatsCalculationEffectVars = {};
	const miscDebug: IStatsCalculationMiscDebug = {
		totalAdditiveCripple: 0,
		totalAdditiveArmorShred: 0,
		totalAdditiveMRShred: 0,
	};

	const baseStats: IChampionStats = { ...initialStats };
	const bonusStats = createZeroStats();
	const championPassiveStats: Partial<IChampionStats> = {};
	const effectStats = createZeroStats();

	const levelStats: Partial<IChampionStats> = {
		hp: champion?.stats.hpperlevel ?? 0,
		hpRegen: champion?.stats.hpregenperlevel ?? 0,
		mana: champion?.stats.mpperlevel ?? 0,
		manaRegen: champion?.stats.mpregenperlevel ?? 0,
		attackDamage: champion?.stats.attackdamageperlevel ?? 0,
		armor: champion?.stats.armorperlevel ?? 0,
		magicResist: champion?.stats.spellblockperlevel ?? 0,
		attackSpeed: (champion?.stats.attackspeedperlevel ?? 0) * 0.01 * initialStats.attackSpeedRatio,
		bonusAttackSpeedPercent: (champion?.stats.attackspeedperlevel ?? 0) / 100 + baseStats.bonusAttackSpeedPercent,
		critChance: champion?.stats.critperlevel ?? 0,
	};

	if (hooks.postInit) {
		for (const hook of hooks.postInit) {
			hook(source, { baseStats, levelStats, bonusStats, effectStats, championPassiveStats }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}

	const isRanged: IStatsCalculationResult['isRanged'] = champion && (baseStats.attackRange ?? 0) + (championPassiveStats.attackRange ?? 0) > 325;

	const levelScale = (level - 1) * CONSTS.statGfm(level);
	const baseOnLevelStats: IChampionStats = { ...baseStats };
	for (const stat in levelStats) {
		const statName = stat as IChampionStatName;
		const value = levelStats[statName]! * levelScale;
		levelStats[statName] = value;
		baseOnLevelStats[statName] += value || 0;
	}

	const dragonStats: IStatsCalculationResult['dragon'] = {
		tenacity: 1,
		slowResist: 1,
	};
	const dragonStatMultipliers: IStatsCalculationResult['dragonStatMultipliers'] = {
		abilityPower: 0,
		attackDamage: 0,
		armor: 0,
		magicResist: 0,
	};

	const itemStatIncreases: IStatsCalculationResult['itemStatIncreases'] = {};
	const itemBaseStats = createMultiplicativeOneStats();

	for (let i = 0; i < items.length; i++) {
		const item = items[i];
		if (!item) {
			continue;
		}
		const isMasterwork = masterworkItemSlotIndex === i && item.epicness === 5;
		accumulateItemBaseStats(item, itemBaseStats, itemStatIncreases, isMasterwork);

		if (item.stats.PercentBaseHPRegenMod) {
			itemBaseStats.hpRegen += baseOnLevelStats.hpRegen * item.stats.PercentBaseHPRegenMod;
		}
		if (item.stats.PercentBaseMPRegenMod) {
			itemBaseStats.manaRegen += baseOnLevelStats.manaRegen * item.stats.PercentBaseMPRegenMod;
			calculatedVariables.baseItemManaRegenPercent += item.stats.PercentBaseMPRegenMod;
		}
		if (item.stats.PercentMovementSpeedMod) {
			calculatedVariables.totalBonusPercentMoveSpeed += item.stats.PercentMovementSpeedMod;
		}
	}
	itemBaseStats.attackSpeed = itemBaseStats.bonusAttackSpeedPercent * baseStats.attackSpeedRatio;
	for (const stat of MULTIPLICATIVE_CHAMPION_STATS) {
		itemBaseStats[stat] = 1 - itemBaseStats[stat];
	}

	const itemPassivesStats = createMultiplicativeOneStats();

	if (!hasMana) {
		itemBaseStats.mana = 0;
	}

	if (hooks.preItemTotal) {
		for (const hook of hooks.preItemTotal) {
			hook(
				source,
				{
					isRanged,
					itemBaseStats,
					itemPassivesStats,
					baseStats,
					baseOnLevelStats,
					itemStatIncreases,
					effectStats,
					dragonStatMultipliers,
					dragonStats,
					championPassiveStats,
				},
				{ calculatedVariables, debuffs, effectVars, miscDebug },
			);
		}
	}
	itemPassivesStats.attackSpeed = itemPassivesStats.bonusAttackSpeedPercent * baseStats.attackSpeedRatio;
	for (const stat of MULTIPLICATIVE_CHAMPION_STATS) {
		itemPassivesStats[stat] = 1 - itemPassivesStats[stat];
	}

	/* non multiplier dragon stacks are done preItemTotal so adjust those stats here */
	dragonStats.attackSpeed = (dragonStats.bonusAttackSpeedPercent ?? 0) * baseStats.attackSpeedRatio;
	dragonStats.tenacity = 1 - dragonStats.tenacity;
	dragonStats.slowResist = 1 - dragonStats.slowResist;

	const itemTotalStats = addStats(itemBaseStats, itemPassivesStats);
	for (const stat of MULTIPLICATIVE_CHAMPION_STATS) {
		itemTotalStats[stat] = 1 - (1 - itemBaseStats[stat]) * (1 - itemPassivesStats[stat]);
	}
	calculatedVariables.apMultipliersBase += itemTotalStats.abilityPower;

	if (!hasMana) {
		itemTotalStats.mana = 0;
	}

	const totalMultipliersStats = createZeroStats();

	if (hooks.postItemTotal) {
		for (const hook of hooks.postItemTotal) {
			hook(source, { itemPassivesStats, itemTotalStats, championPassiveStats, totalMultipliersStats }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}
	calculatedVariables.postItemTotalApMultipliersBase = calculatedVariables.apMultipliersBase;

	const adaptiveForceMeta = getAdaptiveForceStat(champion?.id, itemTotalStats.attackDamage + calculatedVariables.additionalAdaptiveForceCheckAd, itemTotalStats.abilityPower + calculatedVariables.additionalAdaptiveForceCheckAp);

	const runeShardStats: IStatsCalculationResult['runeShards'] = {
		tenacity: 1,
		slowResist: 1,
	};
	if (hooks.onRuneShards) {
		for (const hook of hooks.onRuneShards) {
			hook(source, { isRanged, runeShardStats, baseStats, adaptiveForceMeta }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}
	runeShardStats.tenacity = 1 - runeShardStats.tenacity;
	runeShardStats.slowResist = 1 - runeShardStats.slowResist;
	calculatedVariables.apMultipliersBase += runeShardStats.abilityPower ?? 0;

	if (hooks.onChampionPassive) {
		for (const hook of hooks.onChampionPassive) {
			hook(source, { isRanged, championPassiveStats, baseStats }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}
	championPassiveStats.attackSpeed = (championPassiveStats.bonusAttackSpeedPercent ?? 0) * baseOnLevelStats.attackSpeedRatio;

	if (hooks.preBonus) {
		for (const hook of hooks.preBonus) {
			hook(
				source,
				{
					isRanged,
					runeShardStats,
					itemBaseStats,
					itemPassivesStats,
					itemTotalStats,
					baseOnLevelStats,
					bonusStats,
					championPassiveStats,
				},
				{ calculatedVariables, debuffs, effectVars, miscDebug },
			);
		}
	}

	effectStats.attackSpeed += effectStats.bonusAttackSpeedPercent * baseOnLevelStats.attackSpeedRatio;
	mergeBonusStats(bonusStats, runeShardStats, dragonStats, itemTotalStats, championPassiveStats, effectStats);

	calculatedVariables.tenacityBucketB = 1 - calculatedVariables.tenacityBucketB;
	bonusStats.tenacity += calculatedVariables.tenacityBucketB;

	const totalPreMultipliersStats = addStats(bonusStats, baseOnLevelStats);

	/* attack speed from level counts towards bonus, add after totalPreMultipliersStats to avoid double counting */
	bonusStats.bonusAttackSpeedPercent += baseOnLevelStats.bonusAttackSpeedPercent;
	/* maybe should not be done like that but that's what it is at this point */
	totalPreMultipliersStats.tenacity = bonusStats.tenacity;
	totalPreMultipliersStats.slowResist = bonusStats.slowResist;

	if (hooks.postBonus) {
		for (const hook of hooks.postBonus) {
			hook(source, { bonusStats, championPassiveStats, totalPreMultipliersStats, baseOnLevelStats }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}

	{
		/* ms calc */
		debuffs.appliedSlow = debuffs.percentageMSSlow.length ? Math.min(1, Math.max(0, ...debuffs.percentageMSSlow) * Math.max(0, 1 - totalPreMultipliersStats.slowResist)) : 0;
		let appliedFlatSlow = 0;
		for (let i = 0; i < debuffs.flatMSSlow.length; i++) {
			appliedFlatSlow += debuffs.flatMSSlow[i]!;
		}
		debuffs.appliedFlatSlow = appliedFlatSlow;

		const percentMSMultiplier = calculatedVariables.totalBonusPercentMoveSpeed;
		const multiplicativeMSMultiplier = calculatedVariables.totalMultiplicativeMoveSpeed;
		const cassioPMult = calculatedVariables.cassiopeiaPassiveMSMultiplier ?? 0;

		const bonusFlatMS = totalPreMultipliersStats.moveSpeed - baseStats.moveSpeed;

		const effectiveFlatMS = (bonusFlatMS - debuffs.appliedFlatSlow) * (1 + cassioPMult);
		const effectivePercentMS = percentMSMultiplier * (1 + cassioPMult);

		const baseRawMS = (baseStats.moveSpeed + effectiveFlatMS) * (1 + effectivePercentMS);

		const multFactor =
			1 +
			combineCompounding(
				multiplicativeMSMultiplier,
				/* something mathy going on to do with rational curves */
				cassioPMult * multiplicativeMSMultiplier * (1 + multiplicativeMSMultiplier / (CONSTS.moveSpeed.multFactorDenominator - multiplicativeMSMultiplier)),
			);

		const rawTotalMS = baseRawMS > 0 ? baseRawMS * multFactor * (1 - debuffs.appliedSlow) : baseRawMS;

		const penalty = calculateMSCapPenalty(rawTotalMS, initialStats.moveSpeed >= CONSTS.moveSpeed.firstBottomSoftCapThreshold || debuffs.appliedSlow !== 0 || debuffs.appliedFlatSlow !== 0);
		calculatedVariables.movespeedSoftCapPenalty = penalty;

		totalPreMultipliersStats.moveSpeed = rawTotalMS - penalty;
		bonusStats.moveSpeed = Math.max(0, rawTotalMS - baseStats.moveSpeed - penalty);
	}

	{
		/* attack speed cripple */
		debuffs.cripple = 1 - debuffs.cripple;
		debuffs.totalCrippledAttackSpeed = totalPreMultipliersStats.attackSpeed * debuffs.cripple;
		calculatedVariables.preCrippleBonusAS = bonusStats.attackSpeed;
		totalPreMultipliersStats.attackSpeed -= debuffs.totalCrippledAttackSpeed;
		bonusStats.attackSpeed = Math.max(0, bonusStats.attackSpeed - debuffs.totalCrippledAttackSpeed);
	}

	if (hooks.onTotalPreMultipliers) {
		for (const hook of hooks.onTotalPreMultipliers) {
			hook(
				source,
				{
					isRanged,
					totalPreMultipliersStats,
					totalMultipliersStats,
					bonusStats,
					effectStats,
					itemPassivesStats,
					itemTotalStats,
					championPassiveStats,
					runeShardStats,
					baseStats,
					baseOnLevelStats,
					adaptiveForceMeta,
				},
				{ calculatedVariables, debuffs, effectVars, miscDebug },
			);
		}
	}

	totalMultipliersStats.attackSpeed = totalPreMultipliersStats.attackSpeed * calculatedVariables.totalAttackSpeedMult;
	bonusStats.bonusAttackSpeedPercent *= 1 + calculatedVariables.totalAttackSpeedMult;
	debuffs.totalCrippledAttackSpeed *= 1 + calculatedVariables.totalAttackSpeedMult;

	dragonStats.abilityPower = calculatedVariables.apMultipliersBase * dragonStatMultipliers.abilityPower;
	totalMultipliersStats.abilityPower += dragonStats.abilityPower;
	dragonStats.armor = (totalPreMultipliersStats.armor + totalMultipliersStats.armor - calculatedVariables.ignoredMountainArmor) * dragonStatMultipliers.armor;
	totalMultipliersStats.armor += dragonStats.armor;
	dragonStats.magicResist = (totalPreMultipliersStats.magicResist + totalMultipliersStats.magicResist - calculatedVariables.ignoredMountainMR) * dragonStatMultipliers.magicResist;
	totalMultipliersStats.magicResist += dragonStats.magicResist;

	addStatsInPlace(bonusStats, totalMultipliersStats);

	calculatedVariables.midQuestAp = calculatedVariables.apMultipliersBase * calculatedVariables.midQuestMultiplier;
	totalMultipliersStats.abilityPower += calculatedVariables.midQuestAp;
	bonusStats.abilityPower += calculatedVariables.midQuestAp;

	dragonStats.attackDamage = baseOnLevelStats.attackDamage * dragonStatMultipliers.attackDamage + bonusStats.attackDamage * dragonStatMultipliers.attackDamage;
	calculatedVariables.midQuestAd = bonusStats.attackDamage * (1 + dragonStatMultipliers.attackDamage) * calculatedVariables.midQuestMultiplier;

	const adMultipliersBonus = dragonStats.attackDamage + calculatedVariables.midQuestAd;
	bonusStats.attackDamage += adMultipliersBonus;
	totalMultipliersStats.attackDamage += adMultipliersBonus;

	const totalStats = addStats(totalPreMultipliersStats, totalMultipliersStats);

	if (hooks.preShred) {
		for (const hook of hooks.preShred) {
			hook(
				source,
				{
					totalStats,
					dragonStatMultipliers,
					totalMultipliersStats,
					bonusStats,
					itemPassivesStats,
					itemTotalStats,
					dragonStats,
					baseOnLevelStats,
					championPassiveStats,
					totalPreMultipliersStats,
				},
				{ calculatedVariables, debuffs, effectVars, miscDebug },
			);
		}
	}

	{
		/* shred calc */
		debuffs.percentageArmorShred = 1 - debuffs.percentageArmorShred;
		const totalMultipliersArmorShred = Math.max(0, totalStats.armor - debuffs.flatArmorShred) * debuffs.percentageArmorShred;
		debuffs.shreddedArmor = totalMultipliersArmorShred;
		totalStats.armor = totalStats.armor - totalMultipliersArmorShred;
		bonusStats.armor = Math.max(0, bonusStats.armor * (1 - debuffs.percentageArmorShred));

		debuffs.percentageMRShred = 1 - debuffs.percentageMRShred;
		const totalMultipliersMRShred = Math.max(0, totalStats.magicResist - debuffs.flatMRShred) * debuffs.percentageMRShred;
		debuffs.shreddedMR = totalMultipliersMRShred;
		totalStats.magicResist = totalStats.magicResist - totalMultipliersMRShred - debuffs.flatMRShred;
		bonusStats.magicResist = Math.max(0, (bonusStats.magicResist - debuffs.flatMRShred) * (1 - debuffs.percentageMRShred));
	}

	if (hooks.postTotal) {
		for (const hook of hooks.postTotal) {
			hook(
				source,
				{
					adaptiveForceMeta,
					isRanged,
					totalStats,
					dragonStatMultipliers,
					totalMultipliersStats,
					bonusStats,
					effectStats,
					itemPassivesStats,
					itemTotalStats,
					dragonStats,
					runeShardStats,
					baseOnLevelStats,
					championPassiveStats,
					totalPreMultipliersStats,
				},
				{ calculatedVariables, debuffs, effectVars, miscDebug },
			);
		}
	}

	totalStats.attackSpeed = Math.min(totalStats.attackSpeed, calculatedVariables.attackSpeedCap);
	totalStats.tenacity = Math.min(1, totalStats.tenacity);
	totalStats.critChance = Math.min(1, totalStats.critChance);
	if (calculatedVariables.bonusCritMultiplierMod !== undefined) {
		totalStats.critDamageMultiplier = baseOnLevelStats.critDamageMultiplier * calculatedVariables.critMultiplierMod + (totalStats.critDamageMultiplier - baseOnLevelStats.critDamageMultiplier) * calculatedVariables.bonusCritMultiplierMod;
	} else {
		totalStats.critDamageMultiplier *= calculatedVariables.critMultiplierMod;
	}

	{
		/* stat related heal multipliers */
		const { healShieldMults } = calculatedVariables;
		const incomingHealBonus = combineCompounding(healShieldMults.incoming.heal, healShieldMults.incomingAdditive.heal);
		const incomingShieldBonus = combineCompounding(healShieldMults.incoming.shield, healShieldMults.incomingAdditive.shield);
		const selfIncomingHealBonus = combineCompounding(healShieldMults.incoming.heal, healShieldMults.incomingAdditive.heal + healShieldMults.selfOnlyHealAdditive);

		healShieldMults.outgoing.heal = 1 + healShieldMults.outgoing.heal;
		healShieldMults.outgoing.shield = 1 + healShieldMults.outgoing.shield;
		healShieldMults.incoming.heal = 1 + incomingHealBonus;
		healShieldMults.incoming.shield = 1 + incomingShieldBonus;
		healShieldMults.self.heal = healShieldMults.outgoing.heal * (1 + selfIncomingHealBonus);
		healShieldMults.self.shield = healShieldMults.outgoing.shield * healShieldMults.incoming.shield;
		const hpRegenMultValue = totalStats.hpRegen * calculatedVariables.hpRegenMult;
		debuffs.totalGrievousedRegen = totalStats.hpRegen * debuffs.grievousWounds;
		bonusStats.hpRegen = Math.max(0, bonusStats.hpRegen - debuffs.totalGrievousedRegen);
		totalStats.hpRegen = Math.max(0, totalStats.hpRegen - debuffs.totalGrievousedRegen);
		totalMultipliersStats.hpRegen += hpRegenMultValue;
		bonusStats.hpRegen += hpRegenMultValue;
		totalStats.hpRegen += hpRegenMultValue;

		const lifeStealMultValue = totalStats.lifeSteal * calculatedVariables.lifeStealOmnivampMult;
		totalMultipliersStats.lifeSteal += lifeStealMultValue;
		bonusStats.lifeSteal += lifeStealMultValue;
		totalStats.lifeSteal += lifeStealMultValue;

		const omnivampMultValue = totalStats.omnivamp * calculatedVariables.lifeStealOmnivampMult;
		totalMultipliersStats.omnivamp += omnivampMultValue;
		bonusStats.omnivamp += omnivampMultValue;
		totalStats.omnivamp += omnivampMultValue;
	}

	if (hooks.postHealMults) {
		for (const hook of hooks.postHealMults) {
			hook(source, { totalStats, baseOnLevelStats, totalMultipliersStats, bonusStats }, { calculatedVariables, debuffs, effectVars, miscDebug });
		}
	}

	return {
		meta: {
			adaptiveDamageType: adaptiveForceMeta[1] ? 'magic' : 'physical',
			adaptiveForceStat: adaptiveForceMeta[0],
			adaptiveForceStatVariable: adaptiveForceMeta[1],
		},
		isRanged,
		cdr: 1 - cooldownReductionPercentageFromHaste(totalStats.abilityHaste) / 100,
		debuffs,
		effectVars,
		initial: initialStats,
		base: baseStats,
		level: levelStats,
		baseOnLevel: baseOnLevelStats,
		runeShards: runeShardStats,
		dragonStatMultipliers,
		itemBase: itemBaseStats,
		itemPassive: itemPassivesStats,
		itemTotal: itemTotalStats,
		itemStatIncreases,
		championPassive: championPassiveStats,
		effect: effectStats,
		totalPreMultipliers: totalPreMultipliersStats,
		dragon: dragonStats,
		totalMultipliers: totalMultipliersStats,
		bonus: bonusStats,
		total: totalStats,
		variables: calculatedVariables,
		miscDebug,
	};
}

function createZeroStats(): IChampionStats {
	return {
		hp: 0,
		hpRegen: 0,
		mana: 0,
		manaRegen: 0,
		healShieldPower: 0,
		lethality: 0,
		percentArmorPen: 0,
		flatMagicPen: 0,
		percentMagicPen: 0,
		lifeSteal: 0,
		omnivamp: 0,
		attackRange: 0,
		tenacity: 0,
		attackDamage: 0,
		abilityPower: 0,
		armor: 0,
		magicResist: 0,
		attackSpeed: 0,
		attackSpeedRatio: 0,
		bonusAttackSpeedPercent: 0,
		abilityHaste: 0,
		critChance: 0,
		critDamageMultiplier: 0,
		moveSpeed: 0,
		slowResist: 0,
		summonerHaste: 0,
		ultimateHaste: 0,
		basicHaste: 0,
		immobilizingHaste: 0,
	};
}

/** same as create 0 but multiplicative stats are assigned value `1` */
function createMultiplicativeOneStats(): IChampionStats {
	return {
		hp: 0,
		hpRegen: 0,
		mana: 0,
		manaRegen: 0,
		healShieldPower: 0,
		lethality: 0,
		percentArmorPen: 1,
		flatMagicPen: 0,
		percentMagicPen: 1,
		lifeSteal: 0,
		omnivamp: 0,
		attackRange: 0,
		tenacity: 1,
		attackDamage: 0,
		abilityPower: 0,
		armor: 0,
		magicResist: 0,
		attackSpeed: 0,
		attackSpeedRatio: 0,
		bonusAttackSpeedPercent: 0,
		abilityHaste: 0,
		critChance: 0,
		critDamageMultiplier: 0,
		moveSpeed: 0,
		slowResist: 1,
		summonerHaste: 0,
		ultimateHaste: 0,
		basicHaste: 0,
		immobilizingHaste: 0,
	};
}

/** returns a new stats object with the stats being sums of the inputs. Unrolled (no loop over keys) on purpose for performance */
function addStats(a: IChampionStats, b: IChampionStats): IChampionStats {
	return {
		hp: a.hp + b.hp,
		hpRegen: a.hpRegen + b.hpRegen,
		mana: a.mana + b.mana,
		manaRegen: a.manaRegen + b.manaRegen,
		healShieldPower: a.healShieldPower + b.healShieldPower,
		lethality: a.lethality + b.lethality,
		percentArmorPen: a.percentArmorPen + b.percentArmorPen,
		flatMagicPen: a.flatMagicPen + b.flatMagicPen,
		percentMagicPen: a.percentMagicPen + b.percentMagicPen,
		lifeSteal: a.lifeSteal + b.lifeSteal,
		omnivamp: a.omnivamp + b.omnivamp,
		attackRange: a.attackRange + b.attackRange,
		tenacity: a.tenacity + b.tenacity,
		attackDamage: a.attackDamage + b.attackDamage,
		abilityPower: a.abilityPower + b.abilityPower,
		armor: a.armor + b.armor,
		magicResist: a.magicResist + b.magicResist,
		attackSpeed: a.attackSpeed + b.attackSpeed,
		attackSpeedRatio: a.attackSpeedRatio + b.attackSpeedRatio,
		bonusAttackSpeedPercent: a.bonusAttackSpeedPercent + b.bonusAttackSpeedPercent,
		abilityHaste: a.abilityHaste + b.abilityHaste,
		critChance: a.critChance + b.critChance,
		critDamageMultiplier: a.critDamageMultiplier + b.critDamageMultiplier,
		moveSpeed: a.moveSpeed + b.moveSpeed,
		slowResist: a.slowResist + b.slowResist,
		summonerHaste: a.summonerHaste + b.summonerHaste,
		ultimateHaste: a.ultimateHaste + b.ultimateHaste,
		basicHaste: a.basicHaste + b.basicHaste,
		immobilizingHaste: a.immobilizingHaste + b.immobilizingHaste,
	};
}

/** unrolled (no loop over keys) on purpose for performance */
function addStatsInPlace(target: IChampionStats, source: IChampionStats) {
	target.hp += source.hp;
	target.hpRegen += source.hpRegen;
	target.mana += source.mana;
	target.manaRegen += source.manaRegen;
	target.healShieldPower += source.healShieldPower;
	target.lethality += source.lethality;
	target.percentArmorPen += source.percentArmorPen;
	target.flatMagicPen += source.flatMagicPen;
	target.percentMagicPen += source.percentMagicPen;
	target.lifeSteal += source.lifeSteal;
	target.omnivamp += source.omnivamp;
	target.attackRange += source.attackRange;
	target.tenacity += source.tenacity;
	target.attackDamage += source.attackDamage;
	target.abilityPower += source.abilityPower;
	target.armor += source.armor;
	target.magicResist += source.magicResist;
	target.attackSpeed += source.attackSpeed;
	target.attackSpeedRatio += source.attackSpeedRatio;
	target.bonusAttackSpeedPercent += source.bonusAttackSpeedPercent;
	target.abilityHaste += source.abilityHaste;
	target.critChance += source.critChance;
	target.critDamageMultiplier += source.critDamageMultiplier;
	target.moveSpeed += source.moveSpeed;
	target.slowResist += source.slowResist;
	target.summonerHaste += source.summonerHaste;
	target.ultimateHaste += source.ultimateHaste;
	target.basicHaste += source.basicHaste;
	target.immobilizingHaste += source.immobilizingHaste;
}

/** sums all of the stats into `bonusStats`. Unrolled (no loop over keys) on purpose for performance */
function mergeBonusStats(
	bonusStats: IChampionStats,
	runeShardStats: IStatsCalculationResult['runeShards'],
	dragonStats: IStatsCalculationResult['dragon'],
	itemTotalStats: IChampionStats,
	championPassiveStats: Partial<IChampionStats>,
	effectStats: IChampionStats,
) {
	bonusStats.hp += (runeShardStats.hp ?? 0) + (dragonStats.hp ?? 0) + itemTotalStats.hp + (championPassiveStats.hp ?? 0) + effectStats.hp;
	bonusStats.hpRegen += (runeShardStats.hpRegen ?? 0) + (dragonStats.hpRegen ?? 0) + itemTotalStats.hpRegen + (championPassiveStats.hpRegen ?? 0) + effectStats.hpRegen;
	bonusStats.mana += (runeShardStats.mana ?? 0) + (dragonStats.mana ?? 0) + itemTotalStats.mana + (championPassiveStats.mana ?? 0) + effectStats.mana;
	bonusStats.manaRegen += (runeShardStats.manaRegen ?? 0) + (dragonStats.manaRegen ?? 0) + itemTotalStats.manaRegen + (championPassiveStats.manaRegen ?? 0) + effectStats.manaRegen;
	bonusStats.healShieldPower += (runeShardStats.healShieldPower ?? 0) + (dragonStats.healShieldPower ?? 0) + itemTotalStats.healShieldPower + (championPassiveStats.healShieldPower ?? 0) + effectStats.healShieldPower;
	bonusStats.lethality += (runeShardStats.lethality ?? 0) + (dragonStats.lethality ?? 0) + itemTotalStats.lethality + (championPassiveStats.lethality ?? 0) + effectStats.lethality;
	bonusStats.percentArmorPen =
		1 - (1 - bonusStats.percentArmorPen) * (1 - (runeShardStats.percentArmorPen ?? 0)) * (1 - (dragonStats.percentArmorPen ?? 0)) * (1 - itemTotalStats.percentArmorPen) * (1 - (championPassiveStats.percentArmorPen ?? 0));
	bonusStats.flatMagicPen += (runeShardStats.flatMagicPen ?? 0) + (dragonStats.flatMagicPen ?? 0) + itemTotalStats.flatMagicPen + (championPassiveStats.flatMagicPen ?? 0) + effectStats.flatMagicPen;
	bonusStats.percentMagicPen =
		1 - (1 - bonusStats.percentMagicPen) * (1 - (runeShardStats.percentMagicPen ?? 0)) * (1 - (dragonStats.percentMagicPen ?? 0)) * (1 - itemTotalStats.percentMagicPen) * (1 - (championPassiveStats.percentMagicPen ?? 0));
	bonusStats.lifeSteal += (runeShardStats.lifeSteal ?? 0) + (dragonStats.lifeSteal ?? 0) + itemTotalStats.lifeSteal + (championPassiveStats.lifeSteal ?? 0) + effectStats.lifeSteal;
	bonusStats.omnivamp += (runeShardStats.omnivamp ?? 0) + (dragonStats.omnivamp ?? 0) + itemTotalStats.omnivamp + (championPassiveStats.omnivamp ?? 0) + effectStats.omnivamp;
	bonusStats.attackRange += (runeShardStats.attackRange ?? 0) + (dragonStats.attackRange ?? 0) + itemTotalStats.attackRange + (championPassiveStats.attackRange ?? 0) + effectStats.attackRange;
	bonusStats.tenacity = 1 - (1 - bonusStats.tenacity) * (1 - (runeShardStats.tenacity ?? 0)) * (1 - (dragonStats.tenacity ?? 0)) * (1 - itemTotalStats.tenacity) * (1 - (championPassiveStats.tenacity ?? 0));
	bonusStats.attackDamage += (runeShardStats.attackDamage ?? 0) + (dragonStats.attackDamage ?? 0) + itemTotalStats.attackDamage + (championPassiveStats.attackDamage ?? 0) + effectStats.attackDamage;
	bonusStats.abilityPower += (runeShardStats.abilityPower ?? 0) + (dragonStats.abilityPower ?? 0) + itemTotalStats.abilityPower + (championPassiveStats.abilityPower ?? 0) + effectStats.abilityPower;
	bonusStats.armor += (runeShardStats.armor ?? 0) + (dragonStats.armor ?? 0) + itemTotalStats.armor + (championPassiveStats.armor ?? 0) + effectStats.armor;
	bonusStats.magicResist += (runeShardStats.magicResist ?? 0) + (dragonStats.magicResist ?? 0) + itemTotalStats.magicResist + (championPassiveStats.magicResist ?? 0) + effectStats.magicResist;
	bonusStats.attackSpeed += (runeShardStats.attackSpeed ?? 0) + (dragonStats.attackSpeed ?? 0) + itemTotalStats.attackSpeed + (championPassiveStats.attackSpeed ?? 0) + effectStats.attackSpeed;
	bonusStats.attackSpeedRatio += (runeShardStats.attackSpeedRatio ?? 0) + (dragonStats.attackSpeedRatio ?? 0) + itemTotalStats.attackSpeedRatio + (championPassiveStats.attackSpeedRatio ?? 0) + effectStats.attackSpeedRatio;
	bonusStats.bonusAttackSpeedPercent +=
		(runeShardStats.bonusAttackSpeedPercent ?? 0) + (dragonStats.bonusAttackSpeedPercent ?? 0) + itemTotalStats.bonusAttackSpeedPercent + (championPassiveStats.bonusAttackSpeedPercent ?? 0) + effectStats.bonusAttackSpeedPercent;
	bonusStats.abilityHaste += (runeShardStats.abilityHaste ?? 0) + (dragonStats.abilityHaste ?? 0) + itemTotalStats.abilityHaste + (championPassiveStats.abilityHaste ?? 0) + effectStats.abilityHaste;
	bonusStats.critChance += (runeShardStats.critChance ?? 0) + (dragonStats.critChance ?? 0) + itemTotalStats.critChance + (championPassiveStats.critChance ?? 0) + effectStats.critChance;
	bonusStats.critDamageMultiplier +=
		(runeShardStats.critDamageMultiplier ?? 0) + (dragonStats.critDamageMultiplier ?? 0) + itemTotalStats.critDamageMultiplier + (championPassiveStats.critDamageMultiplier ?? 0) + effectStats.critDamageMultiplier;
	bonusStats.moveSpeed += (runeShardStats.moveSpeed ?? 0) + (dragonStats.moveSpeed ?? 0) + itemTotalStats.moveSpeed + (championPassiveStats.moveSpeed ?? 0) + effectStats.moveSpeed;
	bonusStats.slowResist = 1 - (1 - bonusStats.slowResist) * (1 - (runeShardStats.slowResist ?? 0)) * (1 - (dragonStats.slowResist ?? 0)) * (1 - itemTotalStats.slowResist) * (1 - (championPassiveStats.slowResist ?? 0));
	bonusStats.summonerHaste += (runeShardStats.summonerHaste ?? 0) + (dragonStats.summonerHaste ?? 0) + itemTotalStats.summonerHaste + (championPassiveStats.summonerHaste ?? 0) + effectStats.summonerHaste;
	bonusStats.ultimateHaste += (runeShardStats.ultimateHaste ?? 0) + (dragonStats.ultimateHaste ?? 0) + itemTotalStats.ultimateHaste + (championPassiveStats.ultimateHaste ?? 0) + effectStats.ultimateHaste;
	bonusStats.basicHaste += (runeShardStats.basicHaste ?? 0) + (dragonStats.basicHaste ?? 0) + itemTotalStats.basicHaste + (championPassiveStats.basicHaste ?? 0) + effectStats.basicHaste;
	bonusStats.immobilizingHaste += (runeShardStats.immobilizingHaste ?? 0) + (dragonStats.immobilizingHaste ?? 0) + itemTotalStats.immobilizingHaste + (championPassiveStats.immobilizingHaste ?? 0) + effectStats.immobilizingHaste;
}

function accumulateItemBaseStats(item: IItem, itemBaseStats: IChampionStats, itemStatIncreases: IStatsCalculationResult['itemStatIncreases'], isMasterwork: boolean) {
	let statIncreases: Partial<Record<IItemStat, number>> | undefined;

	if (isMasterwork) {
		const upgradeableStats: IItemStat[] = [];
		let nonHPUpgradeableStats = 0;
		statIncreases = {};

		for (const stat in item.stats) {
			if (stat in CONSTS.ornnUpgradeableStatGoldValues || stat === 'FlatHPPoolMod') {
				upgradeableStats.push(stat as IItemStat);
				if (stat !== 'FlatHPPoolMod') {
					nonHPUpgradeableStats += 1;
				}
			}
		}

		if (upgradeableStats.length) {
			const goldPerStat = 1000 / upgradeableStats.length;
			for (const statName of upgradeableStats) {
				if (statName === 'FlatHPPoolMod') {
					const hpBonus = CONSTS.ornnHpBonuses[nonHPUpgradeableStats] ?? CONSTS.ornnHpBonuses.at(-1)!;
					statIncreases[statName] = (statIncreases[statName] ?? 0) + hpBonus;
				} else {
					const goldValuePerUnit = CONSTS.ornnUpgradeableStatGoldValues[statName]!;
					/* checked to be floored, bit weird but idk */
					const statBonus = Math.floor(goldPerStat / goldValuePerUnit);
					statIncreases[statName] = (statIncreases[statName] ?? 0) + statBonus;
				}
			}
		} else {
			statIncreases.FlatHPPoolMod = (statIncreases.FlatHPPoolMod ?? 0) + CONSTS.ornnHpBonuses[0]!;
		}

		const itemIncreases = (itemStatIncreases[item.id] ??= {});
		for (const stat in statIncreases) {
			const statKey = stat as IItemStat;
			itemIncreases[statKey] = (itemIncreases[statKey] ?? 0) + statIncreases[statKey]!;
		}
	}

	const stats = item.stats;
	for (const itemStatName in stats) {
		const statName = ITEM_TO_CHAMPION_STATS[itemStatName as keyof typeof ITEM_TO_CHAMPION_STATS];
		if (!statName) {
			continue;
		}
		let statValue = stats[itemStatName as IItemStat]!;
		if (statIncreases) {
			const increase = statIncreases[itemStatName as IItemStat];
			if (increase) {
				statValue += increase * (itemStatName === 'PercentAttackSpeedMod' ? 0.01 : 1);
			}
		}
		if (MULTIPLICATIVE_CHAMPION_STATS_SET.has(statName)) {
			itemBaseStats[statName] *= 1 - statValue;
		} else {
			/* hpRegen is stored in per second in item but per 5 seconds in champion/displayed */
			itemBaseStats[statName] += statValue * (statName === 'hpRegen' ? 5 : 1);
		}
	}

	if (item.dataValues?.SummonerHaste) {
		itemBaseStats.summonerHaste += item.dataValues.SummonerHaste;
	}
	if (item.dataValues?.UltimateHaste) {
		itemBaseStats.ultimateHaste += item.dataValues.UltimateHaste;
	}
}

export function isMasterworkSlot(self: DamageSource, itemIndex: number): boolean {
	const item = self.items.value[itemIndex];
	return self.computed.masterworkItemSlotIndex.value === itemIndex && (!item || item.epicness === 5);
}

function getAdaptiveForceStat(championId: string | undefined, attackDamage: number, abilityPower: number): IAdaptiveForceStatRv {
	return attackDamage > abilityPower ? ADAPTIVE_FORCE_AD_RV : attackDamage === abilityPower && championId !== undefined && ADAPTIVE_FORCE_AD_BIAS_CHAMPIONS_SET.has(championId as IChampionId) ? ADAPTIVE_FORCE_AD_RV : ADAPTIVE_FORCE_AP_RV;
}
