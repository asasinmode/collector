/** variables of effects applied onto the damage target */
export interface IEffectOntoTargetVars {
	/** mr shred % from bloodletter's vile decay */
	bloodlettersVDecayShred?: number;
	/** armor shred % from black cleaver's carve */
	blackCleaverCarveShred?: number;
	/** slow % from the source's hextech soul */
	hextechSoulSlow?: number;
	/** ms slow % from Nasus' w */
	nasusWSlow?: number;
	/** as slow % from Nasus' w */
	nasusWCripple?: number;
	/** ms slow % from Ashe passive */
	ashePSlow?: number;
	/** ms slow % from Aphelios gravitum */
	apheliosGravitumSlow?: number;
	/** percent of armor/mr stolen by Rell passive */
	rellPResistsStealPercent?: number;
	/** armor stolen from rell passive effect */
	rellPArmorStolen?: number;
	/** magic resist stolen from rell passive effect */
	rellPMRStolen?: number;
}

/** all of the variables from currently applied effects */
export interface IStatsCalculationEffectVars extends Pick<
	IEffectOntoTargetVars,
	'hextechSoulSlow' | 'nasusWSlow' | 'nasusWCripple' | 'ashePSlow' | 'rellPResistsStealPercent' | 'rellPArmorStolen' | 'rellPMRStolen' | 'apheliosGravitumSlow'
> {
	lolcalcPercentSlow?: number;
	botrkSlow?: number;
	rylaiSlow?: number;
	zekesConvergenceSlow?: number;
	celestialOppositionSlow?: number;
	randuinSlow?: number;
	stridebreakerSlow?: number;
	icebornGauntletSlow?: number;
	seryldaSlow?: number;
	hextechGunbladeSlow?: number;
	/** bonus flat MS from nami passive */
	namiPassiveBonusMS?: number;
	/** attack speed value reduced by nasus' passive */
	nasusWASReduced?: number;
	/** ms slow % from Lissandra passive */
	lissandraPSlow?: number;
	/** armor reduced by Black Cleaver's carve */
	blackCleaverArmorReduced?: number;
	/** mr reduced by Bloodletter's vile decay */
	bloodlettersMRReduced?: number;
	/** armor reduced by Vi's W effect */
	viWArmorReduced?: number;
	/** armor reduced by Jayce's R effect */
	jayceRShreddedArmor?: number;
	/** mr reduced by Jayce's R effect */
	jayceRShreddedMR?: number;
	/** bonus ms % from Orianna' w */
	oriannaWBonusMS?: number;
	/** bonus hp from Lulu's r */
	luluRBonusHP?: number;
	/** attack speed value reduced by Fiora's W effect */
	fioraWASReduced?: number;
}

/**
 * `ObjectName` in cdragon of the corresponding effect. Mainly used for hover tooltip text
 * `lolcalc` prefixed ones are custom, handled in `updateData.ts`
 * stringification IDs are assigned independently in `EFFECT_STRINGIFY_IDS` below
 *
 * for finding either
 *		1. in game, when the effect is applied check the its text
 *		2. find that text in stringtable
 *		3. in champion's bin file or `items.cdtb.bin.json` search for that stringtable key, then use the `ObjectName` of the object it's under
 *
 *	or try to do the mix of the above, usually item effects can be found next to the item key itself
 *	i.e on patch `16.4`
 *		1. the black cleaver shred would be somewhere close below the `Items/3071` key
 *		2. there's `Items/3071/Spells/3071BlackCleaverShred` that has `mBuff.mDescription` with `game_buff_tooltip_Black_Cleaver`
 *		3. that seems like the likely candidate, check the stringtable - it resolves to `This unit`s Armor is reduced...'
 *		4. this is the description we are looking for, use the `Items/3071/Spells/3071BlackCleaverShred.ObjectName` of `3071BlackCleaverShred`
 */
