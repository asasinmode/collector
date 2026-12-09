import { CHAMPIONS } from '@lolcalc/data';
import type { IChampionAbilityVariant, IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey, IChampionStats } from '@lolcalc/shared';
import type { ComputedRef } from 'vue';
import type { DamageSource, IBasicAttackVarsHook, ICalculateChampionStatsHookSource, IDamageIOVarsHook, IEffectOntoTargetVarsHook, IProviderGroupDataSetup, IProviderGroupImageText } from '../DamageSource';
import * as champions from './champion/index.ts';
import type { IAbilityImgIndexGetter, IEffectControlsProps, ISpecificVariables } from './index';

export const IMPLEMENTED_CHAMPION_IDS: IChampionId[] = [
	'Chogath',
	'Vladimir',
	'Zeri',
	'Amumu',
	'Lucian',
	'Vi',
	'Ekko',
	'Jinx',
	'Caitlyn',
	'Ambessa',
	'Kaisa',
	'Heimerdinger',
	'Viktor',
	'Singed',
	'Warwick',
	'Mel',
	'Jayce',
	'Akali',
	'Orianna',
	'Syndra',
	'Ezreal',
	'Shen',
	'Ivern',
	'Draven',
];
IMPLEMENTED_CHAMPION_IDS.sort((a, b) => CHAMPIONS[a].name.localeCompare(CHAMPIONS[b].name));

/** specific champions' helpers, utils and calculations */
export const CHAMPION_SPECIFICS: typeof champions = { ...champions } satisfies IHypotheticalChampionSpecifics;

export type TChampionSpecifics = typeof CHAMPION_SPECIFICS;
export type IHypotheticalChampionSpecifics = {
	[Id in IChampionId]?: IChampionSpecific<Id>;
};

export type IChampionSpecific<Id extends IChampionId | undefined = undefined> = IProviderGroupDataSetup<Id, Id extends keyof IChampionInternalDataMap ? IChampionInternalDataMap[Id] : never> & {
	[AbilityKey in IChampionAbilityKey]?: IChampionAbilitySpecific<Id>;
} & {
	variables?: ISpecificVariables<any, any, Id, 'championAbility'>;
	calculateHooks?: ICalculateChampionStatsHookSource<Id>;
	effectOntoTargetVars?: IEffectOntoTargetVarsHook<Id>;
	damageIOVars?: IDamageIOVarsHook<Id>;
	basicAttackVars?: IBasicAttackVarsHook<Id>;
	[key: string]: any;
};

export interface IChampionAbilitySpecific<Id extends IChampionId | undefined = undefined> {
	variables?: ISpecificVariables<any, any, Id, 'championAbility'>;
	effectControls?: IEffectControlsProps<any, Id>;
	/** ability will be styled as disabled (grayscale), for example Kled dismounted E & R */
	isDisabled?: (self: DamageSource) => boolean | number | undefined;
	/** overrides for every ability's variant data */
	dataOverrides?: IChampionAbilityVariantDataOverrides;
	/** called in `scripts/updateData`, if present the tooltip text will be replaced with the value returned from this function. It's passed the original text */
	preplaceTooltipText?: (value: string) => string;
	/**
	 * called in `scripts/updateData` after ability variant's data is extracted (before resolving tooltip stringtable values)
	 * @note it's called for every variant of the ability, put it under variant index to run it only for that one
	 */
	modifyVariantData?: (
		abilityVariant: IChampionAbilityVariant,
		/** is the champion.bin.json file, merged with any additional characters */
		binData: any,
		/** the champion.bin.json's original variant object */
		variantData: any,
	) => void;
	/**
	 * object names of additional ability variants to be extracted during `updateData`
	 * maybe there's a way not to have to declare these manually but in the ability's data I don't see anything that would point an ability's object to what it belongs to (QWER). `updateData` script warns about potential detected but missed ability variants
	 */
	additionalVariantsObjectNames?: string[];
	/** when `true`, the shown cooldown will be `variant.ammoRechargeTime Ammo Recharge (variant.cooldown)` */
	cdIsAmmo?: boolean;
	/** additional variants to omit from any potential detected ones. They are not skipped when found, just not warned about when detecting any missed ones */
	omittedVariantObjectNames?: string[];
	/** for when an ability variant has multiple images and they should dynamically change */
	abilityImgVariantIndex?: IAbilityImgIndexGetter<any, Id>;
	calculateCd?: (baseCd: number | undefined | null, cdr: number, abilityVariant: IChampionAbilityVariant, abilityLevel: number | undefined, self?: DamageSource) => number;
	[key: string]: any;
	/**
	 * ability's variant specific
	 * something like `CHAMPION_SPECIFICS.Amumu.passive[0]` would be for variant 0 of Amumu's passive
	 */
	[key: number]: IChampionAbilityVariantSpecific<Id>;
}

export type IChampionAbilityVariantSpecific<Id extends IChampionId | undefined = undefined> = IProviderGroupImageText & {
	variables?: ISpecificVariables<any, any, Id, 'championAbility'>;
	dataOverrides?: IChampionAbilityVariantDataOverrides;
	modifyVariantData?: (abilityVariant: IChampionAbilityVariant) => void;
};

export interface IChampionAbilityVariantDataOverrides {
	isImmobilizing?: boolean;
}

