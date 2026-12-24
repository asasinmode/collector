import type { IChampionAbilityVariant, IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey, IChampionStats } from '@lolcalc/shared';
import type { ComputedRef } from 'vue';
import type { DamageSource, IBasicAttackVarsHook, ICalculateChampionStatsHookSource, IDamageIOVarsHook, IEffectOntoTargetVarsHook, IProviderGroupDataSetup, IProviderGroupImageText } from '../DamageSource';
import * as champions from './champion/index.ts';
import { registerLoadedChampionSpecifics } from './championLoader.ts';
import type { IAbilityImgIndexGetter, IEffectControlsProps, ISpecificVariables } from './index';

/** specific champions' helpers, utils and calculations */
/* Each champion file already checks `satisfies IChampionSpecific<'<Id>'>` individually; avoiding `{ ...champions } satisfies IHypotheticalChampionSpecifics` here prevents TypeScript from resolving all 173 champion exports sequentially on a single thread. */
export const CHAMPION_SPECIFICS: typeof champions = Object.assign({}, champions) as unknown as typeof champions;
registerLoadedChampionSpecifics(CHAMPION_SPECIFICS as unknown as Partial<Record<IChampionId, IChampionSpecific<any>>>);

export type TChampionSpecifics = typeof champions;

type TLookup<Obj, K> = K extends keyof Obj ? Obj[K] : never;

export type IHypotheticalChampionSpecifics = {
	[Id in IChampionId]?: IChampionSpecific<Id>;
};

export type IChampionSpecificStrict<Id extends IChampionId | undefined = undefined> = IProviderGroupDataSetup<Id, TLookup<IChampionInternalDataMap, Id>> & {
	[AbilityKey in IChampionAbilityKey]?: IChampionAbilitySpecificBase<Id>;
} & {
	/** initial `currentAbilityResource` value when the champion is loaded, instead of starting at max */
	abilityResourceStartAt?: number;
	/** marks champions whose `calculateHooks` read `self.calculationDamageTarget`, so results copies do not reuse scoreboard stats */
	statsDependOnTarget?: true;
	variables?: ISpecificVariables;
	calculateHooks?: ICalculateChampionStatsHookSource<Id>;
	effectOntoTargetVars?: IEffectOntoTargetVarsHook<Id>;
	damageIOVars?: IDamageIOVarsHook<Id>;
	basicAttackVars?: IBasicAttackVarsHook<Id>;
};

export type IChampionSpecific<Id extends IChampionId | undefined = undefined> = IProviderGroupDataSetup<Id, TLookup<IChampionInternalDataMap, Id>> & {
	[AbilityKey in IChampionAbilityKey]?: IChampionAbilitySpecific<Id>;
} & {
	/** initial `currentAbilityResource` value when the champion is loaded, instead of starting at max */
	abilityResourceStartAt?: number;
	/** marks champions whose `calculateHooks` read `self.calculationDamageTarget`, so results copies do not reuse scoreboard stats */
	statsDependOnTarget?: true;
	variables?: ISpecificVariables;
	calculateHooks?: ICalculateChampionStatsHookSource<Id>;
	effectOntoTargetVars?: IEffectOntoTargetVarsHook<Id>;
	damageIOVars?: IDamageIOVarsHook<Id>;
	basicAttackVars?: IBasicAttackVarsHook<Id>;
	[key: string]: any;
};

export interface IChampionAbilitySpecificBase<Id extends IChampionId | undefined = undefined> {
	variables?: ISpecificVariables;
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
	/**
	 * ability's variant specific
	 * something like `CHAMPION_SPECIFICS.Amumu.passive[0]` would be for variant 0 of Amumu's passive
	 */
	[key: number]: IChampionAbilityVariantSpecific<Id>;
}

export interface IChampionAbilitySpecific<Id extends IChampionId | undefined = undefined> extends IChampionAbilitySpecificBase<Id> {
	[key: string]: any;
}

export type IChampionAbilityVariantSpecific<Id extends IChampionId | undefined = undefined> = IProviderGroupImageText & {
	variables?: ISpecificVariables;
	dataOverrides?: IChampionAbilityVariantDataOverrides;
	modifyVariantData?: (abilityVariant: IChampionAbilityVariant) => void;
};

export interface IChampionAbilityVariantDataOverrides {
	isImmobilizing?: boolean;
}

/**
 * stat value snapshotted on apply/refresh via `effectControls`
 * used when an effect scales with a stat that can feed back into itself (e.g. AP -> MS -> Swiftmarch -> AP, AP -> HP -> Riftmaker -> AP) or snapshots a stat at the moment of application (e.g. Akali passive attack range)
 * `undefined` when inactive; a number holds the snapshotted value used in calculation.
 * see `CONTRIBUTING.md#stat-snapshots`.
 */
export type IStatSnapshot = number;

export interface IChampionInternalDataMap {
	TargetDummy: IChampionStats & {
		/** hp/armor/mr will be counted as bonus. Check the checkbox that manages this in the dummy config element for more info */
		imitateInGame: number;
	};
	Akali: { isPassiveMSActive: number; passiveSnapshotRange?: IStatSnapshot; wMSProgress: number };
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
	Fiora: { passiveMSProgress: number; isEActive: number; applyW: number };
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
	Lulu: { wSnapshotAP?: IStatSnapshot; applyE: number; rSnapshotAP?: IStatSnapshot };
	Malphite: { isPassiveActive: number };
	Mel: { wSnapshotAP?: IStatSnapshot };
	Milio: { passiveAllySourceId: string; _passiveAllyAD: ComputedRef<number> };
	Mordekaiser: { isPassiveMSActive: number };
	Naafiri: { passiveStacks: number };
	Nami: { passiveMSProgress: number; passiveSnapshotAP?: IStatSnapshot };
	MonkeyKing: { passiveStacks: number };
	Nasus: { wProgress: number };
	Neeko: { wMSActive: number };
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
	Yone: { passiveBlade: number };
	Zaahen: { passiveStacks: number };
	Zeri: { rActive: number; rStacks: number };
}
