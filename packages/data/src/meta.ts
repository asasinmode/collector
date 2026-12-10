/* supposed to be stuff that requires TYPES based on the data but not the actual data */

import type { IChampionStatName } from '@lolcalc/shared';
import type { IChampionId, IItem, IItemStat } from './types';

export const SHAPESHIFTING_CHAMPION_IDS: IChampionId[] = ['Elise', 'Jayce', 'Nidalee', 'Gnar', 'RekSai', 'Sion'];
/** for champions that look like (data-wise) but aren't shapeshifters */
export const NOT_SHAPESHIFTING_CHAMPION_IDS: IChampionId[] = ['Hwei'];

export const ITEM_STAT_META: Record<
	IItemStat,
	{
		name: string;
		/** value by which the stat is sorted in the item hover tooltip */
		order: number;
		displayMultiplier?: number;
		isPercentage?: boolean;
	}
> = {
	FlatPhysicalDamageMod: { name: 'Attack damage', order: 95 },
	FlatMagicDamageMod: { name: 'Ability power', order: 90 },

	PercentAttackSpeedMod: { name: 'Attack speed', order: 80, isPercentage: true },

	FlatHPPoolMod: { name: 'Health', order: 75 },
	FlatMPPoolMod: { name: 'Mana', order: 70 },

	FlatArmorMod: { name: 'Armor', order: 65 },
	FlatSpellBlockMod: { name: 'Magic resist', order: 60 },

	PhysicalLethality: { name: 'Lethality', order: 59 },
	PercentArmorPenetrationMod: { name: 'Armor penetration', order: 56, isPercentage: true },
	FlatMagicPenetrationMod: { name: 'Magic penetration', order: 53 },
	PercentMagicPenetrationMod: { name: 'Magic penetration', order: 50, isPercentage: true },

	FlatCritChanceMod: { name: 'Critical strike chance', order: 45, isPercentage: true },
	FlatCritDamageMod: { name: 'Critical strike damage', order: 40, isPercentage: true },

	AbilityHasteMod: { name: 'Ability haste', order: 39 },
	FlatMovementSpeedMod: { name: 'Move speed', order: 36 },
	PercentMovementSpeedMod: { name: 'Move speed', order: 33, isPercentage: true },
	PercentTenacityMod: { name: 'Tenacity', order: 30, isPercentage: true },

	FlatHPRegenMod: { name: 'Health every 5 seconds', order: 28, displayMultiplier: 5 },
	PercentBaseHPRegenMod: { name: 'Base health regen', order: 24, isPercentage: true },
	PercentBaseMPRegenMod: { name: 'Base mana regen', order: 20, isPercentage: true },

	PercentHealingAmountMod: { name: 'Heal and shield power', order: 10, isPercentage: true },

	PercentLifeStealMod: { name: 'Life steal', order: 5, isPercentage: true },
	PercentOmnivampMod: { name: 'Omnivamp', order: 0, isPercentage: true },

	GP10: { name: 'Gold per 10 seconds', order: -1 },
};

export const ITEM_TO_CHAMPION_STATS: Record<Exclude<IItemStat, 'PercentBaseHPRegenMod' | 'PercentBaseMPRegenMod' | 'PercentMovementSpeedMod' | 'GP10'>, IChampionStatName> = {
	AbilityHasteMod: 'abilityHaste',
	FlatArmorMod: 'armor',
	FlatCritChanceMod: 'critChance',
	FlatHPPoolMod: 'hp',
	FlatHPRegenMod: 'hpRegen',
	FlatMPPoolMod: 'mana',
	FlatCritDamageMod: 'critDamageMultiplier',
	FlatMagicDamageMod: 'abilityPower',
	FlatMagicPenetrationMod: 'flatMagicPen',
	FlatMovementSpeedMod: 'moveSpeed',
	FlatPhysicalDamageMod: 'attackDamage',
	FlatSpellBlockMod: 'magicResist',
	PercentArmorPenetrationMod: 'percentArmorPen',
	PercentAttackSpeedMod: 'bonusAttackSpeedPercent',
	PercentHealingAmountMod: 'healShieldPower',
	PercentLifeStealMod: 'lifeSteal',
	PercentMagicPenetrationMod: 'percentMagicPen',
	PercentTenacityMod: 'tenacity',
	PhysicalLethality: 'lethality',
	PercentOmnivampMod: 'omnivamp',
};

export const MULTIPLICATIVE_CHAMPION_STATS: IChampionStatName[] = ['slowResist', 'tenacity', 'percentArmorPen', 'percentMagicPen'];
export const MULTIPLICATIVE_CHAMPION_STATS_SET = new Set<IChampionStatName>(MULTIPLICATIVE_CHAMPION_STATS);

