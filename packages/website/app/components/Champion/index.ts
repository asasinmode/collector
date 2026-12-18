import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { linkedFormattedItemImage, simpleFormattingGameAbilityImage } from '@lolcalc/core/misc';
import type { TChampionSpecifics } from '@lolcalc/core/specifics/champion';
import { getLoadedChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import { EFFECT_SPECIFICS_OBJECT_ENTRIES } from '@lolcalc/core/specifics/effect';
import { ITEMS_BY_NAME } from '@lolcalc/data/index';
import type { IChampionId } from '@lolcalc/data/types';
import { AbilityType, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import { LazyChampionConfigAphelios, LazyChampionConfigKayn, LazyChampionConfigKhaZix, LazyChampionConfigMilio, LazyChampionConfigOrnn, LazyChampionConfigTargetDummy, LazyChampionConfigViktor } from '#components';
import type { ISpecificComponents } from '~/utils/types';

interface IChampionConfigFactory {
	readonly _buildLazyConfig: () => Component[];
}
type IChampionSpecificComponents = Omit<ISpecificComponents, 'config'> & {
	config?: Component | Component[] | IChampionConfigFactory;
};

function isLazyChampionConfig(config: IChampionSpecificComponents['config']): config is IChampionConfigFactory {
	return Boolean(config && typeof config === 'object' && '_buildLazyConfig' in config);
}

function lazyChampionConfig<Id extends keyof TChampionSpecifics>(id: Id, build: (specific: TChampionSpecifics[Id]) => Component | Component[]): IChampionConfigFactory {
	let cached: Component[] | undefined;
	return {
		_buildLazyConfig() {
			if (!cached) {
				const specific = getLoadedChampionSpecific(id);
				if (!specific) {
					return [];
				}
				const built = build(specific);
				cached = Array.isArray(built) ? built.map((component) => markRaw(component)) : [markRaw(built)];
			}
			return cached;
		},
	};
}

export function getChampionConfigComponents(championId: IChampionId): Component[] {
	const config = CHAMPION_COMPONENTS[championId]?.config;
	if (!config) {
		return [];
	}
	if (isLazyChampionConfig(config)) {
		return config._buildLazyConfig();
	}
	return Array.isArray(config) ? config : [config];
}

export const CHAMPION_COMPONENTS: Partial<Record<IChampionId, IChampionSpecificComponents>> = {
	TargetDummy: {
		config: LazyChampionConfigTargetDummy,
	},
	Akali: {
		config: lazyChampionConfig('Akali', (Akali) => [
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Akali', 'passive', 0), 'isPassiveMSActive', 'MS active (towards/after crossing the ring)'),
			booleanConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Akali', 'passive', 0),
				'passiveSnapshotRange',
				'attack range active (after crossing the ring)',
				false,
				undefined,
				`Under the hood Akali's passive snapshots the attack range at the moment of crossing the ring, then grants it as bonus (which for example makes ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.rfc))} ${ITEMS_BY_NAME.rfc?.name}'s Sharpshooter apply twice)`,
				{
					effectControlsProps: Akali.passive.extraControls,
				},
			),
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Akali', 'w', 0), 'wMSProgress', 'Twilight Shroud move speed (after cast)', Akali.w.derivedMS),
		]),
	},
	Akshan: {
		config: lazyChampionConfig('Akshan', (Akshan) =>
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Akshan', 'passive', 0), 'passiveMSProgress', 'additional shot cancel MS', Akshan.passive.derivedMS, { derivedSymbolSuffix: '' }),
		),
	},
	Ambessa: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Ambessa', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
	},
	Amumu: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Amumu', 'passive', 0), 'applyPassive', 'Cursed Touch', true, true, "Used in the basic attack damage results. Abilities' values do not factor it in."),
	},
	Anivia: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Anivia', 'passive', 0), 'isEgg', 'is egg', false),
	},
	Aphelios: {
		config: LazyChampionConfigAphelios,
	},
	Ashe: {
		config: lazyChampionConfig('Ashe', (Ashe) => progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Ashe', 'passive', 0), 'frostShot', 'apply Frost Shot on target', Ashe.passive.derivedSlow)),
	},
	AurelionSol: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'AurelionSol', 'passive', 0), 'passiveStacks', 'Cosmic Creator stacks'),
	},
	Bard: {
		config: lazyChampionConfig('Bard', (Bard) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Bard', 'passive', 0), 'passiveStacks', 'Chimes collected'),
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Bard', 'passive', 0), 'chimeMoveSpeed', 'Chime move speed', 0, Bard.passive.maxChimeMS),
		]),
	},
	Belveth: {
		config: [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Belveth', 'passive', 0), 'passiveStacks', 'Lavender stacks'),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Belveth', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
		],
	},
	Chogath: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Chogath', 'r', 0), 'ultStacks', 'Feast stacks'),
	},
	Corki: {
		config: lazyChampionConfig('Corki', (Corki) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Corki', 'e', 0), 'eStacksOnTarget', 'Gatling Gun stacks on target', 0, Corki.e.maxStacks)),
	},
	Darius: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Darius', 'passive', 0), 'isChampionAtMaxBleed', 'is champion at max bleed stacks', false),
	},
	Diana: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Diana', 'passive', 0), 'isPassiveEmpowered', 'empowered Moonsilver Blade', true),
	},
	Draven: {
		config: lazyChampionConfig('Draven', (Draven) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Draven', 'passive', 0), 'passiveStacks', 'League of Draven stacks'),
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Draven', 'w', 0), 'wMSProgress', 'Blood Rush MS', Draven.w.derivedMS),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Draven', 'w', 0), 'applyWAS', 'Blood Rush attack speed', false),
		]),
	},
	Ekko: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Ekko', 'passive', 0), 'isPassiveMSActive', 'is MS active (3 hits)', false),
	},
	Ezreal: {
		config: lazyChampionConfig('Ezreal', (Ezreal) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Ezreal', 'passive', 0), 'passiveStacks', 'Spell Force stacks', 0, Ezreal.passive.maxStacks)),
	},
	Fiora: {
		config: lazyChampionConfig('Fiora', (Fiora) => [
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Fiora', 'passive', 0), 'passiveMSProgress', "Duelist's Dance move speed", Fiora.passive.derivedMS),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Fiora', 'w', 0), 'applyW', 'Riposte', true, true, 'Applies only the <attackspeed>attack speed</attackspeed> reduction'),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Fiora', 'e', 0), 'isEActive', 'Bladework'),
		]),
	},
	Gangplank: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Gangplank', 'passive', 0), 'isPassiveMSActive', 'is MS active', false),
	},
	Garen: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Garen', 'passive', 0), 'isPassiveActive', 'apply HP regen (not hit recently)', false),
	},
	Graves: {
		config: lazyChampionConfig('Graves', (Graves) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Graves', 'e', 0), 'eStacks', 'True Grit stacks', 0, Graves.e.maxStacks)),
	},
	Heimerdinger: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Heimerdinger', 'passive', 0), 'isPassiveMSActive', 'is MS active (close to turret)', false),
	},
	Irelia: {
		config: lazyChampionConfig('Irelia', (Irelia) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Irelia', 'passive', 0), 'passiveStacks', 'Ionian Fervor stacks', 0, Irelia.passive.maxStacks)),
	},
	Ivern: {
		config: lazyChampionConfig('Ivern', (Ivern) =>
			booleanConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Ivern', 'w', 0),
				'applyW',
				'Brushmaker',
				undefined,
				undefined,
				`Tested on patch 26.24. Affected by ${linkedFormattedItemImage('shojin')} but seemed slightly inconsistent when applied to allies. Both ally and Ivern's <b>Focused Will</b> stacks increased the damage, but not twice (damage boost was only applied once).<br> <rules>Additionally, sometimes Ivern's stacks (when ally had none) boosted the damage, other times they didn't. Might have something to do with the moment the bush is placed/entered by an ally</rules>`,
				{ onUpdate: Ivern.w.onComponentUpdateValue },
			),
		),
	},
	Jax: {
		config: lazyChampionConfig('Jax', (Jax) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Jax', 'passive', 0), 'passiveStacks', 'Relentless Assault stacks', 0, Jax.passive.maxStacks)),
	},
	Jayce: {
		config: lazyChampionConfig('Jayce', (Jayce) => [
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Jayce', 'passive', 0), 'isPassiveMSActive', 'is passive MS active (after form swap)', false),
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Jayce', 'e', 1), 'eMSProgress', 'Acceleration Gate MS', Jayce.e.derivedMS),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Jayce', 'r', 0), 'applyRShred', 'resists shred', true, true),
		]),
	},
	Jhin: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Jhin', 'passive', 0), 'isPassiveMSActive', 'is passive MS active (after crit)', false),
	},
	Jinx: {
		config: lazyChampionConfig('Jinx', (Jinx) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Jinx', 'passive', 0), 'passiveStacks', 'Get Excited stacks', 0, Jinx.passive.maxStacks),
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Jinx', 'passive', 0), 'passiveMSProgress', 'Get Excited MS value (needs stacks)', Jinx.passive.derivedMS),
			enumConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Jinx', 'q', 0),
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
		]),
	},
	Kayle: {
		config: lazyChampionConfig('Kayle', (Kayle) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Kayle', 'passive', 0), 'passiveStacks', 'Divine Ascent stacks', 0, Kayle.passive.maxStacks)),
	},
	Kaisa: {
		config: lazyChampionConfig('Kaisa', (Kaisa) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Kaisa', 'passive', 0), 'passiveStacksOnTarget', 'Plasma stacks on target', 0, Kaisa.passive.maxStacks),
			enumConfigEl(GameAbilityId.build(AbilityType.champion, 'Kaisa', 'e', 0), 'eBuff', 'Supercharge buff', [
				[Kaisa.e.buffOptions.none, 'none'],
				[Kaisa.e.buffOptions.attackSpeed, 'attack speed'],
				[Kaisa.e.buffOptions.moveSpeed, 'move speed'],
				[Kaisa.e.buffOptions.both, 'move and attack speed'],
			]),
		]),
	},
	Kayn: {
		config: lazyChampionConfig('Kayn', (Kayn) => [
			enumConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Kayn', 'passive', 0),
				'form',
				'Form',
				Object.entries(Kayn.passive.formOptions).map(([key, value]) => [value, key]),
				{ variantImgIndex: Kayn.passive.abilityImgVariantIndex },
			),
			LazyChampionConfigKayn,
		]),
	},
	Kindred: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Kindred', 'passive', 0), 'passiveStacks', 'Marks collected'),
	},
	Khazix: {
		config: LazyChampionConfigKhaZix,
	},
	Kled: {
		config: lazyChampionConfig('Kled', (Kled) => [
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Kled', 'passive', 0), 'runningTowardsEnemy', 'running towards enemy (dismounted)', false, undefined, undefined, {
				inactive: Kled.dismountedComponentsInactive,
			}),
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Kled', 'passive', 0), 'enemiesNearby', 'enemies nearby (dismounted)', 0, 5, undefined, {
				inactive: Kled.dismountedComponentsInactive,
			}),
		]),
	},
	KogMaw: {
		config: lazyChampionConfig('KogMaw', (KogMaw) => progressConfigEl(GameAbilityId.build(AbilityType.champion, 'KogMaw', 'passive', 0), 'passiveMSProgress', 'apply Icathian Surprise MS (dead)', KogMaw.passive.derivedMS)),
	},
	LeeSin: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'LeeSin', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
	},
	Lissandra: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Lissandra', 'passive', 0), 'applyZombieSlow', 'zombie slow', true, true),
	},
	Locke: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Locke', 'r', 0), 'rStacks', 'Enemies sealed'),
	},
	Lucian: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Lucian', 'w', 0), 'isWMSActive', 'Vigilance (attacked W target)'),
	},
	Lulu: {
		config: lazyChampionConfig('Lulu', (Lulu) => [
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Lulu', 'w', 0), 'wSnapshotAP', "Lulu's Assistance", true, undefined, undefined, {
				effectControlsProps: Lulu.w.effectControls,
			}),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Lulu', 'e', 0), 'applyE', "Pix's Assistance", true, undefined, undefined, {
				onUpdate: Lulu.e.onComponentUpdateValue,
			}),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Lulu', 'r', 0), 'rSnapshotAP', 'Wild Growth', true, undefined, undefined, {
				effectControlsProps: Lulu.r.effectControls,
			}),
		]),
	},
	Malphite: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Malphite', 'passive', 0), 'isPassiveActive', 'Granite Shield (used for W calc)'),
	},
	Mel: {
		config: lazyChampionConfig('Mel', (Mel) =>
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Mel', 'w', 0), 'wSnapshotAP', 'Rebuttal move speed', true, undefined, undefined, {
				effectControlsProps: Mel.w.extraControls,
			}),
		),
	},
	Milio: {
		config: LazyChampionConfigMilio,
	},
	Mordekaiser: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Mordekaiser', 'passive', 0), 'isPassiveMSActive', 'active (3 hits)', false),
	},
	Naafiri: {
		config: lazyChampionConfig('Naafiri', (Naafiri) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Naafiri', 'passive', 0), 'passiveStacks', 'Packmates', 0, Naafiri.passive.maxStacks)),
	},
	Nami: {
		config: lazyChampionConfig('Nami', (Nami) =>
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Nami', 'passive', 0), 'passiveMSProgress', 'Surging Tides move speed', Nami.passive.derivedMS, {
				effectControlsProps: Nami.passive.effectControls,
				derivedSymbolSuffix: '',
			}),
		),
	},
	Nasus: {
		config: lazyChampionConfig('Nasus', (Nasus) => progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Nasus', 'w', 0), 'wProgress', 'apply Wither on target', Nasus.w.derivedSlow)),
	},
	Neeko: {
		config: lazyChampionConfig('Neeko', (Neeko) =>
			enumConfigEl(GameAbilityId.build(AbilityType.champion, 'Neeko', 'w', 0), 'wMSActive', 'move speed', [
				[Neeko.w.msOptions.none, 'none'],
				[Neeko.w.msOptions.thirdHit, '3rd hit'],
				[Neeko.w.msOptions.cloneProjected, 'clone projected'],
			]),
		),
	},
	Nidalee: {
		config: lazyChampionConfig('Nidalee', (Nidalee) =>
			enumConfigEl(GameAbilityId.build(AbilityType.champion, 'Nidalee', 'passive', 0), 'passiveVariantActive', 'passive bonus MS', [
				[Nidalee.passive.shapeshiftOptions.none, 'none'],
				[Nidalee.passive.shapeshiftOptions.justBush, 'in bush'],
				[Nidalee.passive.shapeshiftOptions.towardsChampion, 'towards champions'],
			]),
		),
	},
	Nunu: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Nunu', 'passive', 0), 'isPassiveActive', 'Call of the Freljord', true),
	},
	Orianna: {
		config: lazyChampionConfig('Orianna', (Orianna) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Orianna', 'passive', 0), 'passiveStacksOnTarget', 'Windup stacks on target', 0, Orianna.passive.maxStacks, undefined, {
				tooltip: "in the <i>results table's</i> <b>basic attack</b> section, the damage is calculated for the number of stacks set here",
			}),
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Orianna', 'w', 0), 'wMSProgress', 'Dissonance field move speed', Orianna.w.derivedMS),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Orianna', 'e', 0), 'applyEResists', 'The Ball (bonus resists)', undefined, undefined, undefined, { onUpdate: Orianna.e.onComponentUpdateValue }),
		]),
	},
	Ornn: {
		config: LazyChampionConfigOrnn,
	},
	Poppy: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Poppy', 'passive', 0), 'isPassiveActive', 'Iron Ambassador active', false),
	},
	Rammus: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Rammus', 'w', 0), 'defensiveCurl', 'Defensive Curl'),
	},
	Rell: {
		config: lazyChampionConfig('Rell', (Rell) =>
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Rell', 'passive', 0), 'passiveStacksOnTarget', 'Break the Mold stacks on target', 0, Rell.passive.maxStacks, undefined, {
				tooltip: 'the stolen stats will be shown in the results table (needs target)',
			}),
		),
	},
	Rengar: {
		config: lazyChampionConfig('Rengar', (Rengar) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Rengar', 'passive', 0), 'passiveStacks', 'Bonetooth Necklace stacks', 0, Rengar.passive.maxStacks),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Rengar', 'passive', 0), 'isPassiveMSActive', 'MS active (after empowered ability)', false),
		]),
	},
	Rumble: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Rumble', 'passive', 0), 'isOverheated', 'overheated', false),
	},
	Samira: {
		config: lazyChampionConfig('Samira', (Samira) =>
			enumConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Samira', 'passive', 0),
				'passiveStacks',
				'Grade',
				Object.entries(Samira.passive.styleOptions).map(([grade, value]) => [value, value ? grade.toUpperCase() : grade]),
			),
		),
	},
	Sejuani: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Sejuani', 'passive', 0), 'isPassiveActive', 'Fury of the North active', false),
	},
	Senna: {
		config: [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Senna', 'passive', 0), 'passiveStacks', 'Absolution stacks'),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Senna', 'passive', 0), 'passiveStealTargetMS', "grant % of attacked target's MS", false, undefined, 'the move speed will be shown in the results table (needs target)'),
		],
	},
	Seraphine: {
		config: lazyChampionConfig('Seraphine', (Seraphine) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Seraphine', 'passive', 0), 'passiveStacks', 'Notes collected', 0, Seraphine.passive.maxStacks)),
	},
	Shyvana: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Shyvana', 'passive', 0), 'passiveStacks', 'Scalemail stacks'),
	},
	Sion: {
		config: lazyChampionConfig('Sion', (Sion) => [
			progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Sion', 'q', 1), 'passiveMSProgress', 'Death Surge MS', Sion.passive.bonusMS, {
				inactive: Sion.passive.deathSurgeComponentInactive,
			}),
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Sion', 'w', 0), 'wStacks', 'Soul Furnace stacks'),
		]),
	},
	Singed: {
		config: lazyChampionConfig('Singed', (Singed) => [
			numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Singed', 'passive', 0), 'passiveStacks', 'Slipstream stacks', 0, Singed.passive.maxStacks),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Singed', 'r', 0), 'isRActive', 'Insanity Potion'),
		]),
	},
	Sivir: {
		config: lazyChampionConfig('Sivir', (Sivir) => progressConfigEl(GameAbilityId.build(AbilityType.champion, 'Sivir', 'passive', 0), 'passiveMSProgress', 'Fleet of Foot MS', Sivir.passive.bonusMS, { derivedSymbolSuffix: '' })),
	},
	Smolder: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Smolder', 'passive', 0), 'passiveStacks', 'Dragon Practice stacks'),
	},
	Sona: {
		config: lazyChampionConfig('Sona', (Sona) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Sona', 'passive', 0), 'passiveStacks', 'Accelerando stacks', 0, Sona.passive.maxStacks)),
	},
	Soraka: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Soraka', 'passive', 0), 'isPassiveMSActive', 'moving towards low health ally', false),
	},
	Swain: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Swain', 'passive', 0), 'passiveStacks', 'Soul Fragments collected'),
	},
	Sylas: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Sylas', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
	},
	Syndra: {
		config: lazyChampionConfig('Syndra', (Syndra) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Syndra', 'passive', 0), 'passiveStacks', 'Splinters collected', 0, Syndra.passive.maxStacks)),
	},
	Taliyah: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Taliyah', 'passive', 0), 'isPassiveMSActive', 'MS active (next to wall OOC)', false),
	},
	Taric: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Taric', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
	},
	Teemo: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Teemo', 'passive', 0), 'isPassiveASActive', 'AS active (exiting invisibility)', false),
	},
	Thresh: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Thresh', 'passive', 0), 'passiveStacks', 'Souls collected'),
	},
	Tristana: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Tristana', 'q', 0), 'isQActive', 'active', false),
	},
	Trundle: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Trundle', 'q', 0), 'isQActive', 'gain AD (chomped something)', false),
	},
	Udyr: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Udyr', 'passive', 0), 'hasPassiveStack', 'has stack (from using an ability)', false),
	},
	Varus: {
		config: lazyChampionConfig('Varus', (Varus) =>
			enumConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Varus', 'passive', 0),
				'passiveVariantActive',
				'buff from enemy',
				Object.entries(Varus.passive.options).map(([key, value]) => [value, key]),
			),
		),
	},
	Vayne: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Vayne', 'passive', 0), 'isPassiveMSActive', 'moving towards enemy', false),
	},
	Veigar: {
		config: numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Veigar', 'passive', 0), 'passiveStacks', 'Phenomenal Evil stacks'),
	},
	Vi: {
		config: [
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Vi', 'w', 0), 'isWASActive', '3 hit attack speed', false),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Vi', 'w', 0), 'applyWPen', 'armor reduction', true, true),
		],
	},
	Viktor: {
		config: LazyChampionConfigViktor,
	},
	Vladimir: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Vladimir', 'r', 0), 'applyR', 'Hemoplague', true, true, 'TODO - calculation not implemented yet'),
	},
	Volibear: {
		config: lazyChampionConfig('Volibear', (Volibear) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Volibear', 'passive', 0), 'passiveStacks', 'Relentless Storm stacks', 0, Volibear.passive.maxStacks)),
	},
	XinZhao: {
		config: booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'XinZhao', 'e', 0), 'isEASActive', 'active', false),
	},
	Warwick: {
		config: lazyChampionConfig('Warwick', (Warwick) => [
			enumConfigEl(
				GameAbilityId.build(AbilityType.champion, 'Warwick', 'w', 0),
				'wVariantActive',
				'apply Blood Hunt',
				Object.entries(Warwick.w.options).map(([key, value]) => [value, key]),
			),
			booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Warwick', 'e', 0), 'isEActive', 'active', false, undefined, 'TODO not implemented yet'),
		]),
	},
	MonkeyKing: {
		config: lazyChampionConfig('MonkeyKing', (MonkeyKing) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'MonkeyKing', 'passive', 0), 'passiveStacks', 'Stone Skin stacks', 0, MonkeyKing.passive.maxStacks)),
	},
	Zeri: {
		config: [booleanConfigEl(GameAbilityId.build(AbilityType.champion, 'Zeri', 'r', 0), 'rActive', 'active', false), numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Zeri', 'r', 0), 'rStacks', 'Overdrive stacks')],
	},
	Zaahen: {
		config: lazyChampionConfig('Zaahen', (Zaahen) => numberConfigEl(GameAbilityId.build(AbilityType.champion, 'Zaahen', 'passive', 0), 'passiveStacks', 'Determination stacks', 0, Zaahen.passive.maxStacks)),
	},
};

