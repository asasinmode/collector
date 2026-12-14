<script setup vapor lang="ts">
import { isMasterworkSlot } from '@lolcalc/core/calculate/championStats';
import { calculateResistPercentageReduction } from '@lolcalc/core/calculate/damage';
import type { DamageSource, IComputedAppliedEffect } from '@lolcalc/core/DamageSource';
import { formatChampionStatValue } from '@lolcalc/core/DamageSource';
import type { IChampionAbilityId, IDragonAbilityId, IGameAbilityId } from '@lolcalc/core/GameAbilityId';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { replaceGameIcons } from '@lolcalc/core/misc';
import { cooldownReductionPercentageFromHaste } from '@lolcalc/core/specifics/champion/shared';
import { IMPLEMENTED_CHAMPION_IDS } from '@lolcalc/core/specifics/championLoader';
import type { IHypotheticalMiscSpecifics } from '@lolcalc/core/specifics/misc';
import { MISC_SPECIFICS } from '@lolcalc/core/specifics/misc';
import { replaceGameVariables } from '@lolcalc/core/variables/game';
import { replaceStringtableVariables } from '@lolcalc/core/variables/stringtable';
import type { TUi } from '@lolcalc/data';
import { ALL_DRAGON_NAMES, CHAMPION_IMAGES, ICON_GOLD, ICON_RUNE_SRC, imgUrl, MISC, PATCH_VERSION, RUNE_SLOT_NAME_TO_NUMBER, RUNES, TEXT, textureBgImageAttrs, UI } from '@lolcalc/data';
import { SHAPESHIFTING_CHAMPION_IDS } from '@lolcalc/data/meta';
import type { IChampionId, IDragonName, IItem, IRunePathName, IRuneShardSlotName, IRuneSlotName } from '@lolcalc/data/types';
import type { IChampionAbilityKey, IChampionStatName, INonPassiveAbilityKey } from '@lolcalc/shared';
import { AbilityType, ALL_CHAMPION_ABILITY_KEYS, CHAMPION_STAT_META } from '@lolcalc/shared';
import type { IChampionRole } from '@lolcalc/shared/types';
import { roundNumber } from '@lolcalc/shared/utils.ts';
import { toValue } from 'vue';
import type { IScoreboardItemChampionAbilityTooltipShowData } from '@/utils/types';
import { getChampionConfigComponents } from '~/components/Champion';
import { DRAGON_COMPONENTS } from '~/components/Dragon';
import { ITEM_COMPONENTS } from '~/components/Item';
import { LoadingConfigEl } from '~/utils/component';
import { gameImageAttrs } from '~/utils/image';
import { tutorialEvent } from '~/utils/tutorial';

const props = defineProps<{
	index: number;
	value: DamageSource;
	/** side of the scoreboard it's on, left (damage sources) by default */
	isRight?: boolean;
	canRemove?: boolean;
	canMoveDown?: boolean;
	/** if `true` and is first item, will be expanded */
	expandOnMounted?: boolean;
}>();

const emit = defineEmits<{
	clear: [];
	remove: [];
	duplicate: [shift: boolean];
	changeGroup: [alt: boolean];
	move: [toIndex: number, alt: boolean];
	dragstart: [event: DragEvent, isDuplicate: boolean];
	itemListDragenter: [event: DragEvent];
	itemListDragover: [event: DragEvent];
	itemListDragleave: [event: DragEvent];
	itemListDrop: [event: DragEvent, slotIndex: number | undefined];
	itemDragstart: [event: DragEvent, slotIndex: number];
	mounted: [];
	roleQuestFocused: [];
	dragonsFocused: [];
}>();

const enableRunePaths = useEnableRunePaths();
const highlightedDamageSources = useHighlightedDamageSources();
const { championImage, abilityImage, abilityImageSize, championImageSize } = CHAMPION_IMAGES;
const { vSemver, vMinor } = PATCH_VERSION;
const { selectChampion } = useChampSelect();
const { selectRunes } = useRuneSelect();
const { selectItems } = useItemShop();
const { selectEffects } = useEffectsDialog();
const { openDebugDialog } = useDamageSourceDebug();
const globalKeyModifiers = useGlobalKeyModifiers();
const { isTooltipExpanded } = useTooltipState();

const el = useTemplateRef('el');

const group = computed(() => (props.isRight ? 'targets' : 'sources'));
const otherGroup = computed(() => (props.isRight ? 'sources' : 'targets'));

const idSuffix = computed(() => `${group.value}-${props.index}`);

const imageSizes = computed(() => {
	let champion = 128;
	let ability = 64;

	if (props.value.champion.value?.id) {
		champion = championImageSize(props.value.champion.value.id);
		ability = abilityImageSize(props.value.champion.value.id);
	}

	return { champion, ability };
});

const computedChampionImage = computed(() => (props.value.listedChampion.value ? championImage(props.value.listedChampion.value.image, props.value.listedChampion.value.id) : ''));

const computedAbilityImages = computed(() => {
	return (
		props.value.champion.value
			? Object.fromEntries(
					ALL_CHAMPION_ABILITY_KEYS.map((abilityKey) => [abilityKey, abilityImage(props.value.computed.abilities.value[abilityKey][props.value.abilityVariantsIndexes.value[abilityKey]]!.image, props.value.champion.value!.id, group.value)]),
				)
			: {}
	) as Partial<Record<IChampionAbilityKey, string>>;
});

const championNotImplemented = computed(() => props.value.listedChampion.value && !IMPLEMENTED_CHAMPION_IDS.includes(props.value.listedChampion.value.id));

const runePathPrimary = computed(() => {
	const { primary, primarySlots } = props.value.runes.value.paths;
	if (primarySlots[0]) {
		const { icon } = RUNES.paths[primary].slots[0]![primarySlots[0]]!;
		const { name } = TEXT.runes.slots[primarySlots[0]!]!;
		const { name: pathName } = TEXT.runes.paths[primary]!;
		return {
			icon: `https://raw.communitydragon.org/${vMinor}/game/${icon}`,
			name,
			pathName,
		};
	}
	return undefined;
});

const runePathSecondary = computed(() => {
	const { secondary } = props.value.runes.value.paths;
	if (secondary) {
		const { iconColor } = RUNES.paths[secondary]!;
		const { name } = TEXT.runes.paths[secondary]!;
		return {
			icon: `https://raw.communitydragon.org/${vMinor}/plugins/rcp-fe-lol-collections/global/default/perks/images/${name.toLowerCase()}/${name.toLowerCase()}_icon.svg`,
			iconColor,
			name,
		};
	}
	return undefined;
});

const areRunesInvalid = computed(() => (enableRunePaths.value ? props.value.runesInvalid.value : props.value.runeShardsInvalid.value));

const isFirstAndOnly = computed(() => props.index === 0 && !props.canMoveDown);

function emitClear() {
	secondStepRemove();
}

function emitRemove() {
	if (globalKeyModifiers.value.shift) {
		emit('clear');
	} else {
		secondStepRemove();
	}
}

const undoRemoveButton = useTemplateRef('undoRemoveButton');

function secondStepRemove() {
	if (props.value.anythingFilled.value) {
		undoRemoveButton.value!.style.display = 'grid';
		(undoRemoveButton.value!.nextElementSibling as HTMLElement).style.display = 'block';
		const currentScroll = document.documentElement.scrollTop;
		undoRemoveButton.value!.focus({ preventScroll: true });
		document.documentElement.scrollTop = currentScroll;
		undoRemoveButton.value!.addEventListener('focusout', removeAndFocusNext);
		el.value!.addEventListener('mouseleave', removeAndFocusNext);
	} else {
		removeAndFocusNext();
	}
}

function undoRemove() {
	el.value!.removeEventListener('mouseleave', removeAndFocusNext);
	undoRemoveButton.value!.removeEventListener('focusout', removeAndFocusNext);
	undoRemoveButton.value!.style.display = 'none';
	(undoRemoveButton.value!.nextElementSibling as HTMLElement).style.display = 'none';
	(undoRemoveButton.value!.nextElementSibling as HTMLButtonElement)?.focus();
	manipulateValue.value = 'undefined';
}

function removeAndFocusNext(event?: FocusEvent) {
	/* on ios firefox 161.0 for some reason when the restore btn is clicked, the relatedTarget is null and this fires before `undoRemove` so the restore button did nothing and deleted the item anyway */
	if (!el.value || (event && (!event?.relatedTarget || event.relatedTarget === undoRemoveButton.value))) {
		return;
	}
	const nextElement = el.value!.nextElementSibling;
	if (isFirstAndOnly.value) {
		emit('clear');
		undoRemoveButton.value!.style.display = 'none';
		(undoRemoveButton.value!.nextElementSibling as HTMLElement).style.display = 'none';
		el.value!.removeEventListener('mouseleave', removeAndFocusNext);
		undoRemoveButton.value!.removeEventListener('focusout', removeAndFocusNext);
	} else {
		emit('remove');
	}
	nextTick(() => {
		nextElement?.querySelector('button')?.focus();
	});
}

const removeButtonAttrs = computed(() =>
	isFirstAndOnly.value
		? {
				title: 'clear',
				disabled: !props.value.anythingFilled.value,
				emit: emitClear,
			}
		: {
				title: 'remove',
				subtext: 'shift+click to clear',
				disabled: !props.canRemove,
				emit: emitRemove,
			},
);

const detailsContainer = useTemplateRef('details');
const isExpanded = ref(false);

/** `source` is `false` when button, `true` when double clicked. `undefined` when from anywhere else */
function toggleExpanded(fromDblclick?: boolean) {
	if (detailsContainer.value!.getAttribute('open') === null) {
		detailsContainer.value!.setAttribute('open', '');
	} else {
		detailsContainer.value!.removeAttribute('open');
	}
	fromDblclick !== undefined && tutorialEvent(fromDblclick ? 'scoreboardItemDblclickToggled' : 'scoreboardItemButtonToggled', { damageSource: props.value.id });
}

onMounted(() => {
	(props.expandOnMounted || !(props.index || props.canMoveDown)) && toggleExpanded();
	isExpanded.value = detailsContainer.value?.getAttribute('open') !== null;
	emit('mounted');
});

function onDetailsToggle(event: ToggleEvent) {
	isExpanded.value = event.newState === 'open';
	if (isExpanded.value) {
		tutorialEvent('scoreboardItemExpanded', {}, [props.value.listedChampion.value?.id, props.value]);
	} else {
		tutorialEvent('scoreboardItemCollapsed', { damageSource: undefined });
	}
}

const headerEl = useTemplateRef('header');
const effectsEl = useTemplateRef('effects');
const effectsListEl = useTemplateRef('effectsList');
const abiltiesEl = useTemplateRef('abilities');
const healthAbilityResourceEl = useTemplateRef('healthAbilityResource');
const roleQuestEl = useTemplateRef('roleQuest');
const dragonsEl = useTemplateRef('dragons');
const configEls = useTemplateRef('configEls');

function doubleClickToggle(event: MouseEvent) {
	if ([event.currentTarget, headerEl.value, detailsContainer.value, effectsEl.value, effectsListEl.value, abiltiesEl.value, healthAbilityResourceEl.value, roleQuestEl.value, dragonsEl.value, configEls.value].includes(event.target)) {
		toggleExpanded(true);
		event.preventDefault();
	}
}

const { addItemTooltipViewListeners, removeItemTooltipViewListeners } = useItemHoverTooltipView('Inventory');
const itemHoverTooltip = useTemplateRef('itemHoverTooltip');
const hoveredItemIndex = ref<number>();
const itemTooltipFromConfig = ref(false);

const {
	bind: bindItemTooltip,
	show: showItemTooltip,
	hide: hideItemTooltip,
} = useHoverTooltip<{ index: number; fromConfig?: boolean }>({
	el: itemHoverTooltip,
	beforeShow: ({ index }) => !!props.value.items.value[index],
	onShow({ index, fromConfig = false }) {
		hoveredItemIndex.value = index;
		itemTooltipFromConfig.value = fromConfig;
		addItemTooltipViewListeners();
	},
	onHide: removeItemTooltipViewListeners,
});

function removeItem(event: MouseEvent, index: number) {
	if (props.value.items.value[index]) {
		event.preventDefault();
		props.value.removeItem(index);
		if (props.value.items.value[index]) {
			showItemTooltip(event, { index });
		} else {
			hideItemTooltip();
		}
		nextTick(() => tutorialEvent('scoreboardItemsInteracted', { damageSource: props.value.id }));
	}
}

function startItemDrag(event: DragEvent, index: number) {
	itemHoverTooltip.value?.hidePopover();
	tutorialEvent('scoreboardItemsInteracted', { damageSource: props.value.id });
	emit('itemDragstart', event, index);
}

const championConfigEls = computed<Component[]>((): Component[] => {
	if (props.value.champion.value) {
		return getChampionConfigComponents(props.value.champion.value.id as IChampionId);
	}
	return [];
});

type IDragonComponent = [Component, IDragonAbilityId, abilityComponentIndex: number];
const dragonConfigEls = computed<IDragonComponent[]>((): IDragonComponent[] => {
	const components: IDragonComponent[] = [];
	for (const stack of new Set(props.value.dragonStacks.value)) {
		const stackComponents = stack && DRAGON_COMPONENTS[stack]?.stack?.config;
		if (stackComponents) {
			const abilityId = GameAbilityId.build(AbilityType.dragon, stack, 'stack');
			if (Array.isArray(stackComponents)) {
				for (let i = 0; i < stackComponents.length; i++) {
					components.push([stackComponents[i]!, abilityId, i]);
				}
			} else {
				components.push([stackComponents, abilityId, 0]);
			}
		}
	}
	if (props.value.dragonSoul.value) {
		const soulComponents = DRAGON_COMPONENTS[props.value.dragonSoul.value]?.soul?.config;
		if (soulComponents) {
			const abilityId = GameAbilityId.build(AbilityType.dragon, props.value.dragonSoul.value, 'soul');
			if (Array.isArray(soulComponents)) {
				for (let i = 0; i < soulComponents.length; i++) {
					components.push([soulComponents[i]!, abilityId, i]);
				}
			} else {
				components.push([soulComponents, abilityId, 0]);
			}
		}
	}
	return components;
});

type IItemComponent = [is: Component, itemId: string, itemIndex: number, itemComponentIndex: number];
const itemConfgEls = computed<IItemComponent[]>(() =>
	props.value.items.value.flatMap((item, index): IItemComponent[] => {
		const component = item && ITEM_COMPONENTS[item.id]?.config;
		if (component) {
			const components = Array.isArray(component) ? component : [component];
			return components.map((c, i) => [c, item.id, index, i]);
		}
		return [];
	}),
);

const hoveredRune = shallowRef<IChampionRune>();
const hoveredRuneTooltip = useTemplateRef('championRuneTooltip');

const { bind: bindRuneTooltipAttrs } = useHoverTooltip<IChampionRune | undefined>({
	el: hoveredRuneTooltip,
	beforeShow(rune) {
		return !!rune;
	},
	onShow(rune) {
		hoveredRune.value = rune!;
	},
});