export const ITEM_SHOP_STAT_FILTERS = {
	attackDamage: {
		name: 'Attack damage',
		filter: (item) => !!item.stats.FlatPhysicalDamageMod,
	},
	crit: {
		name: 'Critical strike',
		filter: (item) => !!item.stats.FlatCritChanceMod,
	},
	attackSpeed: {
		name: 'Attack speed',
		filter: (item) => !!item.stats.PercentAttackSpeedMod,
	},
	onHit: {
		name: 'On-hit effects',
		filter: (item) => !!item.isOnHit,
	},
	armorPen: {
		name: 'Armor penetration',
		filter: (item) => !!(item.stats.PhysicalLethality || item.stats.PercentArmorPenetrationMod),
	},
	abilityPower: {
		name: 'Ability power',
		filter: (item) => !!item.stats.FlatMagicDamageMod,
	},
	mana: {
		name: 'Mana & regeneration',
		filter: (item) => !!(item.stats.FlatMPPoolMod || item.stats.PercentBaseMPRegenMod),
	},
	magicPen: {
		name: 'Magic penetration',
		filter: (item) => !!(item.stats.FlatMagicPenetrationMod || item.stats.PercentMagicPenetrationMod),
	},
	health: {
		name: 'Health & regeneration',
		filter: (item) => !!(item.stats.FlatHPPoolMod || item.stats.FlatHPRegenMod || item.stats.PercentBaseHPRegenMod),
	},
	armor: {
		name: 'Armor',
		filter: (item) => !!item.stats.FlatArmorMod,
	},
	magicResist: {
		name: 'Magic resistance',
		filter: (item) => !!item.stats.FlatSpellBlockMod,
	},
	abilityHaste: {
		name: 'Ability haste',
		filter: (item) => !!item.stats.AbilityHasteMod,
	},
	movement: {
		name: 'Movement',
		filter: (item) => !!(item.stats.FlatMovementSpeedMod || item.stats.PercentMovementSpeedMod || item.searchString.includes('movement')),
	},
	vamp: {
		name: 'Life Steal & omnivamp',
		filter: (item) => !!(item.stats.PercentLifeStealMod || item.stats.PercentOmnivampMod || item.searchString.includes('spellvamp')),
	},
} as const satisfies Record<string, { name: string; filter: (item: IItem) => boolean }>;

export type IItemShopStatFilter = keyof typeof ITEM_SHOP_STAT_FILTERS;

export const ABILITY_VARIANT_IMMOBILIZING_SPELL_TAGS: string[] = ['Trait_ImmobilizingCCSpell'];

/* taken from llm, might need adjusting. Don't know where it's from. Other cc abilities are detected based on `mSpellTags` */
export const ABILITY_VARIANT_BOT_DATA_EFFECT_TAG_CC_FLAGS: number =
	(2 ** 16) | // pull (Diana R, Orianna R)
	(2 ** 22) | // knockback (Milio Q, Briar E)
	(2 ** 24) | // knockup (Rammus R, Alistar Q)
	(2 ** 11) | // stun (ASol R, etc.)
	(2 ** 12) | // root
	(2 ** 13) | // fear
	(2 ** 14); // charm / displacement (airborne)

/** used alongside `ABILITY_VARIANT_BOT_DATA_EFFECT_TAG_CC_FLAGS` */
export const ABILITY_VARIANT_BOT_DATA_EFFECT_TAG_DISPLACEMENT_FLAGS = (2 ** 16) | (2 ** 22) | (2 ** 24);

/** probably a better way exists */
export const ADAPTIVE_FORCE_AD_BIAS_CHAMPIONS: IChampionId[] = [
	'Aatrox',
	'Akshan',
	'Ambessa',
	'Aphelios',
	'Ashe',
	'Belveth',
	'Blitzcrank',
	'Braum',
	'Briar',
	'Caitlyn',
	'Camille',
	'Corki',
	'Darius',
	'Draven',
	'DrMundo',
	'Ezreal',
	'Fiora',
	'Gangplank',
	'Garen',
	'Gnar',
	'Graves',
	'Hecarim',
	'Illaoi',
	'Irelia',
	'JarvanIV',
	'Jax',
	'Jayce',
	'Jhin',
	'Jinx',
	'Kaisa',
	'Kalista',
	'Kayle',
	'Kayn',
	'Khazix',
	'Kindred',
	'Kled',
	'KogMaw',
	'KSante',
	'LeeSin',
	'Leona',
	'Lucian',
	'MasterYi',
	'MissFortune',
	'MonkeyKing',
	'Naafiri',
	'Nasus',
	'Nilah',
	'Nocturne',
	'Olaf',
	'Ornn',
	'Pantheon',
	'Poppy',
	'Pyke',
	'Qiyana',
	'Quinn',
	'Rammus',
	'RekSai',
	'Rell',
	'Renekton',
	'Rengar',
	'Riven',
	'Samira',
	'Senna',
	'Sett',
	'Shaco',
	'Shen',
	'Shyvana',
	'Sion',
	'Sivir',
	'Skarner',
	'Smolder',
	'TahmKench',
	'Talon',
	'Taric',
	'Thresh',
	'Tristana',
	'Trundle',
	'Tryndamere',
	'Twitch',
	'Udyr',
	'Urgot',
	'Varus',
	'Vayne',
	'Vi',
	'Viego',
	'Volibear',
	'Warwick',
	'Xayah',
	'XinZhao',
	'Yasuo',
	'Yone',
	'Yorick',
	'Yunara',
	'Zaahen',
	'Zed',
	'Zeri',
];

export const ADAPTIVE_FORCE_AD_BIAS_CHAMPIONS_SET = new Set<IChampionId>(ADAPTIVE_FORCE_AD_BIAS_CHAMPIONS);

/** lowercases and replaces `.dds` in strings like `ASSETS/Characters/Kayn/HUD/Icons2D/Kayn_E_Primary.dds` */
export function formatImagePath(value: string) {
	return value.toLowerCase().replace('.dds', '.png');
}