for (const [effectObjectName, effectSpecific] of EFFECT_SPECIFICS_OBJECT_ENTRIES) {
	if (effectSpecific.sourceAbility.type === AbilityType.champion) {
		const abilityId = GameAbilityId.build(AbilityType.effect, effectObjectName);
		const { label, minValue = 0, maxValue = 1, enumOptions, deriveProgressValue } = effectSpecific;

		CHAMPION_COMPONENTS[effectSpecific.sourceAbility.id] ??= {};
		CHAMPION_COMPONENTS[effectSpecific.sourceAbility.id]!.effects ??= {};
		CHAMPION_COMPONENTS[effectSpecific.sourceAbility.id]!.effects![effectObjectName] = enumOptions
			? enumConfigEl(
					abilityId,
					0,
					label,
					Object.entries(enumOptions).map(([key, value]) => [value, key]),
					{
						selectEffectSourceProps: effectSpecific.sourceControls,
						onUpdate: effectSpecific.onValueUpdate,
					},
				)
			: deriveProgressValue
				? progressConfigEl(abilityId, 0, label, deriveProgressValue, {
						selectEffectSourceProps: effectSpecific.sourceControls,
						effectControlsProps: effectSpecific.effectControls,
						derivedSymbolSuffix: effectSpecific.progressComponentSymbol,
						onUpdate: effectSpecific.onValueUpdate,
					})
				: maxValue !== 1
					? numberConfigEl(abilityId, 0, label, minValue, maxValue, undefined, {
							effectControlsProps: effectSpecific.effectControls,
							selectEffectSourceProps: effectSpecific.sourceControls,
						})
					: booleanConfigEl(abilityId, 0, label, false, undefined, effectSpecific.componentTooltip, {
							onUpdate: effectSpecific.onValueUpdate,
							effectControlsProps: effectSpecific.effectControls,
							selectEffectSourceProps: effectSpecific.sourceControls,
						});
	}
}

for (const key in CHAMPION_COMPONENTS) {
	const { config, effects } = CHAMPION_COMPONENTS[key as keyof typeof CHAMPION_COMPONENTS]!;
	if (config && !isLazyChampionConfig(config)) {
		Array.isArray(config) ? config.forEach((component) => markRaw(component)) : markRaw(config);
	}
	for (const key in effects) {
		markRaw(effects[key]!);
	}
}