export interface IChampionInternalDataMap {
	TargetDummy: IChampionStats & {
		/** hp/armor/mr will be counted as bonus. Check the dummy config element tooltip for the checkbox that manages this for more info */
		imitateInGame: number;
	};
	Akali: { isPassiveMSActive: number; passiveRangeSnapshot?: number; wMSProgress: number };
	Akshan: { passiveMSProgress: number };
	Ambessa: { hasPassiveStack: number };
	Amumu: { applyPassive: number };
	Anivia: { isEgg: number };
	Aphelios: { lastRotatedVariantIndex: number; gravitumSlowProgress: number };
	Ashe: { frostShot: number };
	AurelionSol: { passiveStacks: number };
	Bard: { passiveStacks: number; chimeMoveSpeed: number };
	Belveth: { passiveStacks: number; hasPassiveStack: number };
	Chogath: { ultStacks: number };
	Corki: { eStacksOnTarget: number };
	Darius: { isChampionAtMaxBleed: number };
	Diana: { isPassiveEmpowered: number };
	Draven: { passiveStacks: number; wMSProgress: number; applyWAS: number };
	Ekko: { isPassiveMSActive: number };
	Ezreal: { passiveStacks: number };
	Fiora: { passiveMSProgress: number };
	Gangplank: { isPassiveMSActive: number };
	Garen: { isPassiveActive: number };
	Graves: { eStacks: number };
	Heimerdinger: { isPassiveMSActive: number };
	Irelia: { passiveStacks: number };
	Ivern: { applyW: number };
	Jax: { passiveStacks: number };
	Jayce: { isPassiveMSActive: number; eMSProgress: number; applyRShred: number };
	Jhin: { isPassiveMSActive: number };
	Jinx: { passiveStacks: number; passiveMSProgress: number; qBuff: number };
	Kaisa: { passiveStacksOnTarget: number; eBuff: number };
	Kayle: { passiveStacks: number };
	Kayn: { form: number; shadowDmgAmp: number };
	Khazix: { rEvolvesMask: number };
	Kindred: { passiveStacks: number };
	Kled: {
		kledCurrentHP: number;
		skaarlCurrentHP: number;
		runningTowardsEnemy: number;
		enemiesNearby: number;
	};
	KogMaw: { passiveMSProgress: number };
	LeeSin: { hasPassiveStack: number };
	Lissandra: { applyZombieSlow: number };
	Locke: { rStacks: number };
	Lucian: { isWMSActive: number };
	Malphite: { isPassiveActive: number };
	Mel: {
		/** same as Nami `passiveMSTotalAP` */
		wMSTotalAP?: number;
	};
	Milio: { passiveAllySourceId: string; _passiveAllyAD: ComputedRef<number> };
	Mordekaiser: { isPassiveMSActive: number };
	Naafiri: { passiveStacks: number };
	Nami: {
		passiveMSProgress: number;
		/**
		 * passive MS needs total AP. Snapshot it on the config element's `calculate/recalculate` press, then use it in calculation
		 * basically lets you do something like: apply passive -> you gain stats -> apply passive again with the stats you have from the previous application
		 */
		passiveMSTotalAP?: number;
	};
	MonkeyKing: { passiveStacks: number };
	Nasus: { wProgress: number };
	Nidalee: { passiveVariantActive: number };
	Nunu: { isPassiveActive: number };
	Orianna: { passiveStacksOnTarget: number; wMSProgress: number; applyEResists: number };
	Ornn: { _masterworkLevel: number; masterworkItemSlot: number; passiveUpgradedAllies: number };
	Poppy: { isPassiveActive: number };
	Rammus: { defensiveCurl: number };
	Rell: { passiveStacksOnTarget: number };
	Rengar: { passiveStacks: number; isPassiveMSActive: number };
	Rumble: { isOverheated: number };
	Samira: { passiveStacks: number };
	Sejuani: { isPassiveActive: number };
	Senna: { passiveStacks: number; passiveStealTargetMS: number };
	Seraphine: { passiveStacks: number };
	Shyvana: { passiveStacks: number };
	Sion: { passiveMSProgress: number; wStacks: number };
	Singed: { passiveStacks: number; isRActive: number };
	Sivir: { passiveMSProgress: number };
	Smolder: { passiveStacks: number };
	Sona: { passiveStacks: number };
	Soraka: { isPassiveMSActive: number };
	Swain: { passiveStacks: number };
	Sylas: { hasPassiveStack: number };
	Syndra: { passiveStacks: number };
	Taliyah: { isPassiveMSActive: number };
	Taric: { hasPassiveStack: number };
	Teemo: { isPassiveASActive: number };
	Thresh: { passiveStacks: number };
	Tristana: { isQActive: number };
	Trundle: { isQActive: number };
	Udyr: { hasPassiveStack: number };
	Varus: { passiveVariantActive: number };
	Vayne: { isPassiveMSActive: number };
	Veigar: { passiveStacks: number };
	Vi: { isWASActive: number; applyWPen: number };
	Viktor: { passiveAbilityUpgradesMask: number };
	Vladimir: { applyR: number };
	Volibear: { passiveStacks: number };
	Warwick: { wVariantActive: number; isEActive: number };
	XinZhao: { isEASActive: number };
	Zaahen: { passiveStacks: number };
	Zeri: { rActive: number; rStacks: number };
}
