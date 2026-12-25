import type { IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { AbilityType, EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import type { IGameAbilityId } from '../GameAbilityId';
import { GameAbilityId } from '../GameAbilityId.ts';

interface IEffectMeta {
	sourceAbility: IGameAbilityId;
	label: string;
	/** cached ability icon path for champion-sourced effects so UI lists (e.g. effects dialog) avoid loading every champion JSON just for icons; verified against @lolcalc/data in invariants.test.ts */
	sourceAbilityImage?: string;
}

function selfEffect(id: EffectObjectName, label: string): IEffectMeta {
	return { sourceAbility: GameAbilityId.build(AbilityType.effect, id), label };
}

function itemEffect(itemId: string, label: string): IEffectMeta {
	return { sourceAbility: GameAbilityId.build(AbilityType.item, itemId), label };
}

function champEffect(id: IChampionId, abilityKey: IChampionAbilityKey, label: string, sourceAbilityImage: string, variantIndex = 0): IEffectMeta {
	return { sourceAbility: GameAbilityId.build(AbilityType.champion, id, abilityKey, variantIndex), label, sourceAbilityImage };
}

export const EFFECTS_META: Record<EffectObjectName, IEffectMeta> = {
	[EffectObjectName.ghost]: selfEffect(EffectObjectName.ghost, 'Ghost'),
	[EffectObjectName.cleanse]: selfEffect(EffectObjectName.cleanse, 'Cleanse'),
	[EffectObjectName.heal]: selfEffect(EffectObjectName.heal, 'Heal'),
	[EffectObjectName.exhaust]: selfEffect(EffectObjectName.exhaust, 'Exhaust'),
	[EffectObjectName.hextechSoulSlow]: { sourceAbility: GameAbilityId.build(AbilityType.dragon, 'Hextech', 'soul'), label: 'Hextech Soul slow' },
	[EffectObjectName.stun]: selfEffect(EffectObjectName.stun, 'Stun'),
	[EffectObjectName.slowFlat]: selfEffect(EffectObjectName.slowFlat, 'Slow (flat)'),
	[EffectObjectName.slowPercent]: selfEffect(EffectObjectName.slowPercent, 'Slow (percent)'),
	[EffectObjectName.grievousWounds]: selfEffect(EffectObjectName.grievousWounds, 'Grievous Wounds'),
	[EffectObjectName.grievousWoundsPercent]: selfEffect(EffectObjectName.grievousWoundsPercent, 'Grievous Wounds (percent)'),
	[EffectObjectName.shurelyaInspiringSpeech]: itemEffect(ITEM_NAME_TO_ID.shurelya, 'Inspiring speech'),
	[EffectObjectName.ardentSanctify]: itemEffect(ITEM_NAME_TO_ID.ardentCenser, 'Sanctify'),
	[EffectObjectName.flowingWaterRapids]: itemEffect(ITEM_NAME_TO_ID.staffOfFlowingWater, 'Rapids'),
	[EffectObjectName.bandlepipesFanfare]: itemEffect(ITEM_NAME_TO_ID.bandlepipes, 'Fanfare'),
	[EffectObjectName.knightsVowSacrifice]: itemEffect(ITEM_NAME_TO_ID.knightsVow, 'Sacrifice'),
	[EffectObjectName.frozenHeartWintersCaress]: itemEffect(ITEM_NAME_TO_ID.frozenHeart, "Winter's Caress"),
	[EffectObjectName.serpentsFangVenom]: itemEffect(ITEM_NAME_TO_ID.serpentsFang, "Serpent's Venom"),
	[EffectObjectName.rylaisRimefrost]: itemEffect(ITEM_NAME_TO_ID.rylaisScepter, 'Rimefrost'),
	[EffectObjectName.abyssalMaskUnmake]: itemEffect(ITEM_NAME_TO_ID.abyssalMask, 'Cursed'),
	[EffectObjectName.horizonFocusHypershot]: itemEffect(ITEM_NAME_TO_ID.horizonFocus, 'Hypershot'),
	[EffectObjectName.bloodletterVileDecay]: itemEffect(ITEM_NAME_TO_ID.bloodlettersCurse, 'Vile Decay stacks'),
	[EffectObjectName.blackCleaverCarve]: itemEffect(ITEM_NAME_TO_ID.blackCleaver, 'Carve stacks'),
	[EffectObjectName.botrkClawingShadows]: itemEffect(ITEM_NAME_TO_ID.botrk, 'Clawing Shadows'),
	[EffectObjectName.zekesConvergenceFrostfireTempest]: itemEffect(ITEM_NAME_TO_ID.zekesConvergence, 'Frostfire Tempest'),
	[EffectObjectName.celestialOppositionBlessingShattered]: itemEffect(ITEM_NAME_TO_ID.celestialOpposition, 'Mountain Blessing'),
	[EffectObjectName.randuinsHumility]: itemEffect(ITEM_NAME_TO_ID.randuinsOmen, 'Humility'),
	[EffectObjectName.malignanceHatefog]: itemEffect(ITEM_NAME_TO_ID.malignance, 'Hatefog'),
	[EffectObjectName.imperialMandateCommand]: itemEffect(ITEM_NAME_TO_ID.imperialMandate, 'Command'),
	[EffectObjectName.stridebreakerBShockwaveSlow]: itemEffect(ITEM_NAME_TO_ID.stridebreaker, 'Breaking Shockwave'),
	[EffectObjectName.icebornGauntletFrostField]: itemEffect(ITEM_NAME_TO_ID.icebornGauntlet, 'Frost Field'),
	[EffectObjectName.bloodsongSpellbladed]: itemEffect(ITEM_NAME_TO_ID.bloodsong, 'Bloodsong'),
	[EffectObjectName.seryldaBitterCold]: itemEffect(ITEM_NAME_TO_ID.seryldasGrudge, 'Bitter Cold'),
	[EffectObjectName.gunbladeLightningBolt]: itemEffect(ITEM_NAME_TO_ID.hextechGunblade, 'Lightning Bolt'),
	[EffectObjectName.amumuPCursedTouch]: champEffect('Amumu', 'passive', 'Cursed touch', 'assets/characters/amumu/hud/icons2d/amumu_passive.png'),
	[EffectObjectName.jannaPTailwind]: champEffect('Janna', 'passive', 'Tailwind', 'assets/characters/janna/hud/icons2d/jannap.png'),
	/* 2 is the gravitum variant index; keep in sync with `Aphelios.ts` (`WEAPON_NAME_TO_VARIANT_INDEX.gravitum`) and `effect.ts` */
	[EffectObjectName.apheliosGravitumSlow]: champEffect('Aphelios', 'e', 'Gravitum', 'assets/characters/aphelios/hud/icons2d/gravitum_l.png', 2),
	[EffectObjectName.ashePFrostShot]: champEffect('Ashe', 'passive', 'Frost Shot', 'assets/characters/ashe/hud/icons2d/ashe_p.png'),
	[EffectObjectName.lissandraPIcebornSubjugation]: champEffect('Lissandra', 'passive', 'Iceborn Subjugation', 'assets/characters/lissandra/hud/icons2d/lissandra_passive.png'),
	[EffectObjectName.nunuPCallOfFreljord]: champEffect('Nunu', 'passive', 'Call of the Freljord', 'assets/characters/nunu/hud/icons2d/nunupassive.png'),
	[EffectObjectName.ornnPLivingForge]: champEffect('Ornn', 'passive', 'Masterwork item slot', 'assets/characters/ornn/hud/icons2d/ornnp.png'),
	[EffectObjectName.rellPBreakMold]: champEffect('Rell', 'passive', 'Break the Mold stacks', 'assets/characters/rell/hud/icons2d/rellp.png'),
	[EffectObjectName.viWDentingBlows]: champEffect('Vi', 'w', 'Denting Blows', 'assets/characters/vi/hud/icons2d/viw.png'),
	[EffectObjectName.jayceRResistShred]: champEffect('Jayce', 'r', 'Mercury Cannon', 'assets/characters/jayce/hud/icons2d/jaycer_ranged.png'),
	[EffectObjectName.namiPSurgingTides]: champEffect('Nami', 'passive', 'Surging Tides', 'assets/characters/nami/hud/icons2d/namipassive.png'),
	[EffectObjectName.nasusWWither]: champEffect('Nasus', 'w', 'Wither', 'assets/characters/nasus/hud/icons2d/nasus_w.png'),
	[EffectObjectName.oriannaWMS]: champEffect('Orianna', 'w', 'Static Push', 'assets/characters/orianna/hud/icons2d/oriannaw.png'),
	[EffectObjectName.oriannaETheBall]: champEffect('Orianna', 'e', 'The Ball', 'assets/characters/orianna/hud/icons2d/oriannae.png'),
	[EffectObjectName.vladimirRHemoplague]: champEffect('Vladimir', 'r', 'Hemoplague', 'assets/characters/vladimir/hud/icons2d/vladimirr.png'),
	[EffectObjectName.corkiEGatlingGun]: champEffect('Corki', 'e', 'Gatling Gun', 'assets/characters/corki/hud/icons2d/corki_gatlinggun.png'),
	[EffectObjectName.ivernWBrushmaker]: champEffect('Ivern', 'w', 'Brushmaker', 'assets/characters/ivern/hud/icons2d/ivernw.png'),
	[EffectObjectName.luluWBuff]: champEffect('Lulu', 'w', "Lulu's Assistance", 'assets/characters/lulu/hud/icons2d/lulu_whimsy.png'),
	[EffectObjectName.luluEPixsAssistance]: champEffect('Lulu', 'e', "Pix's Assistance", 'assets/characters/lulu/hud/icons2d/lulu_commandpix.png'),
	[EffectObjectName.luluRWildGrowth]: champEffect('Lulu', 'r', 'Wild Growth', 'assets/characters/lulu/hud/icons2d/lulu_giantgrowth.png'),
	[EffectObjectName.fioraWRiposte]: champEffect('Fiora', 'w', 'Riposte', 'assets/characters/fiora/hud/icons2d/fiora_w.png'),
};
