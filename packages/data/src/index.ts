import type { EffectObjectName, IChampionStatName, IItemCategory, TItemNameToId } from '@lolcalc/shared';
import { ITEM_NAME_TO_ID } from '@lolcalc/shared';
import type { IChampionRole, ITexture } from '@lolcalc/shared/types';
import type { ImgHTMLAttributes } from 'vue';
import { markRaw } from 'vue';
import championData from '../files/champion.json' with { type: 'json' };
import effectData from '../files/effect.json' with { type: 'json' };
import itemData from '../files/item.json' with { type: 'json' };
import miscData from '../files/misc.json' with { type: 'json' };
import runeData from '../files/rune.json' with { type: 'json' };
import textData from '../files/text.json' with { type: 'json' };
import uiData from '../files/ui.json' with { type: 'json' };
import type { IItemShopStatFilter } from './meta';
import type { IChampion, IChampionAbilityVariant, IChampionId, IDragonName, IItem, IItemStat, IListedChampion, IRunes, IRuneSlotName } from './types';

export const PATCH_VERSION = {
	vSemver: championData.version as string,
	/** semver up without patch */
	vMinor: championData.version.slice(0, championData.version.lastIndexOf('.')) as string,
};

export const CONSTS = {
	defaultCritDamageMult: 2,
	baseAttackSpeedCap: 3.003,
	moveSpeed: {
		/** something mathy related to asymptotes/rational curves */
		multFactorDenominator: 2.5,
		firstTopSoftCapThreshold: 415,
		secondTopSoftCapThreshold: 490,
		firstBottomSoftCapThreshold: 220,
	},
	/** the value below which tenacity cannot reduce the duration of a cc, according to [the wiki](https://wiki.leagueoflegends.com/en-us/Tenacity) */
	minCCDuration: 0.3,
	defaultGrievous: 0.4,
	/** [statistics growth formula modifier](https://wiki.leagueoflegends.com/en-us/Champion_statistic#Growth_statistic_calculations) */
	statGfm(level: number) {
		return 0.7025 + 0.0175 * (level - 1);
	},
	ornnUpgradeableStatGoldValues: {
		AbilityHasteMod: 31.25,
		FlatMagicDamageMod: 20,
		FlatPhysicalDamageMod: 35,
		PercentAttackSpeedMod: 30,
		FlatArmorMod: 20,
		FlatSpellBlockMod: 18,
	} as Partial<Record<IItemStat, number>>,
	/** ornn passive hp bonuses based on how many other upgradeable stats the item has */
	ornnHpBonuses: [375, 185, 125, 90],
};

export const CHAMPIONS = championData.data satisfies Record<IChampionId, IListedChampion> as IChampionData;

type IChampionData = { [Id in IChampionId]: IListedChampion<Id> };

export const CHAMPION_KEY_TO_ID: Record<string, IChampionId> = Object.fromEntries(Object.entries(championData.data).map(([id, { key }]) => [key, id as IChampionId]));

export const CHAMPION_ID_TO_KEY: Record<IChampionId, string> = Object.fromEntries(Object.entries(CHAMPION_KEY_TO_ID).map(([key, id]) => [id as IChampionId, key])) as Record<IChampionId, string>;

const championCache = new Map<IChampionId, Promise<IChampion>>();
const loadedChampionCache = new Map<IChampionId, IChampion>();

export function getLoadedChampion(id: IChampionId | (string & {})): IChampion | undefined {
	return loadedChampionCache.get(id as IChampionId);
}

export function useChampion(id: IChampionId | (string & {})): Promise<IChampion> {
	const cacheHit = championCache.get(id as IChampionId);
	if (cacheHit) {
		return cacheHit;
	}
	const promise = import(`../files/champion/${id}.json`, { with: { type: 'json' } }).then((module) => {
		const champion: IChampion = module.default;
		loadedChampionCache.set(id as IChampionId, champion);
		return champion;
	});
	championCache.set(id as IChampionId, promise);
	return promise;
}

for (const item of Object.values(itemData.data)) {
	markRaw(item);
}

export const ITEMS = itemData.data satisfies Record<string, IItem> as Record<string, IItem>;