export const EffectObjectName = {
	/* other */
	ghost: 'summonerHaste',
	cleanse: 'summonerCleanse',
	heal: 'summonerHeal',
	exhaust: 'summonerExhaust',
	grievousWounds: 'lolcalcGrievousWounds',
	grievousWoundsPercent: 'lolcalcGrievousWoundsPercent',
	stun: 'lolcalcStun',
	slowFlat: 'lolcalcSlowFlat',
	slowPercent: 'lolcalcSlowPercent',
	hextechSoulSlow: 'SRX_DragonSoulBuffHextech_Slow',
	/* items */
	blackCleaverCarve: '3071BlackCleaverShred',
	shurelyaInspiringSpeech: '2065ActiveMoveSpeed',
	ardentSanctify: '3504Buff',
	flowingWaterRapids: '6616Buff',
	bandlepipesFanfare: '2524_SecondaryBuff',
	knightsVowSacrifice: 'lolcalc3109Sacrifice',
	frozenHeartWintersCaress: 'Item3110Aura',
	serpentsFangVenom: 'SerpentVenom',
	rylaisRimefrost: '3116Slow',
	abyssalMaskUnmake: '8020VisualDebuff',
	horizonFocusHypershot: '4628Marker',
	bloodletterVileDecay: '8010VisualDebuff',
	botrkClawingShadows: '3153Slow',
	zekesConvergenceFrostfireTempest: '3050_EnemyBuff',
	celestialOppositionBlessingShattered: 'lolcalc3869BlessingShattered',
	randuinsHumility: 'lolcalc3143HumilitySlow',
	malignanceHatefog: '3118VisualDebuff',
	imperialMandateCommand: '4005Debuff',
	stridebreakerBShockwaveSlow: 'lolcalc6631BShockwaveSlow',
	icebornGauntletFrostField: 'lolcalc6662FrostField',
	bloodsongSpellbladed: 'lolcalc3877Spellbladed',
	seryldaBitterCold: 'lolcalc6694BitterCold',
	gunbladeLightningBolt: 'lolcalc3146LightningBolt',
	/* champion passives */
	apheliosGravitumSlow: 'ApheliosGravitumDebuff' /* effects dialog targets its element to round the img borders based on this value, update if it changes */,
	ashePFrostShot: 'AshePassiveSlow',
	amumuPCursedTouch: 'AmumuPDebuff',
	jannaPTailwind: 'Tailwind',
	nunuPCallOfFreljord: 'lolcalcNunuPassive',
	ornnPLivingForge: 'lolcalcOrnnPassive',
	rellPBreakMold: 'RellP_Debuff',
	viWDentingBlows: 'ViWMarker',
	jayceRResistShred: 'JaycePassiveShred',
	namiPSurgingTides: 'NamiPassiveTT',
	nasusWWither: 'NasusW',
	lissandraPIcebornSubjugation: 'lolcalcLissandraPassive',
	oriannaWMS: 'OrianaDissonanceAlly',
	oriannaETheBall: 'OrianaGhost',
	vladimirRHemoplague: 'VladimirHemoplagueDebuff',
	corkiEGatlingGun: 'Gatling_Gun',
	ivernWBrushmaker: 'IvernW',
	luluWBuff: 'LuluWBuff',
	luluEPixsAssistance: 'LuluEShield',
	luluRWildGrowth: 'LuluR',
	fioraWRiposte: 'FioraWSlow',
} as const;

export type EffectObjectName = (typeof EffectObjectName)[keyof typeof EffectObjectName];

/**
 * allowed characters for effect stringification IDs (base-60: `0-9`, `a-z` without `l`/`o`, `A-Z`)
 * excludes URL/state delimiters (`_`, `-`, `*`, `.`), `l` (effects separator in `DamageSource`), and `o` (effect source separator)
 * 2 characters give 3,600 unique IDs (`00`..`09`, `0a`..`0z`, `0A`..`0Z`, `10`..`ZZ`); if ever exhausted, 3-character IDs can be used
 */
export const EFFECT_STRINGIFY_ID_ALPHABET = '0123456789abcdefghijkmnpqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** previously used effect stringification IDs that must not be reused for new effects */
export const RETIRED_EFFECT_STRINGIFY_IDS: readonly string[] = [
	// '0b', // example removed effect
];

/**
 * manually assigned permanent stringification IDs for every effect in `EffectObjectName` (next free: `0U`)
 * when removing an effect, move its ID into `RETIRED_EFFECT_STRINGIFY_IDS` instead of reusing it
 */