interface IChampionRune {
	name: string;
	description: string;
	anyUnknownVariables?: number;
	icon: string;
	iconDimensions: 256 | 80 | 64;
}

const championRunes = computed<(IChampionRune | undefined)[]>(() => {
	const {
		paths: { primary, primarySlots, secondary, secondarySlots },
		shards,
	} = props.value.runes.value;

	let shardAnyUnknown = 0;
	const shardDescriptions = Object.entries(shards).map(([shardSlot, shardValue]) => {
		if (!shardValue) {
			return 'unset';
		}

		const rune = (RUNES.shards[shardSlot as IRuneShardSlotName] as any)[shardValue as string];

		const { replaced: stringtableVariableReplaced, unknownStringtableVariables: unknownSV } = replaceStringtableVariables(
			TEXT.runes.shards.slotValues[shardValue as string]!.tooltipStats,
			TEXT.stringtable,
			props.value?.computed.variables.value.runes.shards[shardSlot as IRuneShardSlotName],
		);

		const { replaced, unknownVariables: unknownV } = replaceGameVariables(stringtableVariableReplaced, 'rune', {
			rune,
			damageSource: props.value,
			dynamicVariables: props.value?.computed.variables.value.runes.shards[shardSlot as IRuneShardSlotName],
		});

		shardAnyUnknown ||= unknownSV.size || unknownV.length;

		return replaced;
	});

	return Array.from({ length: 4 }, (_, i) => primarySlots[i] && getRuneText(primarySlots[i], i, primary, true))
		.concat(Array.from({ length: 2 }, (_, i) => secondary && secondarySlots[i] && getRuneText(secondarySlots[i], i, secondary, false)))
		.concat([
			{
				name: 'Rune shards',
				description: shardDescriptions.join('<br>'),
				anyUnknownVariables: shardAnyUnknown,
				icon: ICON_RUNE_SRC,
				iconDimensions: 80,
			},
		]);
});

function getRuneText(slotName: IRuneSlotName, slotNumber: number, path: IRunePathName, isPrimary: boolean): IChampionRune {
	const rune = RUNES.paths[path].slots[isPrimary ? slotNumber : RUNE_SLOT_NAME_TO_NUMBER[slotName]!]![slotName]!;
	const { name, tooltipStats } = TEXT.runes.slots[slotName]!;

	const icon = `https://raw.communitydragon.org/${vMinor}/game/${rune.icon}`;

	const { replaced: stringtableVariableReplaced, unknownStringtableVariables: unknownSV } = replaceStringtableVariables(tooltipStats, TEXT.stringtable);

	const { replaced, unknownVariables: unknownV } = replaceGameVariables(stringtableVariableReplaced, 'rune', { rune, damageSource: props.value });

	return {
		name,
		description: replaceGameIcons(replaced),
		anyUnknownVariables: unknownSV.size || unknownV.length,
		icon,
		iconDimensions: slotNumber === 0 && isPrimary ? 256 : 64,
	};
}

const hoveredStat = shallowRef<IChampionStat>();
const hoveredStatTooltip = useTemplateRef('championStatTooltip');

const { bind: bindChampionStatTooltipAttrs } = useHoverTooltip<IChampionStat>({
	el: hoveredStatTooltip,
	onShow(stat) {
		hoveredStat.value = stat;
	},
});

interface IChampionStat {
	name: string;
	iconTextureKey: keyof TUi['playerStats'];
	description: string;
	values: {
		stat: IChampionStatName;
		/** if not present, `CHAMPION_STAT_META[stat].name` will be used */
		name?: string;
		base?: number;
		rawBonus: number;
		bonus: number;
		valueSuffix?: string;
	}[];
	displayedValue: string;
	hasBonus: number | boolean;
	bottomText?: string;
}