/**
 * the const type of the `item.json` file for accessing specific things without losing the types from `ITEMS` having its own, looser type
 * @example
 * ```ts
 * const maxDarkSealStacks = (ITEMS as TItems)[ITEM_NAME_TO_ID.darkSeal].dataValues.MaxGloryStacks;
 * ```
 */
export type TItems = (typeof itemData)['data'];

type TLookup<T, K> = K extends keyof T ? T[K] : never;

export type TItemsByName = {
	[K in keyof TItemNameToId]: TLookup<TItems, TItemNameToId[K]>;
};

export const ITEMS_BY_NAME = Object.fromEntries(Object.entries(ITEM_NAME_TO_ID).map(([name, id]) => [name, ITEMS[id]])) as unknown as TItemsByName;

export const RUNES = runeData.data as IRunes;

/**
 * the const type of the `rune.json` file for accessing specific things without losing the types from `RUNES` having its own, looser type
 * @example
 * ```ts
 * const adaptiveForceAD = (RUNES as TRunes).shards.offensive.adaptive.effectAmount.StatGain1;
 * ```
 */
export type TRunes = (typeof runeData)['data'];

export const RUNE_SLOT_NAME_TO_NUMBER = Object.fromEntries(Object.entries(runeData.data.paths).flatMap(([, { slots }]) => slots.flatMap((slot, slotIndex) => Object.keys(slot).map((slotName) => [slotName, slotIndex])))) as Record<
	IRuneSlotName,
	number
>;

export const EFFECTS: IEffectData = effectData.data;

export type TEffects = (typeof effectData)['data'];

export const EFFECTS_STRINGTABLE = effectData.stringtable as Record<string, string>;

export interface IEffectData extends Record<
	EffectObjectName,
	| {
			dataKey: string;
			description: string;
	  }
	| {
			dataKey: string;
			stringtable: string;
	  }
	| {
			dataKey: string;
			objectName: string;
			description: string;
	  }
	| ({
			dataKey: string;
			sharedSpellObjectKey: string;
			sharedSpellEffectObjectKey?: string | string[];
			objectName: string;
			description: string;
	  } & Pick<IChampionAbilityVariant, 'name' | 'image' | 'tooltip' | 'dataValues' | 'spellCalculations' | 'cooldownTime'>)
> {}

export const TEXT = textData.data satisfies Omit<ITextData, 'stringtable'> as unknown as ITextData;

export type TText = typeof textData.data;

export interface ITextData {
	items: Record<
		string,
		{
			subtitleLeft?: string;
			subtitleRight?: string;
			/** the extra text that's below the stats when hovering item in shop */
			tooltipShop?: string[][];
			/**
			 * same as `extrasShop` but in inventory
			 * present if source has it and is different from the shop one
			 * differs in for example using the computed variables for the champion like AD gained from Overlord's Bloodmail
			 */
			tooltipInventory?: string[][];
			/** the additional, usually gray, text shown below the stats and any descripiton */
			extended?: string;
			/** text in the footer, same spot as `Press [Shift] to...`, usually showing the value of a dynamic variable like `Giant Slayer Bonus Damage: \@f1\@` */
			footerLeft?: string;
			/** keyword definition like `Wounds: Reduces the effectiveness...` */
			keywordDefinitions?: string;
		}
	>;
	runes: {
		paths: Record<string, { name: string; tooltip: string }>;
		slots: Record<
			string,
			{
				name: string;
				/** champ select rune dialog hover */
				tooltipShort: string;
				/** champ select rune dialog hover + shift. Present only when different from short */
				tooltipLong?: string;
				/** the tooltip displayed when hovering over the in game stats panel */
				tooltipStats: string;
			}
		>;
		shards: {
			slotNames: Record<string, { name: string }>;
			slotValues: Record<
				string,
				{
					name: string;
					/** champ select rune dialog hover */
					tooltip: string;
					/** the tooltip displayed when hovering over in game stats panel */
					tooltipStats: string;
				}
			>;
		};
	};
	dragons: Record<
		IDragonName,
		{
			stack: string;
			soul: string;
		}
	>;
	roleQuests: Record<
		IChampionRole,
		{
			title: string;
			description: string;
		}
	>;
	stringtable: {
		/* technically typescript ignores it but it's there so */
		__resolvedHashes: Record<string, string>;
	} & Record<string, string>;
}

