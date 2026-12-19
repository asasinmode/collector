import { AbilityType, EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import type { IGameAbilityId } from '../GameAbilityId';
import { GameAbilityId } from '../GameAbilityId.ts';

export const EFFECTS_META: Record<
	EffectObjectName,
	{
		sourceAbility: IGameAbilityId;
		label: string;
		/** cached ability icon path for champion-sourced effects so UI lists (e.g. effects dialog) avoid loading every champion JSON just for icons; verified against @lolcalc/data in invariants.test.ts */
		sourceAbilityImage?: string;
	}
> = {
	[EffectObjectName.ghost]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.ghost),
		label: 'Ghost',
	},
	[EffectObjectName.cleanse]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.cleanse),
		label: 'Cleanse',
	},
	[EffectObjectName.heal]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.heal),
		label: 'Heal',
	},
	[EffectObjectName.exhaust]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.exhaust),
		label: 'Exhaust',
	},
	[EffectObjectName.hextechSoulSlow]: {
		sourceAbility: GameAbilityId.build(AbilityType.dragon, 'Hextech', 'soul'),
		label: 'Hextech Soul slow',
	},
	[EffectObjectName.stun]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.stun),
		label: 'Stun',
	},
	[EffectObjectName.slowFlat]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.slowFlat),
		label: 'Slow (flat)',
	},
	[EffectObjectName.slowPercent]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.slowPercent),
		label: 'Slow (percent)',
	},
	[EffectObjectName.grievousWounds]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.grievousWounds),
		label: 'Grievous Wounds',
	},
	[EffectObjectName.grievousWoundsPercent]: {
		sourceAbility: GameAbilityId.build(AbilityType.effect, EffectObjectName.grievousWoundsPercent),
		label: 'Grievous Wounds (percent)',
	},
	[EffectObjectName.shurelyaInspiringSpeech]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.shurelya),
		label: 'Inspiring speech',
	},
	[EffectObjectName.ardentSanctify]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.ardentCenser),
		label: 'Sanctify',
	},
	[EffectObjectName.flowingWaterRapids]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.staffOfFlowingWater),
		label: 'Rapids',
	},
	[EffectObjectName.bandlepipesFanfare]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.bandlepipes),
		label: 'Fanfare',
	},
	[EffectObjectName.knightsVowSacrifice]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.knightsVow),
		label: 'Sacrifice',
	},
	[EffectObjectName.frozenHeartWintersCaress]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.frozenHeart),
		label: "Winter's Caress",
	},
	[EffectObjectName.serpentsFangVenom]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.serpentsFang),
		label: "Serpent's Venom",
	},
	[EffectObjectName.rylaisRimefrost]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.rylaisScepter),
		label: 'Rimefrost',
	},
	[EffectObjectName.abyssalMaskUnmake]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.abyssalMask),
		label: 'Cursed',
	},
	[EffectObjectName.horizonFocusHypershot]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.horizonFocus),
		label: 'Hypershot',
	},
	[EffectObjectName.bloodletterVileDecay]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.bloodlettersCurse),
		label: 'Vile Decay stacks',
	},
	[EffectObjectName.blackCleaverCarve]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.blackCleaver),
		label: 'Carve stacks',
	},
	[EffectObjectName.botrkClawingShadows]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.botrk),
		label: 'Clawing Shadows',
	},
	[EffectObjectName.zekesConvergenceFrostfireTempest]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.zekesConvergence),
		label: 'Frostfire Tempest',
	},
	[EffectObjectName.celestialOppositionBlessingShattered]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.celestialOpposition),
		label: 'Mountain Blessing',
	},
	[EffectObjectName.randuinsHumility]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.randuinsOmen),
		label: 'Humility',
	},
	[EffectObjectName.malignanceHatefog]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.malignance),
		label: 'Hatefog',
	},
	[EffectObjectName.imperialMandateCommand]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.imperialMandate),
		label: 'Command',
	},
	[EffectObjectName.stridebreakerBShockwaveSlow]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.stridebreaker),
		label: 'Breaking Shockwave',
	},
	[EffectObjectName.icebornGauntletFrostField]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.icebornGauntlet),
		label: 'Frost Field',
	},
	[EffectObjectName.bloodsongSpellbladed]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.bloodsong),
		label: 'Bloodsong',
	},
	[EffectObjectName.seryldaBitterCold]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.seryldasGrudge),
		label: 'Bitter Cold',
	},
	[EffectObjectName.gunbladeLightningBolt]: {
		sourceAbility: GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.hextechGunblade),
		label: 'Lightning Bolt',
	},
	[EffectObjectName.amumuPCursedTouch]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Amumu', 'passive', 0),
		label: 'Cursed touch',
		sourceAbilityImage: 'assets/characters/amumu/hud/icons2d/amumu_passive.png',
	},
	[EffectObjectName.jannaPTailwind]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Janna', 'passive', 0),
		label: 'Tailwind',
		sourceAbilityImage: 'assets/characters/janna/hud/icons2d/jannap.png',
	},
	[EffectObjectName.apheliosGravitumSlow]: {
		/* 2 is the gravitum variant index; keep in sync with `Aphelios.ts` (`WEAPON_NAME_TO_VARIANT_INDEX.gravitum`) and `effect.ts` */
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Aphelios', 'e', 2),
		label: 'Gravitum',
		sourceAbilityImage: 'assets/characters/aphelios/hud/icons2d/gravitum_l.png',
	},
	[EffectObjectName.ashePFrostShot]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Ashe', 'passive', 0),
		label: 'Frost Shot',
		sourceAbilityImage: 'assets/characters/ashe/hud/icons2d/ashe_p.png',
	},
	[EffectObjectName.lissandraPIcebornSubjugation]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Lissandra', 'passive', 0),
		label: 'Iceborn Subjugation',
		sourceAbilityImage: 'assets/characters/lissandra/hud/icons2d/lissandra_passive.png',
	},
	[EffectObjectName.nunuPCallOfFreljord]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Nunu', 'passive', 0),
		label: 'Call of the Freljord',
		sourceAbilityImage: 'assets/characters/nunu/hud/icons2d/nunupassive.png',
	},
	[EffectObjectName.ornnPLivingForge]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Ornn', 'passive', 0),
		label: 'Masterwork item slot',
		sourceAbilityImage: 'assets/characters/ornn/hud/icons2d/ornnp.png',
	},
	[EffectObjectName.rellPBreakMold]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Rell', 'passive', 0),
		label: 'Break the Mold stacks',
		sourceAbilityImage: 'assets/characters/rell/hud/icons2d/rellp.png',
	},
	[EffectObjectName.viWDentingBlows]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Vi', 'w', 0),
		label: 'Denting Blows',
		sourceAbilityImage: 'assets/characters/vi/hud/icons2d/viw.png',
	},
	[EffectObjectName.jayceRResistShred]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Jayce', 'r', 0),
		label: 'Mercury Cannon',
		sourceAbilityImage: 'assets/characters/jayce/hud/icons2d/jaycer_ranged.png',
	},
	[EffectObjectName.namiPSurgingTides]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Nami', 'passive', 0),
		label: 'Surging Tides',
		sourceAbilityImage: 'assets/characters/nami/hud/icons2d/namipassive.png',
	},
	[EffectObjectName.nasusWWither]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Nasus', 'w', 0),
		label: 'Wither',
		sourceAbilityImage: 'assets/characters/nasus/hud/icons2d/nasus_w.png',
	},
	[EffectObjectName.oriannaWMS]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Orianna', 'w', 0),
		label: 'Static Push',
		sourceAbilityImage: 'assets/characters/orianna/hud/icons2d/oriannaw.png',
	},
	[EffectObjectName.oriannaETheBall]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Orianna', 'e', 0),
		label: 'The Ball',
		sourceAbilityImage: 'assets/characters/orianna/hud/icons2d/oriannae.png',
	},
	[EffectObjectName.vladimirRHemoplague]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Vladimir', 'r', 0),
		label: 'Hemoplague',
		sourceAbilityImage: 'assets/characters/vladimir/hud/icons2d/vladimirr.png',
	},
	[EffectObjectName.corkiEGatlingGun]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Corki', 'e', 0),
		label: 'Gatling Gun',
		sourceAbilityImage: 'assets/characters/corki/hud/icons2d/corki_gatlinggun.png',
	},
	[EffectObjectName.ivernWBrushmaker]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Ivern', 'w', 0),
		label: 'Brushmaker',
		sourceAbilityImage: 'assets/characters/ivern/hud/icons2d/ivernw.png',
	},
	[EffectObjectName.luluWBuff]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Lulu', 'w', 0),
		label: "Lulu's Assistance",
		sourceAbilityImage: 'assets/characters/lulu/hud/icons2d/lulu_whimsy.png',
	},
	[EffectObjectName.luluEPixsAssistance]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Lulu', 'e', 0),
		label: "Pix's Assistance",
		sourceAbilityImage: 'assets/characters/lulu/hud/icons2d/lulu_commandpix.png',
	},
	[EffectObjectName.luluRWildGrowth]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Lulu', 'r', 0),
		label: 'Wild Growth',
		sourceAbilityImage: 'assets/characters/lulu/hud/icons2d/lulu_giantgrowth.png',
	},
	[EffectObjectName.fioraWRiposte]: {
		sourceAbility: GameAbilityId.build(AbilityType.champion, 'Fiora', 'w', 0),
		label: 'Riposte',
		sourceAbilityImage: 'assets/characters/fiora/hud/icons2d/fiora_w.png',
	},
};