const minorStats = computed<IChampionStat[]>(() => {
	const minorStats = [
		{
			name: 'Health | Resource Regeneration',
			description:
				'The amount of <scalehealth>Health</scalehealth> you regenerate over 5 seconds.<br/><br/>The amount of Ability resource you regenerate over 5 seconds (usually <scalemana>Mana</scalemana> or <scaleenergy>Energy</scaleenergy>).',
			iconTextureKey: 'healthResourceRegen',
			values: [
				{
					stat: 'hpRegen',
					name: 'Health Regen',
				},
				{
					stat: 'manaRegen',
					name: 'Resource Regen',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.healShieldPower.name,
			description: 'Increases the effectiveness of <healing>Heals</healing> and <shields>Shields</shields>.',
			iconTextureKey: 'healShieldPower',
			values: [
				{
					stat: 'healShieldPower',
				},
			],
		},
		{
			name: 'Lethality | Armor Penetration',
			description:
				"Ignores an amount of your target's <scalearmor>Armor</scalearmor> when applying <physicaldamage>physical damage</physicaldamage>.<br><br><scalelethality>Lethality</scalelethality> ignores a flat amount, <scalelethality>Armor Penetration</scalelethality> ignores a percentage amount",
			iconTextureKey: 'armorPen',
			values: [
				{
					stat: 'lethality',
				},
				{
					name: 'Armor Penetration',
					stat: 'percentArmorPen',
				},
			],
		},
		{
			name: 'Magic Penetration',
			description: "Ignores an amount of your target's <scalemr>Magic Resist</scalemr> when applying <magicdamage>magic damage</magicdamage>.",
			iconTextureKey: 'magicPen',
			values: [
				{
					name: 'Flat Magic Penetration',
					stat: 'flatMagicPen',
				},
				{
					name: 'Magic Penetration',
					stat: 'percentMagicPen',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.lifeSteal.name,
			description: 'Returns a portion of the damage you deal with Attacks as <scalehealth>Health</scalehealth>.',
			iconTextureKey: 'lifeSteal',
			values: [
				{
					stat: 'lifeSteal',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.omnivamp.name,
			description: 'Returns a portion of all damage you deal as <scalehealth>Health</scalehealth>.<br><br>Reduced to 20% effectiveness when dealing damage to minions or monsters.',
			iconTextureKey: 'omnivamp',
			values: [
				{
					stat: 'omnivamp',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.attackRange.name,
			description: 'The distance at which you can Attack.',
			iconTextureKey: 'attackRange',
			values: [
				{
					stat: 'attackRange',
					valueSuffix: 'units',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.tenacity.name,
			description: 'Reduces the duration of crowd control debuffs, such as <keyword>Slows</keyword> and <keyword>Stuns</keyword>.<br><br>Does not affect <keyword>Airborne</keyword> and <keyword>Suppression</keyword>.',
			iconTextureKey: 'tenacity',
			values: [
				{
					stat: 'tenacity',
				},
			],
		},
	] as IChampionStat[];

	updateComputedStats(minorStats);

	return minorStats;
});

const majorStats = computed<IChampionStat[]>(() => {
	const majorStats = [
		{
			name: CHAMPION_STAT_META.attackDamage.name,
			description: 'The amount of <physicaldamage>physical damage</physicaldamage> your Attack deal.<br><br>Also increases the amount of damage you deal with certain Abilities.',
			iconTextureKey: 'attackDamage',
			values: [
				{
					stat: 'attackDamage',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.abilityPower.name,
			description: 'Increases the amount of damage you deal with most Abilities.',
			iconTextureKey: 'abilityPower',
			values: [
				{
					stat: 'abilityPower',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.armor.name,
			description: 'Reduces the amount of <physicaldamage>physical damage</physicaldamage> you take.',
			iconTextureKey: 'armor',
			values: [
				{
					stat: 'armor',
				},
			],
			bottomText: `You take <span class="${props.value.stats.value.bonus.armor > 0 ? 'total' : 'base'}">${Math.round(calculateResistPercentageReduction(props.value.stats.value.total.armor) * 100)}</span>% reduced physical damage.`,
		},
		{
			name: CHAMPION_STAT_META.magicResist.name,
			description: 'Reduces the amount of <magicdamage>magic damage</magicdamage> you take.',
			iconTextureKey: 'magicResist',
			values: [
				{
					stat: 'magicResist',
				},
			],
			bottomText: `You take <span class="${props.value.stats.value.bonus.magicResist > 0 ? 'total' : 'base'}">${Math.round(calculateResistPercentageReduction(props.value.stats.value.total.magicResist) * 100)}</span>% reduced magic damage.`,
		},
		{
			name: CHAMPION_STAT_META.attackSpeed.name,
			description: 'Increases the rate at which you can Attack.<br><br>Ratio determines the effectiveness of bonus Attack Speed.',
			iconTextureKey: 'attackSpeed',
			values: [
				{
					stat: 'bonusAttackSpeedPercent',
				},
				{
					name: 'Attacks per second',
					stat: 'attackSpeed',
				},
				{
					name: 'Ratio',
					stat: 'attackSpeedRatio',
				},
			],
			displayedValue: props.value.stats.value.total.attackSpeed.toFixed(2),
		},
		{
			name: CHAMPION_STAT_META.abilityHaste.name,
			description: 'Allows you to cast your Abilities more often',
			iconTextureKey: 'abilityHaste',
			values: [
				{
					name: 'Current Ability Haste',
					stat: 'abilityHaste',
				},
			],
			bottomText: `Equivalent to reducing your Ability cooldowns by <span class="${props.value.stats.value.bonus.abilityHaste > 0 ? 'total' : 'base'}">${Math.round(cooldownReductionPercentageFromHaste(props.value.stats.value.total.abilityHaste))}</span>%`,
		},
		{
			name: CHAMPION_STAT_META.critChance.name,
			description: 'Grants a change to deal 100% increased damage on each Attack.',
			iconTextureKey: 'crit',
			values: [
				{
					stat: 'critChance',
				},
			],
		},
		{
			name: CHAMPION_STAT_META.moveSpeed.name,
			description: 'The speed at which you travel.',
			iconTextureKey: 'moveSpeed',
			values: [
				{
					stat: 'moveSpeed',
					valueSuffix: 'units per second',
				},
			],
		},
	] as IChampionStat[];

	updateComputedStats(majorStats);

	return majorStats;
});

function updateComputedStats(stats: IChampionStat[]) {
	for (const championStat of stats) {
		const displayedValue: string[] = [];

		for (let i = 0; i <= championStat.values.length - 1; i++) {
			const value = championStat.values[i]!;
			const formattedTotal = props.value.computed.formattedStatTotals.value[value.stat];

			displayedValue.push(`${formattedTotal}${CHAMPION_STAT_META[value.stat].isPercentage ? '%' : ''}`);
			value.rawBonus = props.value.stats.value.bonus[value.stat];
			/* this value is displayed for most stats except attack speed so it's fine to modify it for attack speed to properly detect if it's bonus even when crippled */
			value.bonus = value.stat === 'attackSpeed' ? props.value.stats.value.variables.preCrippleBonusAS : formatChampionStatValue(value.stat, props.value.stats.value.bonus[value.stat]);

			const baseValue = props.value.stats.value[value.stat === 'bonusAttackSpeedPercent' ? 'base' : 'baseOnLevel'][value.stat];
			if (championStat.iconTextureKey === 'armor' || championStat.iconTextureKey === 'magicResist' || baseValue) {
				value.base = formatChampionStatValue(value.stat, baseValue);
			}
		}

		championStat.hasBonus = championStat.iconTextureKey === 'attackSpeed' ? props.value.stats.value.bonus.bonusAttackSpeedPercent : championStat.values.some((statValue) => statValue.rawBonus);
		/*
		 * disable hasBonus styling when the total value has been reduced below base on level, even if it has total
		 * necessary for armor & mr because their bonus values are multiplied by the shred and shown reduced in the tooltip, instead of being subtracted from like move speed/attack speed
		 */
		if (
			(championStat.iconTextureKey === 'magicResist' || championStat.iconTextureKey === 'armor') &&
			props.value.computed.formattedStatTotals.value[championStat.values[0]!.stat] < props.value.stats.value.baseOnLevel[championStat.values[0]!.stat]
		) {
			championStat.hasBonus = false;
		}
		championStat.displayedValue ||= displayedValue.join(' | ');
	}
}

const updateChampionHealth = useNumberInput(props.value.currentHealth, true, props.value.maxHealth, true);
const updateChampionAbilityResource = useNumberInput(props.value.currentAbilityResource, true, props.value.maxAbilityResource, true);

const healthBarEl = useTemplateRef('healthBar');
const { onMousedown: startHealthBarDrag, onTouchstart: startTouchHealthBarDrag, dragValueRef: healthDragValueRef } = healthResourceSliderEvents(props.value.currentHealth, props.value.maxHealth, healthBarEl);
const resourceBarEl = useTemplateRef('resourceBar');
const {
	onMousedown: startAbilityResourceBarDrag,
	onTouchstart: startTouchResourceBarDrag,
	dragValueRef: abilityResourceDragValueRef,
} = healthResourceSliderEvents(props.value.currentAbilityResource, props.value.maxAbilityResource, resourceBarEl);

function healthResourceSliderEvents(target: Ref<number>, max: MaybeRefOrGetter<number>, element: Ref<HTMLElement | null>) {
	function onMousedown(event: MouseEvent) {
		if (!toValue(max) || event.button !== 0 || event.target !== element.value) {
			return;
		}
		tutorialEvent('hpAbilityResourceBarsInteracted', { damageSource: props.value.id });
		document.addEventListener('mousemove', onMousemove);
		document.addEventListener('mouseup', onMouseup);
		updateValue(event.clientX);
		event.preventDefault();
	}

	function onTouchstart(event: TouchEvent) {
		if (!toValue(max) || !event.touches[0] || event.target !== element.value) {
			return;
		}
		document.addEventListener('touchmove', onTouchmove);
		document.addEventListener('touchend', onTouchend);
		updateValue(event.touches[0].clientX);
		event.preventDefault();
	}

	function onMousemove(event: MouseEvent) {
		updateValue(event.clientX);
	}

	function onMouseup(event: MouseEvent) {
		updateValue(event.clientX);
		cleanup();
	}

	function onTouchmove(event: TouchEvent) {
		updateValue(event.touches[0]!.clientX);
	}

	function onTouchend(event: TouchEvent) {
		event.touches[0] && updateValue(event.touches[0].clientX);
		cleanup();
	}

	function cleanup() {
		document.removeEventListener('mousemove', onMousemove);
		document.removeEventListener('mouseup', onMouseup);
		document.removeEventListener('touchmove', onTouchmove);
		document.removeEventListener('touchend', onTouchend);
	}

	const dragValueRef = ref(target.value);
	let debounceTimeout: ReturnType<typeof setTimeout> | undefined;

	function updateValue(mousePosition: number) {
		if (debounceTimeout) {
			clearTimeout(debounceTimeout);
		}

		const { left, right } = element.value!.getBoundingClientRect();
		mousePosition = Math.max(left, Math.min(right, mousePosition));
		const fillPercentage = (mousePosition - left) / (right - left);
		const value = Math.max(0, Math.min(toValue(max), Math.round(fillPercentage * toValue(max))));
		dragValueRef.value = value;

		debounceTimeout = setTimeout(() => {
			target.value = value;
			debounceTimeout = undefined;
		}, 300);
	}

	const watchHandle = watch(target, (value) => {
		if (debounceTimeout) {
			clearTimeout(debounceTimeout);
			debounceTimeout = undefined;
		}
		dragValueRef.value = value;
	});

	onBeforeUnmount(() => {
		watchHandle();
		cleanup();
	});

	return { onMousedown, onTouchstart, dragValueRef };
}

function resetAbilityLevel(event: MouseEvent, ability: INonPassiveAbilityKey) {
	event.preventDefault();
	props.value.abilityLevels.value[ability] = 0;
}

const hoveredAbilityKey = ref<IChampionAbilityKey>();
const hoveredAbilityVariantIndex = ref<number>();
const hoveredAbilityDamageSource = shallowRef<DamageSource>();
const abilityHoverTooltipEl = useTemplateRef<{ el: HTMLElement | null }>('championAbilityHoverTooltip');
const abilityTooltipFromConfig = ref(false);

const { bind: bindChampionAbilityTooltipAttrs, show: showChampionAbilityTooltip } = useHoverTooltip<IScoreboardItemChampionAbilityTooltipShowData>({
	el: () => abilityHoverTooltipEl.value?.el,
	beforeShow() {
		return !!props.value.champion.value;
	},
	onShow({ key, variantIndex, fromConfig = false, damageSource }) {
		hoveredAbilityKey.value = key;
		hoveredAbilityDamageSource.value = damageSource;
		hoveredAbilityVariantIndex.value = variantIndex ?? props.value.abilityVariantsIndexes.value[key];
		abilityTooltipFromConfig.value = fromConfig;
	},
});

function configElBindChampionAbilityTooltipAttrs(abilityId: IGameAbilityId, additionalData?: MaybeRefOrGetter<Partial<IScoreboardItemChampionAbilityTooltipShowData>>) {
	const { abilityKey, abilityVariantIndex } = abilityId as IChampionAbilityId;
	return bindChampionAbilityTooltipAttrs(
		typeof additionalData === 'function'
			? () => ({
					key: abilityKey,
					variantIndex: abilityVariantIndex,
					fromConfig: true,
					...additionalData(),
				})
			: {
					key: abilityKey,
					variantIndex: abilityVariantIndex,
					fromConfig: true,
					...toValue(additionalData),
				},
	);
}

const roleQuestHoverTooltipEl = useTemplateRef('roleQuestHoverTooltip');
const { bind: bindQuestTooltipAttrs, hide: hideQuestTooltip } = useHoverTooltip({
	el: roleQuestHoverTooltipEl,
	beforeShow() {
		return !!props.value.roleQuest.value;
	},
});

function updateRoleQuest(value?: IChampionRole) {
	props.value.roleQuest.value = value;
	!value && hideQuestTooltip();
}

function onRoleQuestFocusIn() {
	emit('roleQuestFocused');
	tutorialEvent('roleQuestFocused', { damageSource: props.value.id });
}

function onDragonsFocusIn() {
	emit('dragonsFocused');
	tutorialEvent('dragonsFocused', { damageSource: props.value.id });
}

const roleQuestDescription = computed(() => {
	if (!props.value.roleQuest.value) {
		return;
	}

	const { title, description } = TEXT.roleQuests[props.value.roleQuest.value];
	const specific = (MISC_SPECIFICS as IHypotheticalMiscSpecifics).roleQuests[props.value.roleQuest.value];

	const { replaced, unknownVariables } = replaceGameVariables(description, AbilityType.item, {
		item: MISC.roleQuests[props.value.roleQuest.value] as IItem,
		damageSource: props.value,
		dynamicVariables: { values: specific?.variables?.calculate?.(props.value) },
	});

	return {
		title,
		description: replaceGameIcons(replaced, 'challenges'),
		anyUnknown: unknownVariables.length,
	};
});

const dragonOptions = ALL_DRAGON_NAMES.map((name) => [name, name.toLowerCase()]) as [IDragonName, string][];

type IHoveredDragonThing = [IDragonName, IDragonAbilityId['subtype']];
const hoveredDragonThing = shallowRef<IHoveredDragonThing>();
const dragonHoverTooltipEl = useTemplateRef<{ el: HTMLElement | null }>('dragonHoverTooltip');
const dragonTooltipFromConfig = shallowRef(false);

const { bind: bindDragonTooltipAttrs, hide: hideDragonTooltip } = useHoverTooltip<{
	stackIndex?: number;
	dragonName?: IDragonName;
	subtype: IDragonAbilityId['subtype'];
	fromConfig?: boolean;
}>({
	el: () => dragonHoverTooltipEl.value?.el,
	beforeShow({ stackIndex, dragonName }) {
		if (stackIndex !== undefined) {
			return !!props.value.dragonStacks.value[stackIndex - 1];
		} else {
			return !!dragonName;
		}
	},
	onShow({ dragonName, subtype, fromConfig = false }) {
		hoveredDragonThing.value = [dragonName!, subtype];
		dragonTooltipFromConfig.value = fromConfig;
	},
});

function updateDragonThing(value: IDragonName | undefined, target: 'stack' | 'soul', subpath?: number) {
	if (target === 'stack') {
		props.value.dragonStacks.value[subpath!] = value;
	} else {
		props.value.dragonSoul.value = value;
	}
	!value && hideDragonTooltip();
	nextTick(() => tutorialEvent('dragonsUpdated', { damageSource: props.value.id }));
}

const activeEffects = computed<[IComputedAppliedEffect, number][]>(() => props.value.computed.effects.value.map((effect, index) => [effect, index] as unknown as [IComputedAppliedEffect, number]).filter(([effect]) => effect.isActive));

const hoveredEffect = shallowRef<IComputedAppliedEffect>();
const effectHoverTooltipEl = useTemplateRef<{ el: HTMLElement | null }>('effectHoverTooltip');

const { bind: bindEffectTooltipAttrs, hide: hideEffectTooltip } = useHoverTooltip<IComputedAppliedEffect>({
	el: () => effectHoverTooltipEl.value?.el,
	onShow(effect) {
		hoveredEffect.value = effect;
		effect.specific.sourceAbility.type === AbilityType.item && addItemTooltipViewListeners();
	},
	onHide: removeItemTooltipViewListeners,
});

function modifyEffectValue(effectIndex: number, by: 1 | -1, event: MouseEvent) {
	const effect = props.value.appliedEffects.value[effectIndex]!;
	const computedEffect = props.value.computed.effects.value[effectIndex]!;

	const min = computedEffect.specific.minValue ?? 0;
	const max = computedEffect.maxValue ?? 1;

	if (globalKeyModifiers.value.ctrl || event.ctrlKey || event.metaKey) {
		if (globalKeyModifiers.value.shift) {
			effect.data.value[0] = by < 0 ? /* this branch doesn't happen, right click + ctrl + shift is hijacked by the browser and the event doesn't fire */ min : max === undefined ? effect.data.value[0] + 100 : max;
		} else {
			effect.data.value[0] =
				by < 0 ? (computedEffect.specific.minValue === 0 || computedEffect.maxValue !== undefined ? Math.max(min, effect.data.value[0] - 10) : min) : max === undefined ? effect.data.value[0] + 10 : Math.min(max, effect.data.value[0] + 10);
		}
	} else {
		effect.data.value[0] = Math.max(min, max !== undefined ? Math.min(max, effect.data.value[0] + by) : effect.data.value[0] + by);
	}

	tutorialEvent('scoreboardEffectModified', { damageSource: props.value.id });

	nextTick(() => {
		if (!effect.data.value[0] && hoveredEffect.value?.abilityId.id === effect.abilityId.id) {
			hideEffectTooltip();
		}
	});
}

function recalculateEffect(effectIndex: number) {
	const computedEffect = props.value.computed.effects.value[effectIndex]!;
	computedEffect.specific.effectControls?.refresh?.(props.value, false);
}

const moveUpDisabled = computed(() => props.index === 0);
const changeGroupDisabled = computed(() => !props.canRemove && !props.value.anythingFilled.value);

function moveUp() {
	emit('move', props.index + (globalKeyModifiers.value.alt ? 0 : -1), globalKeyModifiers.value.alt);
}

function moveDown() {
	emit('move', props.index + 1, globalKeyModifiers.value.alt);
}

function changeGroup() {
	emit('changeGroup', globalKeyModifiers.value.alt);
}

function duplicate() {
	emit('duplicate', globalKeyModifiers.value.shift);
}

interface IManipulateOption {
	text: MaybeRef<string>;
	isDisabled: MaybeRef<boolean>;
	action: () => void;
}

const manipulateOptions: Record<'moveUp' | 'moveDown' | 'changeGroup' | 'duplicate' | 'remove', IManipulateOption> = {
	moveUp: {
		text: 'move up',
		isDisabled: moveUpDisabled,
		action: moveUp,
	},
	moveDown: {
		text: 'move down',
		isDisabled: computed(() => !props.canMoveDown),
		action: moveDown,
	},
	changeGroup: {
		text: computed(() => `move to ${otherGroup.value}`),
		isDisabled: changeGroupDisabled,
		action: changeGroup,
	},
	duplicate: {
		text: 'duplicate',
		isDisabled: changeGroupDisabled,
		action: duplicate,
	},
	remove: {
		text: removeButtonAttrs.value.title,
		isDisabled: computed(() => removeButtonAttrs.value.disabled),
		action: removeButtonAttrs.value.emit,
	},
};
const manipulateValue = ref<string>();

function manipulateFromSelect(manipulateOption: string | undefined) {
	manipulateOptions[manipulateOption as keyof typeof manipulateOptions].action();
	nextTick(() => (manipulateValue.value = undefined));
}

const { bind: bindInfoTriggerAttrs, bindPopover: bindInfoPopoverAttrs } = useInfoTooltip();

const hpRegenPerSec = computed(() => roundNumber(props.value.stats.value.total.hpRegen / 5, 1));
const abilityResourceRegenPerSec = computed(() => roundNumber(props.value.stats.value.total.manaRegen / 5, 1));

function openChampSelect() {
	tutorialEvent('champSelectOpened', { damageSource: props.value.id });
	selectChampion(props.value.listedChampion).then(() => tutorialEvent('champSelectClosed', { damageSource: props.value.id }, props.value.listedChampion.value?.id));
}

function openItemShop() {
	tutorialEvent('itemShopOpened', { damageSource: props.value.id });
	selectItems(props.value).then(() => tutorialEvent('itemShopClosed', { damageSource: props.value.id }, props.value));
}

function openRuneSelect() {
	tutorialEvent('runeSelectOpened', { damageSource: props.value.id });
	selectRunes(props.value.runes).then(() => tutorialEvent('runeSelectClosed', { damageSource: props.value.id }));
}

function openEffectsDialog() {
	tutorialEvent('effectsDialogOpened', { damageSource: props.value.id });
	selectEffects(props.value).then(() => tutorialEvent('effectsDialogClosed', { damageSource: props.value.id }, props.value));
}

const levelSelectTriggerAttrs = {
	onFocus() {
		tutorialEvent('sourceLevelSelectFocused', { damageSource: props.value.id });
	},
};

watch(
	props.value.champion,
	(champion) => {
		if (champion?.id && champion.id === props.value.listedChampion.value?.id) {
			tutorialEvent('damageSourceChampionLoaded', {}, champion.id);
		}
	},
	{ immediate: true },
);

const hpResourceBarTutorialViable = computed(() => props.value.maxAbilityResource.value || (props.value.anythingFilled.value && props.value.maxHealth.value !== 0));

function openDebugOnDblclick(event: MouseEvent) {
	if (event.ctrlKey || event.metaKey) {
		openDebugDialog(props.value);
	}
}

defineExpose({ el });
</script>

<template>
	<li
		ref="el"
		:id="`si-${value.id}`"
		:data-scoreboard-item="value.listedChampion.value?.id || ''"
		:style="`--damage-source-clr: ${value.color};`"
		:class="{ highlighted: highlightedDamageSources.has(value.id) }"
		@dblclick="doubleClickToggle"
		@mouseenter="highlightedDamageSources.add(value.id)"
		@focusin="highlightedDamageSources.add(value.id)"
		@mouseleave="highlightedDamageSources.remove(value.id)"
		@focusout="highlightedDamageSources.remove(value.id)"
	>
		<h3>{{ group.slice(0, -1) }} {{ index + 1 }}{{ value.listedChampion.value ? ` (${value.listedChampion.value.name})` : '' }}</h3>
		<div ref="header" class="header">
			<span aria-hidden="true" class="manipulate-mask not-si-manipulate-only">
				<!-- used as an anchor for tutorial step -->
			</span>
			<button title="move up, alt+click to duplicate above" class="pretend-ui-btn move-up" :disabled="moveUpDisabled" draggable="true" @click="moveUp" @dragstart="$emit('dragstart', $event, globalKeyModifiers.alt)">
				<span>move up <span>(alt+click to duplicate above)</span></span>
				<Icon class="i-ph:arrow-up" />
			</button>
			<button title="move down, alt+click to duplicate below" class="pretend-ui-btn move-down" :disabled="!canMoveDown" draggable="true" @click="moveDown" @dragstart="$emit('dragstart', $event, globalKeyModifiers.alt)">
				<span>move down <span>(alt+click to duplicate below)</span></span>
				<Icon class="i-ph:arrow-down" />
			</button>
			<button
				:title="`move to ${otherGroup}, alt+click to duplicate into ${otherGroup}`"
				class="pretend-ui-btn move-group"
				draggable="true"
				:disabled="changeGroupDisabled"
				@click="changeGroup"
				@dragstart="$emit('dragstart', $event, globalKeyModifiers.alt)"
			>
				<span>
					move to {{ otherGroup }} <span>(alt+click to duplicate to {{ otherGroup }})</span>
				</span>
				<Icon :class="isRight ? 'i-ph:arrow-left' : 'i-ph:arrow-right'" />
			</button>
			<button :title="`duplicate, shift+click to duplicate into ${otherGroup}`" class="pretend-ui-btn duplicate" :disabled="changeGroupDisabled" draggable="true" @click="duplicate" @dragstart="$emit('dragstart', $event, true)">
				<span>
					duplicate<span>(shift+click to duplicate into {{ otherGroup }})</span>
				</span>
				<Icon class="i-ph:copy" />
			</button>
			<div class="select-champion">
				<button title="select champion" @click="openChampSelect" @dragstart="$emit('dragstart', $event, globalKeyModifiers.alt)">
					<span>
						{{ value.listedChampion.value ? `selected champion: ${value.listedChampion.value.name}` : 'select champion' }}
					</span>
					<img v-if="value.listedChampion.value" :src="computedChampionImage" loading="lazy" :width="imageSizes.champion" :height="imageSizes.champion" />
					<img v-else :src="imgUrl('plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png')" width="256" height="256" />
				</button>
				<VSelect
					:id="`${idSuffix}-level-select`"
					label="level"
					:model-value="value.level.value as unknown as string"
					class="select-champion-level"
					:options="Array.from({ length: value.maxLevel.value }, (_, i) => [i + 1, `&nbsp;${i + 1}&nbsp;`])"
					@update:model-value="value.level.value = Number.parseInt($event!)"
					:tooltip-trigger-attrs="levelSelectTriggerAttrs"
				>
					<span>{{ value.level.value }}</span>
				</VSelect>
			</div>
			<button :title="areRunesInvalid ? 'runes (invalid)' : 'runes'" class="select-runes other-ui-btn" @click="openRuneSelect">
				<span>{{ value.runePathsEmpty ? 'select runes' : 'runes' }}</span>
				<span v-show="areRunesInvalid" class="text-white outline-2 outline-red-600 outline-offset-1 rounded-full bg-red-600 grid-center absolute -end-0.5 -top-0.5">
					<span class="sr-only">(invalid)</span>
					<Icon class="i-ph:exclamation-mark-bold size-2.5" />
				</span>
				<template v-if="runePathPrimary">
					<span class="sr-only"> primary: {{ runePathPrimary.pathName }} - {{ runePathPrimary.name }} </span>
					<img :src="runePathPrimary.icon" aria-hidden="true" width="32" height="32" loading="lazy" />
				</template>
				<img v-else :src="ICON_RUNE_SRC" aria-hidden="true" width="32" height="32" loading="lazy" />
				<template v-if="runePathSecondary">
					<span class="sr-only"> secondary: {{ runePathSecondary.name }} </span>
					<span :style="`background-color: ${runePathSecondary.iconColor}; mask: url(${runePathSecondary.icon}) no-repeat center;`" aria-hidden="true" class="secondary-path-icon" />
				</template>
			</button>
			<button class="select-items other-ui-btn" @click="openItemShop">
				items
				<img v-bind="ICON_GOLD" aria-hidden="true" loading="lazy" />
			</button>
			<ul
				:data-role-quest="value.roleQuest.value"
				class="items"
				@click="openItemShop"
				@dragenter="$emit('itemListDragenter', $event)"
				@dragover="$emit('itemListDragover', $event)"
				@dragleave="$emit('itemListDragleave', $event)"
				@drop="$emit('itemListDrop', $event, undefined)"
			>
				<li v-for="i in 7" :key="i" @drop.stop="$emit('itemListDrop', $event, i - 1)">
					<component
						:is="value.items.value[i - 1] ? 'button' : 'div'"
						:draggable="value.items.value[i - 1] ? 'true' : undefined"
						:class="{
							active: value.coComputed.itemImage.value[i - 1]?.isActive,
							masterwork: isMasterworkSlot(value, i - 1),
						}"
						:data-active="
							typeof value.coComputed.itemImage.value[i - 1]?.isActive === 'object'
								? 0 ^ ((value.coComputed.itemImage.value[i - 1]!.isActive as number[])[0] ? 1 : 0) ^ ((value.coComputed.itemImage.value[i - 1]!.isActive as number[])[1] ? 2 : 0)
								: undefined
						"
						v-bind="bindItemTooltip({ index: i - 1 })"
						@click.right="removeItem($event, i - 1)"
						@dragstart="startItemDrag($event, i - 1)"
					>
						<span>{{ value.items.value[i - 1]?.name || `item ${i}` }}</span>
						<img v-if="value.items.value[i - 1]" :src="`https://ddragon.leagueoflegends.com/cdn/${vSemver}/img/item/${value.items.value[i - 1]!.image}`" width="64" height="64" loading="lazy" />
						<span v-if="value.coComputed.itemImage.value[i - 1]?.text">
							<span>{{ value.computed.itemSpecifics.value[i - 1]!.specific.imgTextLabel }}:</span>
							{{ value.coComputed.itemImage.value[i - 1]!.text }}
						</span>
					</component>
				</li>
			</ul>
			<article ref="itemHoverTooltip" popover="hint" class="hover-tooltip champion-item" :data-from-config="itemTooltipFromConfig || undefined" :data-expanded="isTooltipExpanded || undefined">
				<LolItemDescription :precomputed-description="hoveredItemIndex !== undefined ? value.computed.items.value[hoveredItemIndex] : undefined" source="Inventory" show-masterwork hover-tooltip />
			</article>
			<button ref="undoRemoveButton" class="restore" style="display: none" @click="undoRemove">
				<span>restore</span>
			</button>
			<span class="restore-text" style="display: none" aria-hidden="true">restore</span>
			<button :title="`${removeButtonAttrs.title}${removeButtonAttrs.subtext ? ', ' : ''}${removeButtonAttrs.subtext ?? ''}`" class="pretend-ui-btn remove clear-remove" :disabled="removeButtonAttrs.disabled" @click="removeButtonAttrs.emit">
				<span>
					{{ removeButtonAttrs.title }} <span v-show="removeButtonAttrs.subtext">({{ removeButtonAttrs.subtext }}) </span>
				</span>
				<Icon class="i-ph:trash size-5" />
			</button>
			<VSelect
				:id="`${idSuffix}-manipulate`"
				:model-value="manipulateValue"
				:options="Object.entries(manipulateOptions).map(([optionKey, { text, isDisabled }]) => [optionKey, text, toValue(isDisabled)])"
				class="manipulate"
				label="manipulate"
				@update:model-value="manipulateFromSelect"
			>
				<span class="pretend-ui-btn" title="manipulate">
					<Icon class="i-ph:dots-three-bold" />
				</span>
			</VSelect>
			<button :title="isExpanded ? 'collapse' : 'expand'" class="pretend-ui-btn expand-collapse" :aria-controls="`${idSuffix}-details`" :aria-expanded="isExpanded" @click="toggleExpanded(false)">
				<span>{{ isExpanded ? 'collapse' : 'expand' }}</span>
				<Icon class="i-ph:caret-down size-5" />
			</button>
		</div>
		<details :id="`${idSuffix}-details`" ref="details" :class="{ empty: !value.champion.value }" :aria-busy="value.isLoading.value" @toggle="onDetailsToggle">
			<summary>details</summary>
			<h4 class="loading-header">loading...</h4>
			<section class="runes" :inert="value.isLoading.value">
				<h4>runes</h4>
				<dl @click="openRuneSelect">
					<template v-for="(championRune, runeIndex) in championRunes" :key="championRune?.name || runeIndex">
						<dt :inert="!enableRunePaths && runeIndex !== 6" v-bind="bindRuneTooltipAttrs(championRune)">
							<span>{{ championRune?.name || `${runeIndex < 4 ? 'primary' : 'secondary'} rune slot ${runeIndex + 1}` }}</span>
							<img v-if="championRune" :src="championRune.icon" :width="championRune.iconDimensions || 80" :height="championRune.iconDimensions || 80" loading="lazy" />
						</dt>
						<dd :inert="!enableRunePaths && runeIndex !== 6" v-bind="bindRuneTooltipAttrs(championRune)">
							{{ runeIndex === 6 ? '' : championRune ? 0 : '-' }}
						</dd>
					</template>
					<ComingSoonCover feature="rune paths" class="text-xs px-1 end-1/2 start-0 inset-y-0 absolute" />
				</dl>
				<article ref="championRuneTooltip" class="hover-tooltip champion-rune" popover="hint">
					<h5>{{ hoveredRune?.name }}</h5>
					<p class="game-description" v-html="hoveredRune?.description" />
					<UnresolvedVariablesAlert v-if="hoveredRune?.anyUnknownVariables" />
				</article>
			</section>
			<section class="stats" :inert="value.isLoading.value" @dblclick.prevent="openDebugOnDblclick">
				<h4>stats</h4>
				<dl v-for="(stats, statKindIndex) in [minorStats, majorStats]" :key="statKindIndex">
					<template v-for="stat in stats" :key="stat.name">
						<dt v-bind="bindChampionStatTooltipAttrs(stat)">
							<span>{{ stat.name }}</span>
							<img v-bind="textureBgImageAttrs(UI.playerStats[stat.iconTextureKey]!, 20)" />
						</dt>
						<dd :class="{ 'has-bonus': stat.hasBonus }" v-bind="bindChampionStatTooltipAttrs(stat)">
							{{ stat.displayedValue }}
						</dd>
					</template>
				</dl>
				<article ref="championStatTooltip" popover="hint" class="hover-tooltip champion-stat">
					<h5>{{ hoveredStat?.name }}</h5>
					<p class="game-description" v-html="hoveredStat?.description" />
					<dl>
						<template v-for="(statValue, valueIndex) in hoveredStat?.values" :key="valueIndex">
							<dt>{{ statValue.name ?? CHAMPION_STAT_META[statValue.stat].name }}:</dt>
							<!-- 26.21 bonus as percent seems to always be green, even if not modfiied? -->
							<dd :class="{ 'has-bonus': statValue.stat === 'bonusAttackSpeedPercent' || statValue.bonus }">
								<span class="total">{{ value.computed.formattedStatTotals.value[statValue.stat] }}</span
								>{{ CHAMPION_STAT_META[statValue.stat].isPercentage ? '%' : '' }}
								<template v-if="'base' in statValue && !(statValue.stat === 'attackSpeed' || statValue.stat === 'attackSpeedRatio')">
									(<span class="base">{{ statValue.base }}</span> base + <span class="bonus">{{ statValue.bonus }}</span> bonus)
								</template>
								{{ statValue.valueSuffix }}
							</dd>
							<br v-if="valueIndex !== (hoveredStat?.values.length || 1) - 1" />
						</template>
					</dl>
					<p v-if="hoveredStat?.bottomText" class="has-bonus" v-html="hoveredStat?.bottomText" />
				</article>
			</section>
			<section ref="effects" class="effects" :inert="value.isLoading.value" :style="`--effects-number: ${activeEffects.length}`">
				<h4>effects</h4>
				<button class="other-ui-btn" @click="openEffectsDialog">
					effects
					<img v-bind="textureBgImageAttrs(UI.practiceTool.statusEffect, 24)" />
				</button>
				<ul ref="effectsList">
					<li v-for="[effect, effectIndex] in activeEffects" :key="effect.abilityId.id" v-bind="bindEffectTooltipAttrs(effect)">
						<span>{{ effect.specific.label }}</span>
						<button @click="modifyEffectValue(effectIndex, 1, $event)" @click.right.prevent="modifyEffectValue(effectIndex, -1, $event)" @click.middle.prevent="recalculateEffect(effectIndex)">
							<img v-show="effect.imgData" v-bind="gameImageAttrs(effect.imgData, 22)" loading="lazy" />
							<span v-if="effect.specific.imgText" v-show="effect.imgText">
								{{ effect.imgText }}
							</span>
						</button>
					</li>
				</ul>
				<LolEffectHoverTooltip ref="effectHoverTooltip" :ability-id="hoveredEffect?.abilityId" :damage-source="hoveredEffect?.source as unknown as DamageSource" />
			</section>
			<section ref="abilities" class="abilities" :inert="value.isLoading.value">
				<h4>abilties</h4>
				<template v-if="championNotImplemented">
					<span :aria-describedby="`not-implemented-${idSuffix}`" tabindex="0" class="info-tooltip-trigger warning" v-bind="bindInfoTriggerAttrs(undefined, true)">
						<span>not fully implemented</span>
						<Icon class="i-ph:warning-fill" />
					</span>
					<p :id="`not-implemented-${idSuffix}`" popover="hint" class="hover-tooltip" v-bind="bindInfoPopoverAttrs()">
						This champion's QWER are not fully implemented yet. The numbers shown in the ability tooltips should reflect what the game shows but any passives they have are not calculated and in the <i>results table</i> their variables will
						most likely be wrong. <br />
						<NuxtLink to="/about#implemented-champions" target="_blank">list of fully implemented champions</NuxtLink>
					</p>
				</template>
				<ChampionApheliosAbilities
					v-if="value.listedChampion.value?.id === 'Aphelios'"
					:id-suffix
					:value
					:is-loading="value.isLoading.value"
					:tooltip-trigger-attrs="configElBindChampionAbilityTooltipAttrs"
					:show-tooltip="showChampionAbilityTooltip"
				/>
				<template v-else>
					<div data-ability="passive">
						<h5>passive</h5>
						<img
							v-show="!value.isLoading.value && value.champion.value"
							:src="computedAbilityImages.passive"
							:width="imageSizes.ability"
							:height="imageSizes.ability"
							aria-hidden="true"
							v-bind="bindChampionAbilityTooltipAttrs({ key: 'passive' })"
						/>
						<NuxtLink v-show="value.champion.value" class="wiki-link" :to="`https://wiki.leagueoflegends.com/en-us/${value.champion.value?.name.replaceAll(' ', '_')}`" target="_blank">wiki</NuxtLink>
					</div>
					<div
						v-for="abilityKey in ['q', 'w', 'e', 'r'] satisfies INonPassiveAbilityKey[]"
						:key="abilityKey"
						:data-ability="abilityKey"
						:data-level="value.abilityLevels.value[abilityKey]"
						:class="{ disabled: value.computed.abilities.value[abilityKey][0]?.isDisabled }"
					>
						<h5>{{ abilityKey.toUpperCase() }}</h5>
						<img
							v-show="!value.isLoading.value && value.champion.value"
							:src="computedAbilityImages[abilityKey]"
							:width="imageSizes.ability"
							:height="imageSizes.ability"
							aria-hidden="true"
							v-bind="bindChampionAbilityTooltipAttrs({ key: abilityKey })"
						/>
						<VButtonRadiogroup
							v-if="value.champion.value"
							:id="`ability-${abilityKey}-${idSuffix}`"
							v-model="value.abilityLevels.value[abilityKey]"
							:label="`${abilityKey} level`"
							:options="
								Array.from({ length: value.maxAbilityLevels.value[abilityKey] }, (_, index) => ({
									level: index + 1,
								}))
							"
							value-key="level"
							:clear-value="0"
							@option-right-click="(event: MouseEvent) => resetAbilityLevel(event, abilityKey)"
							@focusin="tutorialEvent('abilityLevelFocused', { damageSource: value.id })"
						>
							<template #default="{ option }">
								<span>{{ option.level }}</span>
							</template>
						</VButtonRadiogroup>
					</div>
				</template>
				<button v-if="value.champion.value && SHAPESHIFTING_CHAMPION_IDS.includes(value.champion.value.id)" class="other-ui-btn shapeshift" title="shapeshift" @click="value.shapeshift">
					<span>shapeshift</span>
					<Icon class="i-ph:arrows-clockwise-bold" />
				</button>
				<LolChampionAbilityHoverTooltip
					ref="championAbilityHoverTooltip"
					:data-from-config="abilityTooltipFromConfig || undefined"
					:group
					:precomputed-description="hoveredAbilityKey && (hoveredAbilityDamageSource ?? value).computed.abilities.value[hoveredAbilityKey][hoveredAbilityVariantIndex!]"
				/>
			</section>
			<section
				ref="healthAbilityResource"
				class="health-ability-resource"
				:data-tutorial-viable="hpResourceBarTutorialViable ? '' : undefined"
				:inert="value.isLoading.value"
				@focusin="tutorialEvent('hpAbilityResourceBarsInteracted', { damageSource: value.id })"
			>
				<h4>health and ability resource</h4>
				<div
					v-if="value.listedChampion.value?.id !== 'Kled'"
					ref="healthBar"
					class="current-health"
					:style="`--fill-percentage: ${!value.anythingFilled.value || value.maxHealth.value === 0 ? 1 : Math.min(healthDragValueRef / value.maxHealth.value, 1)}`"
					@mousedown="startHealthBarDrag"
					@touchstart="startTouchHealthBarDrag"
				>
					<template v-if="value.anythingFilled.value && value.maxHealth.value !== 0">
						<label :for="`${idSuffix}-current-ability-health`"> health </label>
						<input :id="`${idSuffix}-current-ability-health`" :value="Math.round(healthDragValueRef)" min="0" :max="value.maxHealth.value" type="number" @input="updateChampionHealth" />
						<span>/ {{ value.maxHealth.value }}</span>
						<span class="regen" v-if="hpRegenPerSec">+{{ hpRegenPerSec }} <span>per second</span></span>
					</template>
				</div>
				<ChampionKledHpBar v-else :value :id-suffix :update-champion-health :health-resource-slider-events />
				<div
					ref="resourceBar"
					class="current-ability-resource"
					:data-partype="value.champion.value ? value.champion.value?.partype?.toLowerCase() : 'mana'"
					:style="value.maxAbilityResource.value ? `--fill-percentage: ${Math.min(abilityResourceDragValueRef / value.maxAbilityResource.value, 1)}` : undefined"
					@mousedown="startAbilityResourceBarDrag"
					@touchstart="startTouchResourceBarDrag"
				>
					<template v-if="value.maxAbilityResource.value">
						<label :for="`${idSuffix}-current-ability-resource`">
							{{ value.abilityResourceName.value }}
						</label>
						<input :id="`${idSuffix}-current-ability-resource`" :value="Math.round(abilityResourceDragValueRef)" min="0" :max="value.maxAbilityResource.value" type="number" @input="updateChampionAbilityResource" />
						<span>/ {{ value.maxAbilityResource.value }}</span>
						<span class="regen" v-if="abilityResourceRegenPerSec">+{{ abilityResourceRegenPerSec }} <span>per second</span></span>
					</template>
				</div>
			</section>
			<div class="role-quest-dragons" :inert="value.isLoading.value">
				<section ref="roleQuest" class="role-quest" data-text="role quest" @focusin="onRoleQuestFocusIn">
					<h4>role quest</h4>
					<VSelect
						:id="`${idSuffix}-role-quest`"
						:model-value="value.roleQuest.value"
						:options="Object.keys(TEXT.roleQuests).map((role) => [role, role] as [IChampionRole, string])"
						label="role quest"
						clearable
						@update:model-value="updateRoleQuest"
						:tooltip-trigger-attrs="bindQuestTooltipAttrs()"
					>
						<template v-if="value.roleQuest.value">
							<img :src="`https://raw.communitydragon.org/${vMinor}/game/assets/ux/lol/rolequest_icon${value.roleQuest.value}_complete.png`" width="64" height="64" loading="lazy" aria-hidden="true" />
							<img :src="`https://raw.communitydragon.org/${vMinor}/game/assets/ux/lol/rolequest_icon${value.roleQuest.value}32.png`" width="32" height="32" loading="lazy" aria-hidden="true" />
						</template>
					</VSelect>
					<article ref="roleQuestHoverTooltip" popover="hint" class="hover-tooltip role-quest">
						<h5>{{ roleQuestDescription?.title }}</h5>
						<div class="game-description" v-html="roleQuestDescription?.description" />
						<UnresolvedVariablesAlert v-show="roleQuestDescription?.anyUnknown" />
					</article>
				</section>
				<section ref="dragons" class="dragons" @focusin="onDragonsFocusIn">
					<h4>dragons</h4>
					<VSelect
						v-for="i in 4"
						:id="`dragon-stack-${i}-${idSuffix}`"
						:key="i"
						:model-value="value.dragonStacks.value[i - 1]"
						:options="dragonOptions"
						:label="`stack ${i}`"
						class="dragon-stack"
						clearable
						:aria-errormessage="`dragon-tooltip-error-${idSuffix}`"
						@update:model-value="updateDragonThing($event, 'stack', i - 1)"
						:tooltip-trigger-attrs="bindDragonTooltipAttrs({ stackIndex: i, dragonName: value.dragonStacks.value[i - 1]!, subtype: 'stack' })"
					>
						<div v-if="value.dragonStacks.value[i - 1]" v-bind="textureBgImageAttrs(UI.dragons[value.dragonStacks.value[i - 1]!].stack, 28)" />
						<template #post>
							<div v-show="value.dragonStacksInvalid.value">
								<span>(invalid)</span>
								<Icon class="i-ph:exclamation-mark-bold" />
							</div>
						</template>
					</VSelect>
					<VSelect
						:id="`dragon-soul-${idSuffix}`"
						:model-value="value.dragonSoul.value"
						:options="dragonOptions"
						class="dragon-soul"
						label="soul"
						clearable
						:aria-errormessage="`dragon-tooltip-error-${idSuffix}`"
						@update:model-value="updateDragonThing($event, 'soul')"
						:tooltip-trigger-attrs="bindDragonTooltipAttrs(() => ({ dragonName: value.dragonSoul.value, subtype: 'soul' }))"
					>
						<div v-if="value.dragonSoul.value" v-bind="textureBgImageAttrs(UI.dragons[value.dragonSoul.value].soulActive, 44)" />
						<template #post>
							<div v-show="value.dragonSoulInvalid.value">
								<span>(invalid)</span>
								<Icon class="i-ph:exclamation-mark-bold" />
							</div>
						</template>
					</VSelect>
					<LolDragonHoverTooltip
						ref="dragonHoverTooltip"
						check-if-valid
						:id-suffix
						:data-from-config="dragonTooltipFromConfig || undefined"
						:precomputed-description="hoveredDragonThing?.[1] === 'soul' ? value.computed.dragonSoulAbility.value : undefined"
						:dragon="hoveredDragonThing?.[0]"
						:type="hoveredDragonThing?.[1]"
						:damage-source="value"
					/>
				</section>
			</div>
			<section ref="configEls" class="config-els" :inert="value.isLoading.value" @focusin="tutorialEvent('configElFocused', { damageSource: value.id })">
				<Suspense v-for="(is, componentIndex) in championConfigEls" :key="`${value.champion.value?.id ?? ''}-${componentIndex}`">
					<component :is :id-suffix :damage-source="value" :tooltip-trigger-attrs="configElBindChampionAbilityTooltipAttrs" />
					<template #fallback>
						<LoadingConfigEl />
					</template>
				</Suspense>
				<component
					:is
					v-for="[is, abilityId, componentIndex] in dragonConfigEls"
					:key="`${abilityId.id}-${abilityId.subtype}-${componentIndex}`"
					:id-suffix
					:damage-source="value"
					:ability-id
					:tooltip-trigger-attrs="bindDragonTooltipAttrs({ dragonName: abilityId.id, subtype: abilityId.subtype, fromConfig: true })"
				/>
				<component
					:is
					v-for="[is, itemId, itemIndex, componentIndex] in itemConfgEls"
					:key="`${itemId}-${componentIndex}`"
					:id-suffix
					:damage-source="value"
					:ability-id="GameAbilityId.build(AbilityType.item, itemId)"
					:tooltip-trigger-attrs="bindItemTooltip({ index: itemIndex, fromConfig: true })"
				/>
			</section>
		</details>
	</li>
</template>

<style>
/* mobile breakpoints to check when changing */
/* 1679/1680 | 1193/1194 | 1078/1079 | 839/840 | 599/600 | 538/539 | 511/512 | 459/460 | 399/400 | 320-374/375 */
@layer components {
	:root {
		--champion-hover-brightness: 1.2;
		--empty-champion-hover-brightness: 1.5;
	}

	[data-scoreboard-item][data-group='sources'] {
		border-inline-start: var(--scoreboard-item-b-w) solid var(--damage-source-clr);
	}

	[data-scoreboard-item][data-group='targets'] {
		--bg-direction: 270deg;
		border-inline-end: var(--scoreboard-item-b-w) solid var(--damage-source-clr);
	}

	[data-scoreboard-item] {
		--at-apply: 'relative grid grid-flow-col grid-rows-[var(--header-h)_minmax(0,0fr)] inline-max';

		--py: calc(3 * var(--spacing));
		--select-champion-size: calc(14 * var(--spacing));
		--header-gap-y: 0px;
		--header-box-h: var(--select-champion-size);
		--header-h: calc(var(--header-box-h) + 2 * var(--py) + var(--header-gap-y));
		--select-runes-size: var(--fluid-38-32-t512);
		--select-items-effects-size: var(--fluid-38-32-t512);
		--select-level-size: calc(6 * var(--spacing));
		--select-items-runes-gap: calc(2 * var(--spacing));
		--item-size: calc(8 * var(--spacing));
		--transition-duration: 150ms;
		--scoreboard-item-bg: linear-gradient(var(--bg-direction, 90deg), oklch(from var(--damage-source-clr) l c h / 0.1), oklch(from var(--damage-source-clr) l c h / 0.1));

		--runes-stats-rows: 4;
		--runes-stats-py: calc(0.5 * var(--spacing));
		--runes-stats-row-h: calc(6 * var(--spacing));
		--runes-stats-section-h: calc(var(--runes-stats-rows) * var(--runes-stats-row-h) + 2 * var(--runes-stats-py));

		--ability-size-passive: calc(var(--spacing) * 10);
		--ability-size: calc(14 * var(--spacing));
		--ability-level-btn-indicator-size: calc(2 * var(--spacing));
		--ability-level-btn-py: calc(1 * var(--spacing));
		--ability-level-buttons-size: calc(var(--ability-level-btn-indicator-size) + 2 * var(--ability-level-btn-py));
		--abilities-gap: calc(var(--spacing) * 2);
		--soul-size: calc(10 * var(--spacing));
		--stack-size: calc(8 * var(--spacing));
		--soul-rotation-size-diff: calc((var(--soul-size) * sqrt(2) - var(--soul-size)) / 2);
		--gap-x: calc(4 * var(--spacing));
		--item-pe: calc(0.5 * var(--spacing));

		transition-duration: var(--transition-duration);
		transition-timing-function: ease-in-out;
		transition-property: grid-template-rows;
		anchor-scope: all;
		anchor-name: --scoreboard-item;
		background: var(--scoreboard-item-bg);

		/* @media (width < 512px) { */
		/* 	& { */
		/* 		--select-champion-size: var(--fluid-f375-56-64-t400); */
		/* 		--select-level-size: calc(6.5 * var(--spacing)); */
		/* 		--header-box-h: calc(2 * var(--item-size)); */
		/* 		--header-gap-y: calc(1.5 * var(--spacing)); */
		/* 		--select-runes-items-translate: calc(0.5 * (var(--select-runes-size) + var(--item-size)) + 1.5 * var(--select-items-runes-gap)); */
		/* 	} */
		/* } */

		/* @media (width < 375px) { */
		/* 	& { */
		/* 		--select-champion-size: calc(var(--select-runes-size) + 2px); */
		/* 		--select-runes-items-translate: calc(0.5 * (var(--item-size) + var(--select-items-runes-gap)) - 2 * var(--spacing)); */
		/* 	} */
		/* } */

		.header {
			--at-apply: 'grid grid-rows-[repeat(2,calc(var(--header-box-h)/2))] py-[--py] pe-[--scoreboard-item-pe] ps-[--scoreboard-item-ps] gap-y-[--header-gap-y,0px]';
			grid-template-areas:
				'move-up		move-group	select-champion	select-runes	select-items	items			clear'
				'move-down	duplicate		select-champion	select-runes	select-items	items			expand';
			grid-template-columns: repeat(5, max-content) minmax(0, 1fr) max-content;

			&::after {
				--glow-duration: 4s;
			}

			/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
			/* 	& { */
			/* 		grid-template-areas: */
			/* 			'select-champion	select-runes	select-items	items			manipulate' */
			/* 			'select-champion	select-runes	select-items	items			expand'; */
			/* 		grid-template-columns: repeat(3, max-content) minmax(0, 1fr) max-content; */
			/* 	} */
			/* } */

			/* @media ((((width < 1680px) and (width >= 1079px)) or (width < 840px)) and ((height < 660px) and (height >= 280px))) or ((width < 460px) and ((height < 800px) and (height >= 280px))) { */
			/* 	& { */
			/* 		--at-apply: 'sticky inset-bs-0 z-10'; */
			/* 		background: var(--scoreboard-item-bg), var(--mauve-bg); */
			/* 	} */
			/* } */

			/* @media (width < 512px) { */
			/* 	grid-template-areas: */
			/* 		'select-champion select-runes select-items	manipulate' */
			/* 		'select-champion items				items					expand'; */
			/* 	grid-template-columns: max-content minmax(0, 1fr) minmax(0, 1fr) max-content; */
			/* } */

			/* @media (width < 375px) { */
			/* 	grid-template-areas: */
			/* 		'select-champion select-runes select-items	manipulate' */
			/* 		'items						items				items					expand'; */
			/* 	grid-template-columns: minmax(0, 1fr) max-content minmax(0, 1fr) max-content; */
			/* } */
		}

		&.highlighted {
			--scoreboard-item-bg: linear-gradient(
				var(--bg-direction, 90deg),
				oklch(from var(--damage-source-clr) calc(l * 1.15) c h / 0.35) 0%,
				oklch(from var(--damage-source-clr) calc(l * 1.15) c h / 0.25) 12.5%,
				oklch(from var(--damage-source-clr) calc(l * 1.15) c h / 0.2) 20%,
				oklch(from var(--damage-source-clr) calc(l * 1.15) c h / 0.15) 100%
			);
		}

		> h3 {
			--at-apply: 'sr-only';
		}

		.move-up {
			grid-area: move-up;
		}

		.move-down {
			grid-area: move-down;
		}

		.move-group {
			grid-area: move-group;
		}

		.duplicate {
			grid-area: duplicate;
		}

		.manipulate-mask {
			grid-area: move-up / move-up / duplicate / duplicate;
		}

		.move-up,
		.move-group,
		.clear-remove,
		.manipulate {
			--at-apply: '-mbe-[calc(0.5px+0.5*var(--header-gap-y))] self-end';
		}

		.move-down,
		.duplicate,
		.expand-collapse {
			--at-apply: '-mbs-[calc(0.5px+0.5*var(--header-gap-y))] self-start z-1';
		}

		.move-group,
		.duplicate {
			--at-apply: '-ms-px z-2';
		}

		.restore {
			--at-apply: 'fixed backdrop-blur-2 z-10 focus-visible:outline-none bg-black/20';
			position-anchor: --scoreboard-item;
			inset: anchor(start) anchor(end) anchor(end) anchor(start);
			-webkit-text-stroke: black 0.15em;
			paint-order: stroke fill;

			> span {
				--at-apply: 'sr-only';
			}
		}

		.restore-text {
			--at-apply: 'absolute pointer-events-none translate-center inset-bs-1/2 inset-s-1/2 outline-auto px-2 py-1 text-xl font-600 text-center tracking-wide z-11';
		}

		.clear-remove {
			grid-area: clear;
		}

		.expand-collapse {
			grid-area: expand;
		}

		.move-up,
		.move-down,
		.move-group,
		.duplicate,
		.clear-remove,
		.expand-collapse,
		.manipulate .pretend-ui-btn {
			--at-apply: 'size-[--manipulate-btn-size] grid-center';

			.icon {
				--at-apply: 'size-5.5';
			}
		}

		/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
		/* 	.move-up, */
		/* 	.move-down, */
		/* 	.move-group, */
		/* 	.duplicate, */
		/* 	.clear-remove { */
		/* 		--at-apply: 'hidden'; */
		/* 	} */
		/* } */

		.manipulate {
			--at-apply: 'size-[--manipulate-btn-size] hidden';
			grid-area: manipulate;

			select:is(:hover, :focus-visible) + label > .pretend-ui-btn {
				--at-apply: 'bg-cyan-900';
			}

			/* this query should be kept in sync with one found at the end of this <style> block */
			/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
			/* 	& { */
			/* 		--at-apply: 'grid'; */
			/* 	} */
			/* } */
		}

		.select-champion {
			--at-apply: 'grid-center ms-[--ms] me-[--me] relative self-center';
			--ms: calc(3 * var(--spacing));
			--me: calc(2 * var(--spacing));
			--glow-offset-path: inset(0% round 50%);
			grid-area: select-champion;

			/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
			/* 	& { */
			/* 		--at-apply: 'ms-0'; */
			/* 	} */
			/* } */

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--me: var(--fluid-f375-0-16-t400); */
			/* 	} */
			/* } */

			/* @media (width < 375px) { */
			/* 	& { */
			/* 		--at-apply: 'flex items-center gap-[--select-items-runes-gap] justify-self-end me-[--select-items-runes-gap] -translate-x-[--select-runes-items-translate]'; */
			/* 	} */
			/* } */

			> button {
				--at-apply: 'group b b-2 b-[--ui-btn-border-clr] rounded-full size-[--select-champion-size] of-hidden';

				/* @media (width < 375px) { */
				/* 	& { */
				/* 		--at-apply: 'b'; */
				/* 	} */
				/* } */

				> span {
					--at-apply: 'sr-only';
				}

				img {
					--at-apply: 'max-w-none size-[115%] -ms-[7.5%] -mt-[7.5%]';
				}

				&:hover,
				&:focus-visible {
					img {
						--at-apply: 'brightness-[--empty-champion-hover-brightness]';

						&[loading='lazy'] {
							--at-apply: 'brightness-[--champion-hover-brightness]';
						}
					}
				}
			}

			.select-champion-level {
				--at-apply: 'absolute inset-be-[--inset] inset-e-[--inset]';
				--inset: calc(-0.75 * var(--spacing));

				/* @media (width < 375px) { */
				/* 	& { */
				/* 		--at-apply: 'relative inset-auto size-[--select-items-effects-size]'; */
				/* 	} */
				/* } */

				> select {
					--at-apply: 'rounded-full';
				}

				> label > span:last-child {
					--at-apply: 'size-[--select-level-size] bg-black text-white b b-[--ui-btn-border-clr] text-center text-[length:15px]/4 rounded-full grid-center';

					/* @media (width < 512px) { */
					/* 	& { */
					/* 		--at-apply: 'text-lg/5'; */
					/* 	} */
					/* } */

					/* @media (width < 375px) { */
					/* 	& { */
					/* 		--at-apply: 'size-[--select-items-effects-size]'; */
					/* 	} */
					/* } */
				}

				> :is(select:hover, select:focus-visible) + label > span:last-child {
					--at-apply: 'bg-neutral-800';
				}
			}
		}

		.select-runes {
			--at-apply: 'rounded-full grid-center size-[--select-runes-size] relative self-center';
			--secondary-path-icon-size: calc(3 * var(--spacing));
			--secondary-path-inset-end: calc(-0.5 * var(--spacing));
			--glow-offset-path: inset(0% round 50%);
			grid-area: select-runes;

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-end -translate-x-[--select-runes-items-translate]'; */
			/* 	} */
			/* } */

			> span:first-of-type {
				--at-apply: 'sr-only';
			}

			> img:first-of-type {
				--at-apply: 'size-5.5';
			}

			.secondary-path-icon {
				--at-apply: 'size-[--secondary-path-icon-size] block -bottom-0.5 z-11 end-[--secondary-path-inset-end] absolute';
			}

			&:has(> .secondary-path-icon):before {
				--at-apply: 'content-empty z-10 absolute end-[--secondary-path-inset-end] -bottom-0.5 bg-inherit b b-[--ui-btn-border-clr] size-[calc(var(--secondary-path-icon-size)_+_var(--spacing))] rounded-full translate-x-0.5 translate-y-0.5';
			}
		}

		.select-items {
			--at-apply: 'self-center relative ms-[--select-items-runes-gap]';
			grid-area: select-items;
			--glow-offset-path: inset(0% round calc(infinity * 1px));

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: '-translate-x-[--select-runes-items-translate]'; */
			/* 	} */
			/* } */

			> img {
				--at-apply: 'w-4';
			}
		}

		.items {
			--at-apply: 'flex h-[--item-size] self-center relative me-[--computed-me] ms-[--ms] w-min';
			grid-area: items;
			anchor-name: --scoreboard-item-items;
			--me: calc(3 * var(--spacing));
			--computed-me: var(--me);
			--ms: var(--fluid-f1240-12-20-t1248);

			/* @media (width < 1230px) { */
			/* 	& { */
			/* 		--ms: calc(5 * var(--spacing)); */
			/* 	} */
			/* } */

			/* @media (width < 1079px) { */
			/* 	& { */
			/* 		--ms: var(--fluid-f600-12-20-t616); */
			/* 	} */
			/* } */

			/* @media (width < 594px) { */
			/* 	& { */
			/* 		--me: var(--fluid-f540-7-12-t594); */
			/* 		--ms: var(--fluid-f540-10-20-t594); */
			/* 	} */
			/* } */

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-center'; */
			/* 		--ms: 0px; */
			/* 		--me: 0px; */
			/* 	} */
			/* } */

			> li {
				--at-apply: 'pe-[--item-pe]';

				&:nth-child(6) {
					--at-apply: 'pe-0';
				}

				&:last-child {
					--at-apply: 'pe-0 ps-[--item-pe]';
				}

				> * {
					--at-apply: 'bg-black size-[--item-size] inline-block cursor-default relative';

					&:before {
						--at-apply: 'size-1.5 rounded-1/2 outline outline-black z-1 absolute top-0.5 end-0.5 pointer-events-none';
						background:
							linear-gradient(var(--left, transparent) 0 0) left / 50% 100% no-repeat,
							linear-gradient(var(--right, transparent) 0 0) right / 50% 100% no-repeat;
					}

					&.active::before {
						content: '';
					}

					&:not([data-active]) {
						--left: theme('colors.green.400');
						--right: var(--left);
					}

					&[data-active] {
						--left: theme('colors.black');
						--right: theme('colors.black');

						/* unset it like that because `.active` is always applied for array `isActive`, so actually show with css below on `data-active-0/1='true'` */
						&::before {
							content: initial;
						}
					}

					&[data-active='1'],
					&[data-active='3'] {
						--left: theme('colors.green.400');

						&::before {
							content: '';
						}
					}

					&[data-active='2'],
					&[data-active='3'] {
						--right: theme('colors.green.400');

						&::before {
							content: '';
						}
					}

					> span:first-child {
						--at-apply: 'sr-only';
					}

					> span:last-child {
						--at-apply: 'absolute text-xs bottom-0.5 end-0.25 leading-none pointer-events-none z-2';
						paint-order: stroke fill;
						-webkit-text-stroke: black 0.2em;

						> span {
							--at-apply: 'sr-only';
						}
					}

					> img {
						border-radius: inherit;
					}
				}

				&:last-child > * {
					--at-apply: 'rounded-1/2 size-7 m-0.5';
				}
			}

			&:not([data-role-quest='bot']) {
				--computed-me: calc(var(--item-size) + var(--me) + var(--item-pe));

				> li:last-child {
					--at-apply: 'hidden';
				}
			}

			&[data-drop-buyability]:not([data-drop-buyability='1']) {
				&::before {
					--at-apply: 'pointer-events-none inset-0 content-empty absolute z-10 bg-white/10 bg-red/25';
				}

				&::after {
					--at-apply: 'pointer-events-none start-1/2 top-1/2 absolute translate-center tracking-wide bg-transparent size-auto text-white font-600 z-11';
					-webkit-text-stroke: black 0.15em;
					paint-order: stroke fill;
				}
			}

			&[data-drop-buyability='-1']::after {
				content: 'INVALID';
			}

			&[data-drop-buyability='0']::after {
				content: 'FULL';
			}
		}

		.hover-tooltip.champion-item {
			position-anchor: --scoreboard-item-items;
			inset-block-start: calc(anchor(end) + 4 * var(--spacing));
		}

		/* TODO either accept partial animation or use js for animating the height/check if https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/interpolate-size#browser_compatibility is implemented yet and do the below */
		/* > ::details-content { */
		/* 	--at-apply: '-mt-6'; */
		/* 	interpolate-size: allow-keywords; */
		/* 	height: 0; */
		/* 	overflow: clip; */
		/* 	transition-duration: 2s; */
		/* 	transition-timing-function: ease-in-out; */
		/* 	transition-property: height, content-visibility; */
		/* 	transition-behavior: allow-discrete; */
		/* } */

		/* > [open]::details-content { */
		/* 	height: auto; */
		/* } */

		> :where(details) {
			--at-apply: 'relative ps-[--scoreboard-item-ps] pe-[--scoreboard-item-pe] pbe-0 transition-padding';
			transition-duration: var(--transition-duration);
			transition-timing-function: ease-in-out;

			&[open] {
				--at-apply: 'pbe-[--py]';
			}

			&::details-content {
				--at-apply: 'pt-4 -mt-6 grid grid-cols-[var(--runes-stats-section-w)_calc(var(--runes-stats-section-w)+1px)_minmax(0,1fr)] grid-rows-[auto_min-content_min-content_1fr] auto-rows-min';
				grid-template-areas:
					'effects stats abilities'
					'effects stats resources'
					'runes stats resources'
					'runes stats role-quest-dragons';
			}

			/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
			/* 	&::details-content { */
			/* 		--at-apply: 'grid-cols-2 grid-rows-none auto-rows-max justify-items-end'; */

			/* 		grid-template-areas: */
			/* 			'abilities abilities' */
			/* 			'resources resources' */
			/* 			'effects stats' */
			/* 			'runes stats' */
			/* 			'role-quest-dragons role-quest-dragons'; */
			/* 	} */
			/* } */

			/* @media (width < 460px) { */
			/* 	&::details-content { */
			/* 		--at-apply: 'grid-cols-1'; */

			/* 		grid-template-areas: */
			/* 			'abilities' */
			/* 			'resources' */
			/* 			'effects' */
			/* 			'stats' */
			/* 			'runes' */
			/* 			'role-quest-dragons'; */
			/* 	} */
			/* } */

			.loading-header {
				--at-apply: 'hidden z-10 text-center pt-10 absolute -inset-1 inset-t-1 font-600 text-2xl backdrop-blur-2';
				-webkit-text-stroke: black 0.1em;
				paint-order: stroke fill;
			}

			&[aria-busy='true'] > .loading-header {
				--at-apply: 'block';
			}

			> summary {
				--at-apply: 'list-none invisible pointer-events-none';
			}

			> section {
				--at-apply: 'h-min';
			}

			.runes,
			.stats,
			.effects,
			.abilities,
			.health-ability-resource {
				> h4 {
					--at-apply: 'sr-only';
				}
			}

			.runes,
			.stats {
				--at-apply: 'grid grid-cols-subgrid grid-rows-subgrid inline-min';

				/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
				/* 	& { */
				/* 		--at-apply: 'grid-cols-[max-content]'; */
				/* 	} */
				/* } */

				> dl {
					--at-apply: 'grid grid-rows-[repeat(var(--runes-stats-rows),var(--runes-stats-row-h))] items-center whitespace-nowrap bg-[--cyan-bg] py-[--runes-stats-py] px-[--runes-stats-px] inline-fit row-span-2 box-content';
					grid-template-columns: repeat(2, var(--runes-stats-img-w) var(--runes-stats-text-w));

					> dt {
						--at-apply: 'py-0.5 ps-0.5';

						> :first-child {
							--at-apply: 'sr-only';
						}
					}

					> dd {
						--at-apply: 'leading-5 h-full w-full ps-1.5 py-0.5 pe-0.5';

						&.has-bonus {
							--at-apply: 'text-yellow-200';
						}
					}
				}

				.hover-tooltip.champion-rune,
				.hover-tooltip.champion-stat {
					--tooltip-max-w: calc(156 * var(--spacing));
					position-anchor: --scoreboard-item-stats;
					inset-block-start: auto;
					inset-block-end: calc(anchor(start) - 1px);
				}
			}

			.runes {
				--at-apply: 'b b-[--ui-btn-border-clr] b-e-0 relative';
				grid-area: runes;
				anchor-name: --scoreboard-item-runes;

				/* @media (width < 460px) { */
				/* 	& { */
				/* 		--at-apply: 'justify-self-center b-e'; */
				/* 	} */
				/* } */

				> dl {
					grid-area: runes;

					&:has(> .coming-soon-cover)::before {
						--at-apply: 'content-empty absolute end-0 start-1/2 top-0 bottom-1/2 bg-neutral-950/30';
					}

					> dt:nth-of-type(1) {
						grid-column: 1;
						grid-row: 1;
					}
					> dd:nth-of-type(1) {
						grid-column: 2;
						grid-row: 1;
					}

					> dt:nth-of-type(2) {
						grid-column: 1;
						grid-row: 2;
					}
					> dd:nth-of-type(2) {
						grid-column: 2;
						grid-row: 2;
					}

					> dt:nth-of-type(3) {
						grid-column: 1;
						grid-row: 3;
					}
					> dd:nth-of-type(3) {
						grid-column: 2;
						grid-row: 3;
					}

					> dt:nth-of-type(4) {
						grid-column: 1;
						grid-row: 4;
					}
					> dd:nth-of-type(4) {
						grid-column: 2;
						grid-row: 4;
					}

					> dt:nth-of-type(5) {
						grid-column: 3;
						grid-row: 1;
					}
					> dd:nth-of-type(5) {
						grid-column: 4;
						grid-row: 1;
					}

					> dt:nth-of-type(6) {
						grid-column: 3;
						grid-row: 2;
					}
					> dd:nth-of-type(6) {
						grid-column: 4;
						grid-row: 2;
					}

					> dt:nth-of-type(7) {
						grid-column: 3;
						grid-row: 3;
					}
					> dd:nth-of-type(7) {
						grid-column: 4;
						grid-row: 3;
					}

					> dt:has(> span:last-child) {
						&::before {
							--at-apply: 'content-empty block size-4.5 rounded-full bg-black';
						}
					}
				}

				.hover-tooltip.champion-rune {
					position-anchor: --scoreboard-item-runes;

					.game-description {
						rules {
							--at-apply: 'italic';
						}

						> hr {
							--at-apply: 'b-[--ui-btn-border-clr] my-[--description-mt]';
						}

						> hr + br {
							--at-apply: 'hidden';
						}
					}
				}
			}

			.stats {
				--at-apply: 'justify-self-start b b-[--ui-btn-border-clr]';
				grid-area: stats;
				anchor-name: --scoreboard-item-stats;

				> dl:nth-of-type(2) {
					--at-apply: 'b-bs b-[--ui-btn-border-clr]';
				}

				/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
				/* 	& { */
				/* 		--at-apply: 'block-max'; */
				/* 	} */
				/* } */

				/* @media (width < 460px) { */
				/* 	& { */
				/* 		--at-apply: 'grid-rows-2 justify-self-center b-be-0'; */
				/* 	} */
				/* } */

				.hover-tooltip.champion-stat {
					/* @media (width < 460px) { */
					/* 	& { */
					/* 		position-try-fallbacks: --scoreboard-stat-tooltip-flip-block, --hover-tooltip-sheet; */
					/* 	} */
					/* } */

					dl {
						--at-apply: 'leading-5.5 b-t b-[--ui-btn-border-clr] pt-[--footer-pt] mt-[--footer-mt]';

						dt,
						dd {
							--at-apply: 'inline';
						}

						dd {
							--at-apply: 'ms-[0.5ch]';
						}
					}

					.total,
					.base {
						--at-apply: 'text-cyan-300 font-500';
					}

					.bonus {
						--at-apply: 'text-[#0f0] font-500';
					}

					.has-bonus {
						.total {
							--at-apply: 'text-[#0f0]';
						}
					}

					p:last-child {
						--at-apply: 'mt-1';
					}
				}
			}

			.effects {
				--at-apply: 'block-[calc(var(--runes-stats-section-h)+1px)] inline-[--runes-stats-section-w] relative flex flex-col items-center pb-[--pb]';
				--gap: calc(0.5 * var(--spacing));
				--img-w: calc((var(--runes-stats-section-w) - 8 * var(--gap)) / 8);
				--pb: calc(round(up, var(--effects-number, 0) / 8) * (var(--img-w) + var(--gap)) + var(--gap));
				grid-area: effects;
				anchor-name: --scoreboard-item-effects;

				/* @media (width < 460px) { */
				/* 	& { */
				/* 		--at-apply: 'justify-self-center block-auto pbs-1'; */
				/* 	} */
				/* } */

				> button {
					--at-apply: 'my-auto hoverable:z-2';
					--glow-offset-path: inset(0% round calc(infinity * 1px));

					/* @media (width < 460px) { */
					/* 	& { */
					/* 		--at-apply: 'mbe-3'; */
					/* 	} */
					/* } */

					> img {
						--at-apply: '-mx-1';
					}
				}

				> ul {
					--at-apply: 'grid grid-cols-8 gap-[--gap] absolute bottom-[--gap] inset-x-0 rotate-180';
					direction: rtl;

					> li {
						--at-apply: 'size-[--img-w] rotate-180';
						direction: ltr;

						> span {
							--at-apply: 'sr-only';
						}

						> button {
							--at-apply: 'relative b b-[--ui-btn-border-clr] size-full bg-[--placeholder-champion-bg-clr]';

							> img {
								--at-apply: 'size-full';
							}

							> img + span {
								--at-apply: 'absolute bottom-0.25 end-0.25 leading-none text-xs z-1';
								-webkit-text-stroke: black 0.2em;
								paint-order: stroke fill;
							}
						}
					}
				}

				.effect-hover-tooltip-container {
					position-anchor: --scoreboard-item-effects;
					inset-block-start: calc(anchor(end));
					inset-inline-start: calc(anchor(start));
				}
			}

			.abilities {
				--at-apply: 'relative gap-x-[--abilities-gap] flex justify-self-center ms-[--abilities-gap-offset]';
				--shapeshift-btn-size: calc(7 * var(--spacing));
				--abilities-gap-offset: var(--gap-x);
				grid-area: abilities;
				anchor-name: --scoreboard-item-abilities;

				@media (width >= 1680px) {
					&:has(> .shapeshift) {
						--at-apply: '-translate-x-[--fluid-f1680-12-0-t1728]';
					}
				}

				/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
				/* 	& { */
				/* 		--at-apply: 'mx-0'; */
				/* 	} */
				/* } */

				/* @media (width < 400px) and (width >= 375px) { */
				/* 	&:has(> .shapeshift) { */
				/* 		--at-apply: '-translate-x-[--fluid-f375-18-0-t400]'; */
				/* 	} */
				/* } */

				/* @media (width < 375px) { */
				/* 	--ability-size: var(--fluid-44-56-t375); */
				/* 	--ability-size-passive: var(--fluid-36-40-t375); */
				/* } */

				.info-tooltip-trigger.warning {
					--size: calc(5 * var(--spacing));
					--at-apply: 'absolute -inset-e-[calc(var(--abilities-gap)+0.5*var(--shapeshift-btn-size))] inset-bs-[calc(-0.5*var(--size)+0.5*var(--ability-size))] translate-x-[calc(50%-var(--fluid-f320-6-0-t400))] ms-0 z-1 size-[--size] before:hidden';
				}

				&:has(> .shapeshift) .info-tooltip-trigger.warning {
					--at-apply: 'translate-x-1/2 inset-bs-[calc(-0.5*var(--size)+var(--spacing)+0.5*var(--ability-size)+var(--shapeshift-btn-size))]';
					/* @media (width < 375px) { */
					/* 	& { */
					/* 		--at-apply: 'inset-e-[calc(0.5*var(--shapeshift-btn-size))]'; */
					/* 	} */
					/* } */
				}

				[data-ability] {
					--at-apply: 'relative size-[--ability-size] b b-[--ui-btn-border-clr]';

					> h5 {
						--at-apply: 'absolute bottom-0 start-0 leading-none -translate-x-1/2 translate-y-1/3 pointer-events-none z-1';

						-webkit-text-stroke: black 0.1em;
						paint-order: stroke fill;
					}
				}

				details.empty & [data-ability='passive'] {
					--at-apply: 'b-neutral-400';
				}

				[data-ability='q'],
				[data-ability='w'],
				[data-ability='e'],
				[data-ability='r'] {
					--at-apply: 'mbe-[--ability-level-buttons-size]';

					&[data-level='0'],
					&:not([data-level]),
					&.disabled {
						--at-apply: 'b-neutral-400';

						img {
							--at-apply: 'grayscale-70 brightness-80';
						}
					}

					&.disabled {
						img {
							--at-apply: 'grayscale-100';
						}
					}
				}

				[data-ability='passive'] {
					--at-apply: 'size-[--ability-size-passive] flex flex-col';

					> h5 {
						--at-apply: 'sr-only';
					}

					> a {
						--at-apply: 'inline-flex mx-auto';
					}
				}

				.shapeshift {
					--at-apply: 'z-1 absolute -end-[--abilities-gap] translate-x-full size-[--shapeshift-btn-size] grid-center rounded-full mbs-[calc(0.5*(var(--ability-size)-var(--shapeshift-btn-size)))]';

					/* @media (width < 375px) { */
					/* 	& { */
					/* 		--at-apply: 'static translate-0'; */
					/* 	} */
					/* } */

					> span:first-child {
						--at-apply: 'sr-only';
					}

					> .icon {
						--at-apply: 'size-4';
					}
				}

				.hover-tooltip.champion-ability:not([data-from-config]) {
					position-anchor: --scoreboard-item-abilities;
					position-try: --scoreboard-champion-ability-tooltip-flip-block, --hover-tooltip-sheet;
				}
			}

			.health-ability-resource {
				--at-apply: 'ms-[--gap-x] grid grid-rows-subgrid grid-cols-1 gap-y-px translate-y-[0.5px] -mbs-px box-content';
				--pbs: 3px;
				--pbe: 0px;
				--glow-duration: 3s;
				--glow-offset-path: inset(var(--pbs) 0px var(--pbe) 0px);
				grid-area: resources;

				/* @media (width < 1680px) { */
				/* 	& { */
				/* 		--at-apply: 'grid-rows-2 inline-[calc(100%-var(--gap-x))] max-inline-[calc(2*var(--runes-stats-section-w)+1px)] justify-self-center'; */
				/* 	} */
				/* } */

				/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
				/* 	& { */
				/* 		--at-apply: 'pbs-[--pbs] pbe-[--pbe] ms-0 inline-full'; */
				/* 		--pbs: calc(1.5 * var(--spacing)); */
				/* 		--pbe: calc(2.75 * var(--spacing)); */
				/* 	} */
				/* } */

				/* @media (width < 1079px) and (width >= 840px) { */
				/* 	& { */
				/* 		--at-apply: 'grid-rows-subgrid'; */
				/* 	} */
				/* } */

				/* @media (width < 460px) { */
				/* 	& { */
				/* 		--at-apply: 'inline-full'; */
				/* 	} */
				/* } */

				.current-health,
				/* target direct child div for ChampionKledHpBar */
				.current-health > div,
				.current-ability-resource {
					--at-apply: 'relative col-span-full bg-black h-6 flex flex-center gap-x-2 whitespace-nowrap';

					&:before {
						--at-apply: 'content-empty block absolute z-0 inset-0 origin-left bg-[--fill-bg] scale-x-[var(--fill-percentage,0)]';
					}

					> label {
						--at-apply: 'z-1 sr-only';
					}

					> span {
						--at-apply: 'z-1 pointer-events-none select-none';

						&.regen {
							--at-apply: 'absolute inset-e-1 font-500 inset-bs-1/2 -translate-y-1/2 text-xs invisible';

							> span {
								--at-apply: 'sr-only';
							}
						}
					}

					&:hover,
					&:focus-within {
						> span.regen {
							--at-apply: 'visible';
						}
					}

					> input {
						--at-apply: 'z-1 min-inline-12 bg-white text-black text-center leading-none px-1 max-inline-[30vw]';
						-webkit-appearance: textfield;
						-moz-appearance: textfield;
						appearance: textfield;
						field-sizing: content;

						&::-webkit-outer-spin-button,
						&::-webkit-inner-spin-button {
							appearance: none;
						}
					}
				}

				.current-health {
					--at-apply: 'self-end';
					--fill-bg: theme('colors.green.500');
				}

				.current-ability-resource {
					--fill-bg: var(--unknown-clr);

					&[data-partype='mana'],
					&[data-partype='ferocity'] {
						--fill-bg: theme('colors.blue.500');
					}

					&[data-partype='energy'] {
						--fill-bg: theme('colors.yellow.400');

						> span {
							mix-blend-mode: difference;
						}
					}

					&[data-partype='fury'],
					&[data-partype='rage'],
					&[data-partype='courage'],
					&[data-partype='heat'],
					&[data-partype='crimson rush'] {
						--mix1: color-mix(in oklch, theme('colors.white') calc((1 - var(--fill-percentage)) * 100%), theme('colors.yellow.400'));
						--mix2: color-mix(in oklch, theme('colors.yellow.400') calc((1 - var(--fill-percentage)) * 100%), theme('colors.red.600'));
						--fill-bg: color-mix(in oklch, var(--mix1) calc((1 - var(--fill-percentage)) * 100%), var(--mix2));
					}

					&[data-partype='shield'],
					&[data-partype='grit'],
					&[data-partype='flow'] {
						--fill-bg: theme('colors.white');

						> * {
							mix-blend-mode: difference;
						}
					}
				}
			}

			.role-quest-dragons {
				--at-apply: 'flex justify-between gap-x-[--gap-x] ps-[--gap-x] pbs-2';
				grid-area: role-quest-dragons;

				/* @media (width < 1680px) { */
				/* 	& { */
				/* 		--at-apply: 'inline-max justify-self-center'; */
				/* 	} */
				/* } */

				/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
				/* 	& { */
				/* 		--at-apply: 'px-0 pbs-[--fluid-20-12-t375]'; */
				/* 	} */
				/* } */

				/* @media (width < 360px) { */
				/* 	& { */
				/* 		--at-apply: 'flex-col inline-max mx-auto justify-start'; */
				/* 	} */
				/* } */
			}

			section.role-quest,
			.dragons {
				--at-apply: 'self-center';

				/* @media (width < 360px) { */
				/* 	& { */
				/* 		--at-apply: 'self-start'; */
				/* 	} */
				/* } */

				> h4 {
					--at-apply: 'absolute -top-0.5 start-0 text-xs uppercase font-500 text-neutral-200 leading-3 whitespace-nowrap';
				}
			}

			section.role-quest {
				--at-apply: 'relative inline-max py-[calc(0.5*(var(--soul-size)-var(--stack-size))+var(--soul-rotation-size-diff))]';
				anchor-name: --scoreboard-item-role-quest;

				&::before {
					--at-apply: 'block block-0 of-hidden uppercase text-xs font-500 leading-3 op-0';
					content: attr(data-text);
				}

				> .v-select {
					--at-apply: 'inline-max';
					--glow-offset-path: inset(0% round 50%);

					> select {
						--at-apply: 'rounded-full size-8';
					}

					> select:focus-visible + label {
						outline: none;

						&::before {
							outline: auto;
						}
					}

					> label {
						--at-apply: 'relative flex items-center gap-1 w-fit';

						&::before {
							--at-apply: 'size-8 content-empty rounded-full bg-black';
						}

						> img {
							&:nth-of-type(1) {
								--at-apply: 'size-8 absolute start-0 top-0 rounded-full b b-[--ui-btn-border-clr]';
							}

							&:nth-of-type(2) {
								--at-apply: 'size-5';
							}
						}
					}
				}

				.hover-tooltip.role-quest {
					position-anchor: --scoreboard-item-role-quest;

					> h5:first-letter {
						--at-apply: 'capitalize';
					}

					> ul {
						--at-apply: 'list-disc';

						> li {
							--at-apply: 'ms-4';
						}
					}
				}
			}

			.dragons {
				--at-apply: 'flex-center h-max relative items-center gap-[--gap]';
				--gap: calc(2 * var(--spacing));
				--glow-duration: 2.5s;
				anchor-name: --scoreboard-item-dragons;

				&::before {
					--end: calc(var(--soul-size) + 2 * var(--soul-rotation-size-diff) + var(--gap) + var(--stack-size) / 2);
					--start: calc(var(--stack-size) / 2);
					--at-apply: 'absolute top-1/2 -translate-y-1/2 content-empty start-[--start] bg-black h-[calc(var(--stack-size)*0.2)] end-[--end]';
				}

				.dragon-stack {
					> select {
						--at-apply: 'rounded-full';
					}

					> label {
						--at-apply: 'size-[--stack-size] grid-center bg-black rounded-full of-hidden';
					}
				}

				.dragon-soul {
					--at-apply: 'm-[--soul-rotation-size-diff]';

					> select {
						--at-apply: 'size-full rotate-45';
					}

					> label {
						--at-apply: 'size-[--soul-size] grid-center bg-black of-hidden rotate-45';

						> div {
							--at-apply: '-rotate-45 -translate-[calc(var(--soul-rotation-size-diff)/4)]';
						}
					}
				}

				.dragon-stack,
				.dragon-soul {
					> :last-child {
						--at-apply: 'text-white outline-2 outline-red-600 outline-offset-1 rounded-full bg-red-600 grid-center absolute -end-0 -top-0 z-1';

						> span {
							&:nth-child(1) {
								--at-apply: 'sr-only';
							}

							&:nth-child(2) {
								--at-apply: 'size-3';
							}
						}
					}
				}

				.hover-tooltip.dragon {
					--at-apply: 'inline-fit';
					--tooltip-max-w: calc(154 * var(--spacing));
					position-anchor: --scoreboard-item-dragons;

					> .game-description {
						--at-apply: 'leading-normal';
					}
				}
			}

			.config-els {
				--at-apply: 'col-span-full grid grid-cols-[repeat(auto-fill,minmax(var(--config-el-min-w),1fr))] auto-rows-min gap-x-[--config-els-gap] gap-y-[calc(var(--config-els-gap)-0.5*var(--spacing))] pt-3 inline-full';
				anchor-name: --scoreboard-item-config-els;

				&:empty {
					--at-apply: 'hidden';
				}
			}
		}

		.select-items,
		.effects > button {
			--at-apply: 'rounded-full h-[--select-items-effects-size] ps-2.5 pe-2 w-max whitespace-nowrap';

			img {
				--at-apply: 'inline-block align-middle -mt-0.5';
			}
		}

		&:has(> details[open]) {
			--at-apply: 'grid-rows-[var(--header-h)_minmax(0,_1fr)]';

			.expand-collapse {
				--at-apply: 'rotate-180';
			}
		}
	}

	[data-scoreboard-item] > details[open]:not(:has(> .config-els:empty)) {
		--at-apply: 'pb-2';
	}

	[data-scoreboard-item] .abilities > :is([data-ability]:not([data-ability='passive'])),
	[data-scoreboard-item='Aphelios'] .config-els-aphelios-ability-levels {
		> [role='radiogroup'] {
			--at-apply: 'flex justify-center';

			> button {
				--at-apply: 'py-[--ability-level-btn-py] px-0.25';

				&::before {
					--at-apply: 'content-empty block b b-[--ui-btn-border-clr] size-[--ability-level-btn-indicator-size] rounded-full bg-black';
				}

				&[aria-checked='true']::before,
				&:has(~ [aria-checked='true'])::before {
					--at-apply: 'bg-[--ui-btn-border-clr]';
				}

				&:has(~ :hover)::before,
				&:has(~ :focus-visible)::before {
					--at-apply: 'bg-white/50';
				}

				&:hover ~ *::before,
				&:focus-visible ~ *::before {
					--at-apply: 'bg-black';
				}

				&:hover::before,
				&:focus-visible::before {
					--at-apply: 'bg-white';
				}

				> span {
					--at-apply: 'sr-only';
				}
			}
		}
	}

	#dialog-effects > ul > li,
	[data-scoreboard-item] .config-els {
		> article {
			--at-apply: 'b b-[--ui-btn-border-clr] bg-[--placeholder-champion-bg-clr] px-[--p] rounded-md';
			--p: calc(2 * var(--spacing));
			anchor-scope: --config-els-container, --parent;
			anchor-name: --config-els-container;
			--ctl-btn-size: var(--fluid-28-22-t600);
			--glow-duration: 3s;

			&.unknown,
			&.loading {
				--at-apply: 'min-block-[calc(var(--ability-size)+2*var(--p)+2px)] flex-center flex-col';
			}

			&.unknown {
				> span {
					&:first-child {
						--at-apply: 'uppercase text-[--unknown-clr] font-500';
					}

					&:last-child {
						--at-apply: 'text-sm leading-none text-neutral-300 break-all text-center';
					}
				}
			}

			&.loading {
				--at-apply: 'text-lg font-600 text-neutral-400';
			}

			> img {
				--at-apply: 'row-span-full b b-[--ui-btn-border-clr] size-[--ability-size] my-[--p] me-[--p] self-center';
			}

			> label {
				--at-apply: 'text-neutral-200 leading-[0.9] pb-[0.2em] -mb-[0.2em]';

				> * {
					--at-apply: 'leading-initial';
				}
			}

			> label + button,
			> label + .effect-ctl {
				--at-apply: 'absolute end-[--p] inset-bs-[--p] z-1';
			}

			> label + button,
			.effect-ctl > button,
			.effect-ctl > label {
				--at-apply: 'grid-center size-[--ctl-btn-size]';

				> .icon {
					--at-apply: 'size-[calc(100%*16/22)]';
				}
			}

			> label:has(+ button) {
				--at-apply: 'me-[--ctl-btn-size]';
			}

			> label:has(+ .effect-ctl) {
				--at-apply: 'me-[calc(2*var(--ctl-btn-size))] pe-[0.25em]';
			}

			> label:has(+ .effect-ctl.no-apply) {
				--at-apply: 'me-[--ctl-btn-size] pe-[0.25em]';
			}

			&[data-inactive] {
				> img {
					--at-apply: 'saturate-0';
				}

				> .effect-src-select {
					--at-apply: 'saturate-0';
				}
			}
		}
	}
}

@layer overrides {
	[data-scoreboard-item] .hover-tooltip[data-from-config] {
		position-anchor: --scoreboard-item-config-els;
		inset-block-start: auto;
		inset-block-end: calc(anchor(start) + var(--tooltip-offset-y, 0px));
		position-try-fallbacks: --scoreboard-config-el-tooltip-flip-block, --hover-tooltip-sheet;
	}

	[data-scoreboard-item='Yone'] {
		.current-ability-resource {
			&[data-partype='flow'] {
				--fill-bg: theme('colors.orange.500');

				> * {
					mix-blend-mode: normal;
				}
			}
		}
	}

	[data-scoreboard-item='Belveth'] {
		.current-ability-resource {
			--fill-bg: theme('colors.white');

			> * {
				mix-blend-mode: difference;
			}
		}
	}

	.mirrored [data-scoreboard-item][data-group='sources'] {
		.header {
			grid-template-columns: max-content 1fr repeat(5, max-content);
			grid-template-areas:
				'clear			items				select-items		select-runes	select-champion move-group	move-up'
				'expand			items				select-items		select-runes	select-champion	duplicate		move-down';

			/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
			/* 	& { */
			/* 		grid-template-areas: */
			/* 			'manipulate items			select-items	select-runes	select-champion' */
			/* 			'expand			items			select-items	select-runes	select-champion'; */
			/* 		grid-template-columns: max-content 1fr repeat(3, max-content); */
			/* 	} */
			/* } */

			/* @media (width < 512px) { */
			/* 	grid-template-areas: */
			/* 		'manipulate select-items	select-runes	select-champion' */
			/* 		'expand			items					items					select-champion'; */
			/* 	grid-template-columns: max-content minmax(0, 1fr) minmax(0, 1fr) max-content; */
			/* } */

			/* @media (width < 375px) { */
			/* 	grid-template-areas: */
			/* 		'manipulate select-items	select-runes	select-champion' */
			/* 		'expand			items					items					items'; */
			/* 	grid-template-columns: max-content minmax(0, 1fr) max-content minmax(0, 1fr); */

			/* 	.select-champion { */
			/* 		--at-apply: 'flex-row-reverse'; */
			/* 	} */
			/* } */
		}

		.move-group,
		.duplicate {
			--at-apply: '-me-px ms-0 z-1';
		}

		.select-champion {
			--at-apply: 'ms-[--me] me-[--ms]';

			/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
			/* 	& { */
			/* 		--at-apply: 'me-0'; */
			/* 	} */
			/* } */

			/* @media (width < 375px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-start translate-x-[--select-runes-items-translate] ms-[--select-items-runes-gap]'; */
			/* 	} */
			/* } */

			.select-champion-level {
				--at-apply: 'inset-e-auto inset-s-[--inset]';

				/* @media (width < 375px) { */
				/* 	& { */
				/* 		--at-apply: 'inset-auto'; */
				/* 	} */
				/* } */
			}
		}

		.select-runes {
			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-start translate-x-[--select-runes-items-translate]'; */
			/* 	} */
			/* } */

			.secondary-path-icon {
				--at-apply: 'end-auto start-[--secondary-path-inset-end]';
			}

			&:has(.secondary-path-icon):before {
				--at-apply: 'end-auto start-[--secondary-path-inset-end] -translate-x-0.5';
			}
		}

		.select-items {
			--at-apply: 'me-[--select-items-runes-gap] ms-0';

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-end translate-x-[--select-runes-items-translate]'; */
			/* 	} */
			/* } */
		}

		.items {
			--at-apply: 'ms-[--computed-me] me-[--ms] justify-self-end flex-row-reverse';

			/* @media (width < 512px) { */
			/* 	& { */
			/* 		--at-apply: 'justify-self-center'; */
			/* 	} */
			/* } */

			> li {
				--at-apply: 'ps-[--item-pe] pe-0';

				&:nth-child(6) {
					--at-apply: 'ps-0';
				}

				&:last-child {
					--at-apply: 'ps-0 pe-[--item-pe]';
				}
			}
		}

		> :where(details) {
			> .config-els {
				direction: rtl;

				> * {
					direction: ltr;
				}
			}
		}
	}

	.mirrored [data-scoreboard-item][data-group='targets'] {
		> :where(details) {
			&::details-content {
				--at-apply: 'grid-cols-[minmax(0,1fr)_calc(var(--runes-stats-section-w)+1px)_var(--runes-stats-section-w)]';
				grid-template-areas:
					'abilities stats effects'
					'resources stats effects'
					'resources stats runes'
					'role-quest-dragons stats runes';
			}

			/* @media (width < 1230px) and ((width >= 1079px) or (width < 840px)) { */
			/* 	.select-champion { */
			/* 		--at-apply: 'ms-0 me-[--me]'; */
			/* 	} */
			/* } */

			.effects {
				> ul {
					direction: ltr;
				}

				> .effect-hover-tooltip-container {
					--at-apply: 'items-end';
					inset-inline-start: auto;
					inset-inline-end: calc(anchor(end));
				}
			}

			.runes {
				--at-apply: 'b-e b-s-0';

				/* @media (width < 460px) { */
				/* 	& { */
				/* 		--at-apply: 'b-s'; */
				/* 	} */
				/* } */
			}

			.abilities {
				--at-apply: 'ms-0 me-[--abilities-gap-offset]';
			}

			.health-ability-resource {
				--at-apply: 'ms-0 me-[--gap-x]';
			}

			.role-quest-dragons {
				--at-apply: 'ps-0 pe-[--gap-x] flex-row-reverse';

				/* @media (width < 360px) { */
				/* 	& { */
				/* 		--at-apply: 'flex-col'; */
				/* 	} */
				/* } */

				section.role-quest,
				.dragons {
					> h4 {
						--at-apply: 'inset-s-auto inset-e-0';
					}
				}

				section.role-quest {
					/* @media (width < 360px) { */
					/* 	& { */
					/* 		--at-apply: 'self-end'; */
					/* 	} */
					/* } */

					> .v-select {
						--at-apply: 'ms-auto';

						> select {
							--at-apply: 'inset-s-auto inset-e-0';
						}

						> label {
							--at-apply: 'flex-row-reverse';

							> img:first-of-type {
								--at-apply: 'start-auto end-0';
							}
						}
					}
				}

				.dragons {
					--at-apply: 'flex-row-reverse';

					&::before {
						--at-apply: 'start-[--end] end-[--start]';
					}
				}
			}

			/* @media (width < 1680px) and ((width >= 1079px) or (width < 840px)) { */
			/* 	&::details-content { */
			/* 		--at-apply: 'grid-cols-2'; */
			/* 		grid-template-areas: */
			/* 			'abilities abilities' */
			/* 			'resources resources' */
			/* 			'stats effects' */
			/* 			'stats runes' */
			/* 			'role-quest-dragons role-quest-dragons'; */
			/* 	} */

			/* 	.stats { */
			/* 		--at-apply: 'justify-self-end'; */
			/* 	} */

			/* 	.effects { */
			/* 		--at-apply: 'ms-0 me-auto'; */
			/* 	} */

			/* 	.runes { */
			/* 		--at-apply: 'justify-self-start'; */
			/* 	} */

			/* 	.abilities, */
			/* 	.health-ability-resource { */
			/* 		--at-apply: 'me-0'; */
			/* 	} */

			/* 	.role-quest-dragons { */
			/* 		--at-apply: 'pe-0'; */
			/* 	} */
			/* } */

			/* @media (width < 460px) { */
			/* 	&::details-content { */
			/* 		--at-apply: 'grid-cols-1'; */
			/* 		grid-template-areas: */
			/* 			'abilities' */
			/* 			'resources' */
			/* 			'effects' */
			/* 			'stats' */
			/* 			'runes' */
			/* 			'role-quest-dragons'; */
			/* 	} */

			/* 	.effects { */
			/* 		--at-apply: 'mx-0'; */
			/* 	} */

			/* 	.stats, */
			/* 	.runes { */
			/* 		--at-apply: 'justify-self-center'; */
			/* 	} */
			/* } */
		}
	}
}

@layer page {
	/* this class is used for a tutorial step's contents describing the manipulate buttons */
	.si-manipulate-only {
		--at-apply: 'hidden';

		/* this query should be kept in sync with one for `.manipulate` in the styles above */
		/* @media (width < 1230px) and ((width >= 1079px) or (width < 594px)) { */
		/* 	& { */
		/* 		--at-apply: 'inline'; */
		/* 	} */
		/* } */
	}

	.not-si-manipulate-only {
		--at-apply: 'hidden';

		/* @media (width >= 1230px) or ((width < 1079px) and (width >= 594px)) { */
		/* 	& { */
		/* 		--at-apply: 'inline'; */
		/* 	} */
		/* } */
	}
}
</style>