export const MISC: IMiscData = miscData.data;

export type TMiscData = typeof miscData.data;

export const ALL_DRAGON_NAMES = Object.keys(MISC.dragons) as IDragonName[];

/** dragons which souls have an ability that should be shown in results, for example cloud/chemtech souls only increase stats so there's no variables to be shown in results */
export const INTERESTING_SOULS_DRAGONS: IDragonName[] = ['Mountain', 'Ocean', 'Hextech', 'Infernal'];

export interface IMiscData {
	dragons: Record<
		IDragonName,
		{
			name: string;
			stack: {
				objectName: string;
				dataValues: any;
			};
			soul: {
				objectName: string;
				dataValues: any;
			};
		}
	>;
	roleQuests: Record<
		IChampionRole,
		{
			dataValues?: Record<string, number>;
		}
	>;
}

export const UI: IUiData = uiData.data;

export type TUi = typeof uiData.data;

interface IUiData {
	shop: {
		categories: Record<IItemCategory | 'all', ITexture>;
		stats: Record<IItemShopStatFilter, { default: ITexture; selected: Pick<ITexture, 'uv'> }>;
		clearFilters: {
			default: ITexture;
			hover: Pick<ITexture, 'uv'>;
		};
		swapItemOrder: {
			default: ITexture;
			hover: Pick<ITexture, 'uv'>;
		};
		pin: {
			default: ITexture;
			hover: Pick<ITexture, 'uv'>;
			slcHover: Pick<ITexture, 'uv'>;
		};
	};
	playerStats: Record<string, ITexture>;
	dragons: Record<
		IDragonName,
		{
			stack: ITexture;
			soulActive: ITexture;
		}
	>;
	practiceTool: {
		statusEffect: ITexture;
	};
}

export const CHAMPION_IMAGES = {
	championImage(image: string, championId: IChampionId): string {
		return championId === 'TargetDummy' ? `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/game/${image}` : `https://ddragon.leagueoflegends.com/cdn/${PATCH_VERSION.vSemver}/img/champion/${image}`;
	},
	abilityImage(path: string, championId: IChampionId, group: 'sources' | 'targets' = 'sources'): string {
		path = championId === 'TargetDummy' ? path.replace('%s1', group === 'sources' ? 'order' : 'chaos').replace('%s2', group === 'sources' ? 'blue' : 'red') : path;
		return `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/game/${path}`;
	},
	championImageSize(championId: IChampionId): number {
		return championId === 'TargetDummy' ? 64 : 128;
	},
	abilityImageSize(championId: IChampionId): number {
		return championId === 'TargetDummy' ? 128 : 64;
	},
};

export const ICON_COOLDOWN_IMG: string = `<img src="https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/gameplay/cooldown.png" width="20" height="20" aria-hidden="true">`;

export const ICON_RUNE_SRC: string = `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/plugins/rcp-fe-lol-champ-select/global/default/images/perks/rune-recommender-icon.png`;

export const ICON_GOLD = {
	src: `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/tft/goldcoinslarge.png`,
	width: 32,
	height: 28,
};

/**
 * paths to the stat icons found in `plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${STAT_ICON}.png`
 * or full external ones if starting with `http`
 */
