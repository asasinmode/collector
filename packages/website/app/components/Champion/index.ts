import type { IChampionAbilityId } from '@lolcalc/core/GameAbilityId';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { linkedFormattedItemImage, simpleFormattingGameAbilityImage } from '@lolcalc/core/misc';
import type { IChampionSpecificStrict, TChampionSpecifics } from '@lolcalc/core/specifics/champion';
import { getLoadedChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import { ITEMS_BY_NAME } from '@lolcalc/data/index';
import type { IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { AbilityType, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import { LazyChampionConfigAphelios, LazyChampionConfigKayn, LazyChampionConfigKhaZix, LazyChampionConfigMilio, LazyChampionConfigOrnn, LazyChampionConfigTargetDummy, LazyChampionConfigViktor } from '#components';
import type { IConfigElDef, IConfigElEntry } from '~/utils/component';
import { isConfigElDef } from '~/utils/component';

type TAbilityIdFn<Id extends IChampionId> = <Key extends IChampionAbilityKey, Variant extends number = 0>(key: Key, variantIndex?: Variant) => IChampionAbilityId<Id, Key, Variant>;

type TLookupOr<Obj, K, Fallback> = K extends keyof Obj ? Obj[K] : Fallback;

type TChampionConfigDef<Id extends IChampionId> =
	| IConfigElDef
	| IConfigElDef[]
	| Exclude<Component, Function>
	| Exclude<Component, Function>[]
	| ((id: TAbilityIdFn<Id>, specific: TLookupOr<TChampionSpecifics, Id, IChampionSpecificStrict<Id>>) => IConfigElEntry | IConfigElEntry[]);

type TUntypedChampionConfigDef = IConfigElDef | IConfigElDef[] | Exclude<Component, Function> | Exclude<Component, Function>[] | ((id: TAbilityIdFn<IChampionId>, specific?: unknown) => IConfigElEntry | IConfigElEntry[]);

function normalizeEntries(value: IConfigElEntry | IConfigElEntry[]): IConfigElEntry[] {
	return (Array.isArray(value) ? value : [value]).map((entry) => (isConfigElDef(entry) ? entry : markRaw(entry)));
}

function defineChampionConfigEls(defs: { [Id in IChampionId]?: TChampionConfigDef<Id> }) {
	const defMap = defs as Partial<Record<IChampionId, TUntypedChampionConfigDef>>;
	const cache = new Map<IChampionId, { specific?: unknown; entries: IConfigElEntry[] }>();

	return {
		has(id: IChampionId): boolean {
			return id in defs;
		},
		get(id: IChampionId): IConfigElEntry[] {
			const def = defMap[id];
			if (!def) {
				return [];
			}
			const cached = cache.get(id);
			if (typeof def !== 'function') {
				if (cached) {
					return cached.entries;
				}
				const entries = normalizeEntries(def);
				cache.set(id, { entries });
				return entries;
			}
			function abilityId<Key extends IChampionAbilityKey, Variant extends number = 0>(key: Key, variantIndex: Variant = 0 as Variant) {
				return GameAbilityId.build(AbilityType.champion, id, key, variantIndex);
			}
			if (def.length > 1) {
				const specific = getLoadedChampionSpecific(id);
				if (!specific) {
					return [];
				}
				if (cached?.specific === specific) {
					return cached.entries;
				}
				const entries = normalizeEntries(def(abilityId, specific));
				cache.set(id, { specific, entries });
				return entries;
			}
			if (cached) {
				return cached.entries;
			}
			const entries = normalizeEntries(def(abilityId));
			cache.set(id, { entries });
			return entries;
		},
	};
}

export const CHAMPION_CONFIG_ELS = defineChampionConfigEls({
	TargetDummy: LazyChampionConfigTargetDummy,
	Akali: (id, Akali) => [
		booleanConfigEl(id('passive'), 'isPassiveMSActive', 'MS active (towards/after crossing the ring)'),
		booleanConfigEl(
			id('passive'),
			'passiveSnapshotRange',
			'attack range active (after crossing the ring)',
			false,
			undefined,
			`In game, Akali's passive snapshots the attack range at the moment of crossing the ring, then grants it as bonus (which for example makes ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.rfc))} ${ITEMS_BY_NAME.rfc?.name}'s Sharpshooter apply twice)`,
			{
				effectControlsProps: Akali.passive.extraControls,
			},
		),
		progressConfigEl(id('w'), 'wMSProgress', 'Twilight Shroud move speed (after cast)', Akali.w.derivedMS),
	],
	Akshan: (id, Akshan) => progressConfigEl(id('passive'), 'passiveMSProgress', 'additional shot cancel MS', Akshan.passive.derivedMS, { derivedSymbolSuffix: '' }),
	Ambessa: (id) => booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false),
	Amumu: (id) => booleanConfigEl(id('passive'), 'applyPassive', 'Cursed Touch', true, true, "Used in the basic attack damage results. Abilities' values do not factor it in."),
	Anivia: (id) => booleanConfigEl(id('passive'), 'isEgg', 'is egg', false),
	Aphelios: LazyChampionConfigAphelios,
	Ashe: (id, Ashe) => progressConfigEl(id('passive'), 'frostShot', 'apply Frost Shot on target', Ashe.passive.derivedSlow),
	AurelionSol: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Cosmic Creator stacks'),
	Bard: (id, Bard) => [numberConfigEl(id('passive'), 'passiveStacks', 'Chimes collected'), numberConfigEl(id('passive'), 'chimeMoveSpeed', 'Chime move speed', 0, Bard.passive.maxChimeMS)],
	Belveth: (id) => [numberConfigEl(id('passive'), 'passiveStacks', 'Lavender stacks'), booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false)],
	Chogath: (id) => numberConfigEl(id('r'), 'ultStacks', 'Feast stacks'),
	Corki: (id, Corki) => numberConfigEl(id('e'), 'eStacksOnTarget', 'Gatling Gun stacks on target', 0, Corki.e.maxStacks),
	Darius: (id) => booleanConfigEl(id('passive'), 'isChampionAtMaxBleed', 'is champion at max bleed stacks', false),
	Diana: (id) => booleanConfigEl(id('passive'), 'isPassiveEmpowered', 'empowered Moonsilver Blade', true),
	Draven: (id, Draven) => [
		numberConfigEl(id('passive'), 'passiveStacks', 'League of Draven stacks'),
		progressConfigEl(id('w'), 'wMSProgress', 'Blood Rush MS', Draven.w.derivedMS),
		booleanConfigEl(id('w'), 'applyWAS', 'Blood Rush attack speed', false),
	],
	Ekko: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'is MS active (3 hits)', false),
	Ezreal: (id, Ezreal) => numberConfigEl(id('passive'), 'passiveStacks', 'Spell Force stacks', 0, Ezreal.passive.maxStacks),
	Fiora: (id, Fiora) => [
		progressConfigEl(id('passive'), 'passiveMSProgress', "Duelist's Dance move speed", Fiora.passive.derivedMS),
		booleanConfigEl(id('w'), 'applyW', 'Riposte', true, true, 'Applies only the <attackspeed>attack speed</attackspeed> reduction'),
		booleanConfigEl(id('e'), 'isEActive', 'Bladework'),
	],
	Gangplank: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'is MS active', false),
	Garen: (id) => booleanConfigEl(id('passive'), 'isPassiveActive', 'apply HP regen (not hit recently)', false),
	Graves: (id, Graves) => numberConfigEl(id('e'), 'eStacks', 'True Grit stacks', 0, Graves.e.maxStacks),
	Heimerdinger: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'is MS active (close to turret)', false),
	Irelia: (id, Irelia) => numberConfigEl(id('passive'), 'passiveStacks', 'Ionian Fervor stacks', 0, Irelia.passive.maxStacks),
	Ivern: (id, Ivern) =>
		booleanConfigEl(
			id('w'),
			'applyW',
			'Brushmaker',
			undefined,
			undefined,
			`Tested on patch 26.24. Affected by ${linkedFormattedItemImage('shojin')} but seemed slightly inconsistent when applied to allies. Both ally and Ivern's <b>Focused Will</b> stacks increased the damage, but not twice (damage boost was only applied once).<br> <rules>Additionally, sometimes Ivern's stacks (when ally had none) boosted the damage, other times they didn't. Might have something to do with the moment the bush is placed/entered by an ally</rules>`,
			{ onUpdate: Ivern.w.onComponentUpdateValue },
		),
	Jax: (id, Jax) => numberConfigEl(id('passive'), 'passiveStacks', 'Relentless Assault stacks', 0, Jax.passive.maxStacks),
	Jayce: (id, Jayce) => [
		booleanConfigEl(id('passive'), 'isPassiveMSActive', 'is passive MS active (after form swap)', false),
		progressConfigEl(id('e', 1), 'eMSProgress', 'Acceleration Gate MS', Jayce.e.derivedMS),
		booleanConfigEl(id('r'), 'applyRShred', 'resists shred', true, true),
	],
	Jhin: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'is passive MS active (after crit)', false),
	Jinx: (id, Jinx) => [
		numberConfigEl(id('passive'), 'passiveStacks', 'Get Excited stacks', 0, Jinx.passive.maxStacks),
		progressConfigEl(id('passive'), 'passiveMSProgress', 'Get Excited MS value (needs stacks)', Jinx.passive.derivedMS),
		enumConfigEl(
			id('q'),
			'qBuff',
			'gun buff',
			[
				[Jinx.q.buffOptions.minigun0, 'minigun no stacks'],
				[Jinx.q.buffOptions.minigun1, 'minigun 1'],
				[Jinx.q.buffOptions.minigun2, 'minigun 2'],
				[Jinx.q.buffOptions.minigun3, 'minigun 3'],
				[Jinx.q.buffOptions.fishbones, 'fishbones'],
			],
			{ variantImgIndex: Jinx.q.abilityImgVariantIndex },
		),
	],
	Kayle: (id, Kayle) => numberConfigEl(id('passive'), 'passiveStacks', 'Divine Ascent stacks', 0, Kayle.passive.maxStacks),
	Kaisa: (id, Kaisa) => [
		numberConfigEl(id('passive'), 'passiveStacksOnTarget', 'Plasma stacks on target', 0, Kaisa.passive.maxStacks),
		enumConfigEl(id('e'), 'eBuff', 'Supercharge buff', [
			[Kaisa.e.buffOptions.none, 'none'],
			[Kaisa.e.buffOptions.attackSpeed, 'attack speed'],
			[Kaisa.e.buffOptions.moveSpeed, 'move speed'],
			[Kaisa.e.buffOptions.both, 'move and attack speed'],
		]),
	],
	Kayn: (id, Kayn) => [
		enumConfigEl(
			id('passive'),
			'form',
			'Form',
			Object.entries(Kayn.passive.formOptions).map(([key, value]) => [value, key]),
			{ variantImgIndex: Kayn.passive.abilityImgVariantIndex },
		),
		LazyChampionConfigKayn,
	],
	Kindred: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Marks collected'),
	Khazix: LazyChampionConfigKhaZix,
	Kled: (id, Kled) => [
		booleanConfigEl(id('passive'), 'runningTowardsEnemy', 'running towards enemy (dismounted)', false, undefined, undefined, {
			inactive: Kled.dismountedComponentsInactive,
		}),
		numberConfigEl(id('passive'), 'enemiesNearby', 'enemies nearby (dismounted)', 0, 5, undefined, {
			inactive: Kled.dismountedComponentsInactive,
		}),
	],
	KogMaw: (id, KogMaw) => progressConfigEl(id('passive'), 'passiveMSProgress', 'apply Icathian Surprise MS (dead)', KogMaw.passive.derivedMS),
	LeeSin: (id) => booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false),
	Lissandra: (id) => booleanConfigEl(id('passive'), 'applyZombieSlow', 'zombie slow', true, true),
	Locke: (id) => numberConfigEl(id('r'), 'rStacks', 'Enemies sealed'),
	Lucian: (id) => booleanConfigEl(id('w'), 'isWMSActive', 'Vigilance (attacked W target)'),
	Lulu: (id, Lulu) => [
		booleanConfigEl(id('w'), 'wSnapshotAP', "Lulu's Assistance", true, undefined, undefined, {
			effectControlsProps: Lulu.w.effectControls,
		}),
		booleanConfigEl(id('e'), 'applyE', "Pix's Assistance", true, undefined, undefined, {
			onUpdate: Lulu.e.onComponentUpdateValue,
		}),
		booleanConfigEl(id('r'), 'rSnapshotAP', 'Wild Growth', true, undefined, undefined, {
			effectControlsProps: Lulu.r.effectControls,
		}),
	],
	Malphite: (id) => booleanConfigEl(id('passive'), 'isPassiveActive', 'Granite Shield (used for W calc)'),
	Mel: (id, Mel) =>
		booleanConfigEl(id('w'), 'wSnapshotAP', 'Rebuttal move speed', true, undefined, undefined, {
			effectControlsProps: Mel.w.extraControls,
		}),
	Milio: LazyChampionConfigMilio,
	Mordekaiser: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'active (3 hits)', false),
	Naafiri: (id, Naafiri) => numberConfigEl(id('passive'), 'passiveStacks', 'Packmates', 0, Naafiri.passive.maxStacks),
	Nami: (id, Nami) =>
		progressConfigEl(id('passive'), 'passiveMSProgress', 'Surging Tides move speed', Nami.passive.derivedMS, {
			effectControlsProps: Nami.passive.effectControls,
			derivedSymbolSuffix: '',
		}),
	Nasus: (id, Nasus) => progressConfigEl(id('w'), 'wProgress', 'apply Wither on target', Nasus.w.derivedSlow),
	Neeko: (id, Neeko) =>
		enumConfigEl(id('w'), 'wMSActive', 'move speed', [
			[Neeko.w.msOptions.none, 'none'],
			[Neeko.w.msOptions.thirdHit, '3rd hit'],
			[Neeko.w.msOptions.cloneProjected, 'clone projected'],
		]),
	Nidalee: (id, Nidalee) =>
		enumConfigEl(id('passive'), 'passiveVariantActive', 'passive bonus MS', [
			[Nidalee.passive.shapeshiftOptions.none, 'none'],
			[Nidalee.passive.shapeshiftOptions.justBush, 'in bush'],
			[Nidalee.passive.shapeshiftOptions.towardsChampion, 'towards champions'],
		]),
	Nunu: (id) => booleanConfigEl(id('passive'), 'isPassiveActive', 'Call of the Freljord', true),
	Orianna: (id, Orianna) => [
		numberConfigEl(id('passive'), 'passiveStacksOnTarget', 'Windup stacks on target', 0, Orianna.passive.maxStacks, undefined, {
			tooltip: "in the <i>results table's</i> <b>basic attack</b> section, the damage is calculated for the number of stacks set here",
		}),
		progressConfigEl(id('w'), 'wMSProgress', 'Dissonance field move speed', Orianna.w.derivedMS),
		booleanConfigEl(id('e'), 'applyEResists', 'The Ball (bonus resists)', undefined, undefined, undefined, { onUpdate: Orianna.e.onComponentUpdateValue }),
	],
	Ornn: LazyChampionConfigOrnn,
	Poppy: (id) => booleanConfigEl(id('passive'), 'isPassiveActive', 'Iron Ambassador active', false),
	Rammus: (id) => booleanConfigEl(id('w'), 'defensiveCurl', 'Defensive Curl'),
	Rell: (id, Rell) =>
		numberConfigEl(id('passive'), 'passiveStacksOnTarget', 'Break the Mold stacks on target', 0, Rell.passive.maxStacks, undefined, {
			tooltip: 'the stolen stats will be shown in the results table (needs target)',
		}),
	Rengar: (id, Rengar) => [numberConfigEl(id('passive'), 'passiveStacks', 'Bonetooth Necklace stacks', 0, Rengar.passive.maxStacks), booleanConfigEl(id('passive'), 'isPassiveMSActive', 'MS active (after empowered ability)', false)],
	Rumble: (id) => booleanConfigEl(id('passive'), 'isOverheated', 'overheated', false),
	Samira: (id, Samira) =>
		enumConfigEl(
			id('passive'),
			'passiveStacks',
			'Grade',
			Object.entries(Samira.passive.styleOptions).map(([grade, value]) => [value, value ? grade.toUpperCase() : grade]),
		),
	Sejuani: (id) => booleanConfigEl(id('passive'), 'isPassiveActive', 'Fury of the North active', false),
	Senna: (id) => [
		numberConfigEl(id('passive'), 'passiveStacks', 'Absolution stacks'),
		booleanConfigEl(id('passive'), 'passiveStealTargetMS', "grant % of attacked target's MS", false, undefined, 'the move speed will be shown in the results table (needs target)'),
	],
	Seraphine: (id, Seraphine) => numberConfigEl(id('passive'), 'passiveStacks', 'Notes collected', 0, Seraphine.passive.maxStacks),
	Shyvana: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Scalemail stacks'),
	Sion: (id, Sion) => [
		progressConfigEl(id('q', 1), 'passiveMSProgress', 'Death Surge MS', Sion.passive.bonusMS, {
			inactive: Sion.passive.deathSurgeComponentInactive,
		}),
		numberConfigEl(id('w'), 'wStacks', 'Soul Furnace stacks'),
	],
	Singed: (id, Singed) => [numberConfigEl(id('passive'), 'passiveStacks', 'Slipstream stacks', 0, Singed.passive.maxStacks), booleanConfigEl(id('r'), 'isRActive', 'Insanity Potion')],
	Sivir: (id, Sivir) => progressConfigEl(id('passive'), 'passiveMSProgress', 'Fleet of Foot MS', Sivir.passive.bonusMS, { derivedSymbolSuffix: '' }),
	Smolder: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Dragon Practice stacks'),
	Sona: (id, Sona) => numberConfigEl(id('passive'), 'passiveStacks', 'Accelerando stacks', 0, Sona.passive.maxStacks),
	Soraka: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'moving towards low health ally', false),
	Swain: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Soul Fragments collected'),
	Sylas: (id) => booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false),
	Syndra: (id, Syndra) => numberConfigEl(id('passive'), 'passiveStacks', 'Splinters collected', 0, Syndra.passive.maxStacks),
	Taliyah: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'MS active (next to wall OOC)', false),
	Taric: (id) => booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false),
	Teemo: (id) => booleanConfigEl(id('passive'), 'isPassiveASActive', 'AS active (exiting invisibility)', false),
	Thresh: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Souls collected'),
	Tristana: (id) => booleanConfigEl(id('q'), 'isQActive', 'active', false),
	Trundle: (id) => booleanConfigEl(id('q'), 'isQActive', 'gain AD (chomped something)', false),
	Udyr: (id) => booleanConfigEl(id('passive'), 'hasPassiveStack', 'has stack (from using an ability)', false),
	Varus: (id, Varus) =>
		enumConfigEl(
			id('passive'),
			'passiveVariantActive',
			'buff from enemy',
			Object.entries(Varus.passive.options).map(([key, value]) => [value, key]),
		),
	Vayne: (id) => booleanConfigEl(id('passive'), 'isPassiveMSActive', 'moving towards enemy', false),
	Veigar: (id) => numberConfigEl(id('passive'), 'passiveStacks', 'Phenomenal Evil stacks'),
	Vi: (id) => [booleanConfigEl(id('w'), 'isWASActive', '3 hit attack speed', false), booleanConfigEl(id('w'), 'applyWPen', 'armor reduction', true, true)],
	Viktor: LazyChampionConfigViktor,
	Vladimir: (id) => booleanConfigEl(id('r'), 'applyR', 'Hemoplague', true, true, 'TODO - calculation not implemented yet'),
	Volibear: (id, Volibear) => numberConfigEl(id('passive'), 'passiveStacks', 'Relentless Storm stacks', 0, Volibear.passive.maxStacks),
	XinZhao: (id) => booleanConfigEl(id('e'), 'isEASActive', 'active', false),
	Warwick: (id, Warwick) => [
		enumConfigEl(
			id('w'),
			'wVariantActive',
			'apply Blood Hunt',
			Object.entries(Warwick.w.options).map(([key, value]) => [value, key]),
		),
		booleanConfigEl(id('e'), 'isEActive', 'active', false, undefined, 'TODO not implemented yet'),
	],
	MonkeyKing: (id, MonkeyKing) => numberConfigEl(id('passive'), 'passiveStacks', 'Stone Skin stacks', 0, MonkeyKing.passive.maxStacks),
	Yone: (id, Yone) =>
		enumConfigEl(
			id('passive'),
			'passiveBlade',
			'basic attack blade',
			[
				[Yone.passive.bladeOptions.average, 'average (both)'],
				[Yone.passive.bladeOptions.physical, 'physical (1st AA)'],
				[Yone.passive.bladeOptions.mixed, 'mixed (2nd AA)'],
			],
			{
				tooltip:
					'Controls which blade the <b>Basic Attack</b> results section calculates for. <b>average (both)</b> setting averages the 1st and 2nd attacks damage (multiplying the values by 2 would be the total damage of 2 consecutive attacks)',
			},
		),
	Zeri: (id) => [booleanConfigEl(id('r'), 'rActive', 'active', false), numberConfigEl(id('r'), 'rStacks', 'Overdrive stacks')],
	Zaahen: (id, Zaahen) => numberConfigEl(id('passive'), 'passiveStacks', 'Determination stacks', 0, Zaahen.passive.maxStacks),
});