export const EFFECT_STRINGIFY_IDS = {
	[EffectObjectName.ghost]: '00',
	[EffectObjectName.cleanse]: '01',
	[EffectObjectName.heal]: '02',
	[EffectObjectName.exhaust]: '03',
	[EffectObjectName.hextechSoulSlow]: '04',
	[EffectObjectName.stun]: '05',
	[EffectObjectName.slowFlat]: '06',
	[EffectObjectName.slowPercent]: '07',
	[EffectObjectName.grievousWounds]: '08',
	[EffectObjectName.grievousWoundsPercent]: '09',
	[EffectObjectName.shurelyaInspiringSpeech]: '0a',
	[EffectObjectName.ardentSanctify]: '0b',
	[EffectObjectName.flowingWaterRapids]: '0c',
	[EffectObjectName.bandlepipesFanfare]: '0d',
	[EffectObjectName.knightsVowSacrifice]: '0e',
	[EffectObjectName.frozenHeartWintersCaress]: '0f',
	[EffectObjectName.serpentsFangVenom]: '0g',
	[EffectObjectName.rylaisRimefrost]: '0h',
	[EffectObjectName.abyssalMaskUnmake]: '0i',
	[EffectObjectName.horizonFocusHypershot]: '0j',
	[EffectObjectName.bloodletterVileDecay]: '0k',
	[EffectObjectName.blackCleaverCarve]: '0m',
	[EffectObjectName.botrkClawingShadows]: '0n',
	[EffectObjectName.zekesConvergenceFrostfireTempest]: '0p',
	[EffectObjectName.celestialOppositionBlessingShattered]: '0q',
	[EffectObjectName.randuinsHumility]: '0r',
	[EffectObjectName.malignanceHatefog]: '0s',
	[EffectObjectName.imperialMandateCommand]: '0t',
	[EffectObjectName.stridebreakerBShockwaveSlow]: '0u',
	[EffectObjectName.icebornGauntletFrostField]: '0v',
	[EffectObjectName.bloodsongSpellbladed]: '0w',
	[EffectObjectName.seryldaBitterCold]: '0x',
	[EffectObjectName.gunbladeLightningBolt]: '0y',
	[EffectObjectName.amumuPCursedTouch]: '0z',
	[EffectObjectName.jannaPTailwind]: '0A',
	[EffectObjectName.apheliosGravitumSlow]: '0B',
	[EffectObjectName.ashePFrostShot]: '0C',
	[EffectObjectName.lissandraPIcebornSubjugation]: '0D',
	[EffectObjectName.nunuPCallOfFreljord]: '0E',
	[EffectObjectName.ornnPLivingForge]: '0F',
	[EffectObjectName.rellPBreakMold]: '0G',
	[EffectObjectName.viWDentingBlows]: '0H',
	[EffectObjectName.jayceRResistShred]: '0I',
	[EffectObjectName.namiPSurgingTides]: '0J',
	[EffectObjectName.nasusWWither]: '0K',
	[EffectObjectName.oriannaWMS]: '0L',
	[EffectObjectName.oriannaETheBall]: '0M',
	[EffectObjectName.vladimirRHemoplague]: '0N',
	[EffectObjectName.corkiEGatlingGun]: '0O',
	[EffectObjectName.ivernWBrushmaker]: '0P',
	[EffectObjectName.luluWBuff]: '0Q',
	[EffectObjectName.luluEPixsAssistance]: '0R',
	[EffectObjectName.luluRWildGrowth]: '0S',
	[EffectObjectName.fioraWRiposte]: '0T',
} satisfies Record<EffectObjectName, string>;

export const EFFECT_STRINGIFY_ID_TO_OBJECT_NAME: Record<string, EffectObjectName> = {};
const retiredEffectStringifyIds = new Set(RETIRED_EFFECT_STRINGIFY_IDS);
const allowedEffectStringifyIdChars = new Set(EFFECT_STRINGIFY_ID_ALPHABET);

for (const [objectName, stringifyId] of Object.entries(EFFECT_STRINGIFY_IDS) as [EffectObjectName, string][]) {
	if (stringifyId in EFFECT_STRINGIFY_ID_TO_OBJECT_NAME) {
		console.warn(`[EFFECT_STRINGIFY_IDS] duplicate stringify id "${stringifyId}" for "${objectName}" (already used by "${EFFECT_STRINGIFY_ID_TO_OBJECT_NAME[stringifyId]}")`);
	}
	if (retiredEffectStringifyIds.has(stringifyId)) {
		console.warn(`[EFFECT_STRINGIFY_IDS] stringify id "${stringifyId}" for "${objectName}" is in RETIRED_EFFECT_STRINGIFY_IDS`);
	}
	for (const char of stringifyId) {
		if (!allowedEffectStringifyIdChars.has(char)) {
			console.warn(`[EFFECT_STRINGIFY_IDS] stringify id "${stringifyId}" for "${objectName}" contains disallowed character "${char}"`);
		}
	}
	EFFECT_STRINGIFY_ID_TO_OBJECT_NAME[stringifyId] = objectName;
}

export const CUSTOM_EFFECT_IMAGES: Partial<Record<EffectObjectName, [path: string, imgSize: number]>> = {
	[EffectObjectName.cleanse]: ['game/assets/spells/icons2d/summoner_boost.png', 64],
	[EffectObjectName.heal]: ['game/assets/spells/icons2d/summoner_heal.png', 64],
	[EffectObjectName.grievousWounds]: ['game/assets/spells/icons2d/gw_debuff.png', 64],
	[EffectObjectName.grievousWoundsPercent]: ['game/assets/spells/icons2d/gw_debuff.png', 64],
	[EffectObjectName.stun]: ['https://wiki.leagueoflegends.com/en-us/images/Keyword_Stun.svg', 32],
	[EffectObjectName.slowFlat]: ['https://wiki.leagueoflegends.com/en-us/images/Slow_icon.png', 65],
	[EffectObjectName.slowPercent]: ['https://wiki.leagueoflegends.com/en-us/images/Slow_icon.png', 65],
};