export const STAT_ICON: Record<IItemStat | IChampionStatName | 'adaptiveForce' | 'OnHit' | 'level' | 'attackRange' | 'cooldown', string | [url: string, size: number] | [url: string, width: number, height: number, alt?: string]> = {
	OnHit: 'onhit',
	attackDamage: 'scalead',
	FlatPhysicalDamageMod: 'scalead',
	adaptiveForce: 'adaptiveforce',
	AbilityHasteMod: 'scaleah',
	abilityHaste: 'scaleah',
	summonerHaste: 'scaleah',
	ultimateHaste: 'scaleah',
	immobilizingHaste: 'scaleah',
	basicHaste: 'scaleah',
	cooldown: 'scalecooldown',
	FlatMagicDamageMod: 'scaleap',
	abilityPower: 'scaleap',
	PhysicalLethality: 'scaleapen',
	lethality: 'scaleapen',
	PercentArmorPenetrationMod: 'scaleapen',
	percentArmorPen: 'scaleapen',
	FlatArmorMod: 'scalearmor',
	armor: 'scalearmor',
	PercentAttackSpeedMod: 'scaleas',
	attackSpeed: 'scaleas',
	bonusAttackSpeedPercent: 'scaleas',
	attackSpeedRatio: 'scaleas',
	FlatCritChanceMod: 'scalecrit',
	critChance: 'scalecrit',
	FlatCritDamageMod: 'scalecritmult',
	critDamageMultiplier: 'scalecritmult',
	PercentHealingAmountMod: 'scalehealshield',
	healShieldPower: 'scalehealshield',
	FlatHPPoolMod: 'scalehealth',
	hp: 'scalehealth',
	FlatHPRegenMod: 'scalehpregen',
	PercentBaseHPRegenMod: 'scalehpregen',
	hpRegen: 'scalehpregen',
	level: 'scalelevel',
	PercentLifeStealMod: 'scalels',
	lifeSteal: 'scalels',
	FlatMPPoolMod: 'scalemana',
	mana: 'scalemana',
	PercentBaseMPRegenMod: 'scalemanaregen',
	manaRegen: 'scalemanaregen',
	FlatMagicPenetrationMod: 'scalempen',
	flatMagicPen: 'scalempen',
	PercentMagicPenetrationMod: 'scalempen',
	percentMagicPen: 'scalempen',
	FlatSpellBlockMod: 'scalemr',
	magicResist: 'scalemr',
	FlatMovementSpeedMod: 'scalems',
	PercentMovementSpeedMod: 'scalems',
	moveSpeed: 'scalems',
	attackRange: 'scalerange',
	PercentOmnivampMod: 'scalesv',
	omnivamp: 'scalesv',
	PercentTenacityMod: 'scaletenacity',
	tenacity: 'scaletenacity',
	slowResist: ['https://wiki.leagueoflegends.com/en-us/images/Slow_immune_icon.png', 65, 65, 'slow resist'],
	GP10: [ICON_GOLD.src, ICON_GOLD.width, ICON_GOLD.height, 'gold'],
};

export const ICON_ON_HIT_IMG: string = `<img src="https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${STAT_ICON.OnHit}.png" width="20" height="20" aria-hidden="true">`;

export function imgUrl(url: string, isDDragon = false) {
	return url.startsWith('http') ? url : isDDragon ? `https://ddragon.leagueoflegends.com/cdn/${PATCH_VERSION.vSemver}/${url}` : `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/${url}`;
}

const TRANSPARENT_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

/**
 * some images use a texture, which is multiple images next to each other, and a position at which that image can be found and how large it is
 * this function accepts a `ITexture` object and returns html attributes to be `v-binded` on a target <img>
 */
export function textureBgImageAttrs(
	{ resWidth, resHeight, spriteSheet, uv: [startX, startY, endX, endY] }: ITexture,
	/** the target size at which the image will be displayed, must be static */
	targetSize: number,
): ImgHTMLAttributes & {
	['data-sprite-image']: string;
} {
	const width = endX! - startX!;
	const height = endY! - startY!;
	const src = `https://raw.communitydragon.org/${PATCH_VERSION.vMinor}/game/${spriteSheet}`;

	const largerDim = Math.max(width, height);
	const targetDim = targetSize || largerDim;
	const scale = targetDim / largerDim;

	return {
		src: TRANSPARENT_PIXEL,
		loading: 'lazy',
		decoding: 'async',
		'aria-hidden': true,
		'data-sprite-image': '',
		style: {
			'background-image': `url(${src})`,
			'background-size': `${resWidth * scale}px ${resHeight * scale}px`,
			'background-position': `${-startX! * scale}px ${-startY! * scale}px`,
			'aspect-ratio': `${width} / ${height}`,
			width: `${width * scale}px`,
			'--txt-scale': `${scale}`,
		},
	};
}
