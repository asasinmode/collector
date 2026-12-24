<script setup vapor lang="ts">
import type { DamageSource, IComputedAppliedEffect } from '@lolcalc/core/DamageSource';
import { computeAbilityDescription, computeDragonAbilityDescription, computeEffectResultVariables, computeItemDescription, itemHasInterestingOrUnknownVariables } from '@lolcalc/core/DamageSource';
import type { IDragonAbilityId, IGameAbilityId, IItemAbilityId } from '@lolcalc/core/GameAbilityId';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import type { IGameImageData } from '@lolcalc/core/misc';
import { gameAbilityImage, simpleDescriptionFormatting } from '@lolcalc/core/misc';
import { specificKnownVariables } from '@lolcalc/core/specifics';
import { IMPLEMENTED_CHAMPION_IDS, useChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import type { IHypotheticalDragonSpecifics } from '@lolcalc/core/specifics/dragon';
import { DRAGON_SPECIFICS } from '@lolcalc/core/specifics/dragon';
import type { IHypotheticalEffectSpecifics } from '@lolcalc/core/specifics/effect';
import { applyEffectsFromTo, EFFECT_SPECIFICS } from '@lolcalc/core/specifics/effect';
import type { IHypotheticalItemSpecifics } from '@lolcalc/core/specifics/item';
import { ITEM_SPECIFICS } from '@lolcalc/core/specifics/item';
import type { IReplacedGameVariable, IReplaceGameVariablesRV } from '@lolcalc/core/variables/game';
import { replaceStringtableVariables } from '@lolcalc/core/variables/stringtable';
import { CHAMPION_IMAGES, imgUrl, INTERESTING_SOULS_DRAGONS, ITEMS, PATCH_VERSION, useChampion } from '@lolcalc/data';
import type { IChampion, IDragonName } from '@lolcalc/data/types';
import { VariableType } from '@lolcalc/shared';
import type { EffectObjectName, IChampionAbilityKey, IChampionStatName, TAbilityType } from '@lolcalc/shared';
import { AbilityType, CHAMPION_STAT_META, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import { roundNumber } from '@lolcalc/shared/utils';
/* `toValue` and `ResultSectionId` imported manually, despite Nuxt autoimporting them, because when app is built they seem to not be available in the template. Started happening on vue@3.6-rc.13 and nuxt@4.6.0 */
import { toValue } from 'vue';
import type { UnwrapRef, WatchHandle } from 'vue';
import { ResultSectionId, RUNAAN_SECTION_ID, customSectionFromId } from '~/composables/useCalculatorState';
import { gameImageAttrs } from '~/utils/image';
import { tutorialEvent } from '~/utils/tutorial';
import type { IChampionAbilityHoverTooltipProps, ICustomTotalSectionRow, IDamageResultTableColumn, IDamageResultTableSection, IDamageResultTableSectionRow, IDamageResultTableSectionCustomValueRow } from '~/utils/types';

const { damageSources, damageTargets, resultSections, resultColumns, expandedSections, resultsTableFlip: flipResults, customTotalRowIds, computedCustomTotalRows, restoreSavedCustomTotalRows, customSections } = useCalculatorState();
const { debouncedSaveState } = useManageCalculatorState();
const { championImage, abilityImage, championImageSize, abilityImageSize } = CHAMPION_IMAGES;
const globalKeyModifiers = useGlobalKeyModifiers();
const highlightedDamageSources = useHighlightedDamageSources();
const { bind: bindInfoTriggerAttrs, bindPopover: bindInfoPopoverAttrs } = useInfoTooltip();
const { vMinor } = PATCH_VERSION;
const { isTooltipExpanded } = useTooltipState();

const highlightedColumnId = shallowRef<string>();
const tableEl = useTemplateRef('tableEl');
const dropIndicator = useTemplateRef('dropIndicator');
const expandedSectionSet = computed(() => new Set(expandedSections.value));

const seenCustomTotalSection = ref(false);

onMounted(() => {
	seenCustomTotalSection.value = localStorage.getItem('lolcalc-seen-results-custom-total') === 'true';
});

function columnOptions(from: DamageSource[]): [string, string][] {
	return from.map((source, i) => [source.id, `(${i + 1}) ${source.listedChampion.value?.name || '<empty>'}`]);
}
const sourceOptions = computed(() => columnOptions(damageSources));
const targetOptions = computed(() => columnOptions(damageTargets));

function setColumnChampion(column: IDamageResultTableColumn, sources: DamageSource[], damageSourceId?: string) {
	const property = sources === damageSources ? 'source' : 'target';

	column[property].value = damageSourceId ? sources.find((damageSource) => damageSource.id === damageSourceId) : undefined;
	recalculateColumn(column);

	syncActiveColumnSources();
	debouncedSaveState();
}

interface IDamageSectionOption<AbilityId extends IGameAbilityId | ResultSectionId = IGameAbilityId | ResultSectionId> {
	type: TAbilityType | 'all';
	/** champion or item id */
	optionId: string;
	optionName: string;
	abilities: {
		id: AbilityId;
		name: string;
	}[];
}

const uniqueDamageSourceChampions = computed<Set<IChampion>>(
	() =>
		new Set(
			damageSources
				.concat(damageTargets)
				.filter((source) => source.champion.value && source.listedChampion.value?.id === source.champion.value.id && source.champion.value.id !== 'TargetDummy')
				.map((source) => source.champion.value!),
		),
);
const damageSectionChampionAbilityOptions = computed<IDamageSectionOption<IGameAbilityId>[]>((): IDamageSectionOption<IGameAbilityId>[] =>
	uniqueDamageSourceChampions.value
		.values()
		.map((champion): IDamageSectionOption<IGameAbilityId> => {
			const championId = champion.id;
			let abilityEntries = Object.entries(champion.abilities);

			if (championId === 'Aphelios') {
				abilityEntries = abilityEntries.filter(([abilityKey]) => abilityKey !== 'w' && abilityKey !== 'e');
			}

			return {
				type: AbilityType.champion,
				optionId: championId,
				optionName: champion.name,
				abilities: abilityEntries.flatMap(([abilityKey, ability]): IDamageSectionOption<IGameAbilityId>['abilities'] =>
					ability.variants
						/*
						 * some champions like `Elise` have additional variants saved. These are expected to be used only for resolving the variables in the main variants (first 2)
						 * only Aphelios has more variants that are expected to be actually shown
						 * hwei on the other hand saves all his qwe variants but only for variables, their tooltips are empty and all interesting vars seem to be present in root qwe, so skip others
						 * sion has 1 ability when he's dead that grants him move speed and it's duplicated on QWER but not meant to be shown in results
						 */
						.slice(0, championId === 'Aphelios' ? undefined : championId === 'Hwei' || championId === 'Sion' ? 1 : 2)
						.map((variant, abilityVariantIndex): IDamageSectionOption<IGameAbilityId>['abilities'][number] => {
							const { replaced: nameReplaced } = replaceStringtableVariables(variant.name ?? ability.variants[0]!.name!, champion.stringtable);

							return {
								id: GameAbilityId.build(AbilityType.champion, champion.id, abilityKey as IChampionAbilityKey, abilityVariantIndex),
								name: championAbilitySectionName(champion.name, abilityKey as IChampionAbilityKey, nameReplaced),
							};
						}),
				),
			} satisfies IDamageSectionOption<IGameAbilityId>;
		})
		.toArray(),
);

const damageSectionItemAbilities = computed<IDamageSectionOption<IGameAbilityId>['abilities']>((): IDamageSectionOption<IGameAbilityId>['abilities'] => {
	const itemIds = new Set<string>();
	for (const damageSource of damageSources) {
		for (const item of damageSource.items.value) {
			if (item && itemHasInterestingOrUnknownVariables(item)) {
				itemIds.add(item.id);
			}
		}
	}
	for (const damageSource of damageTargets) {
		for (const item of damageSource.items.value) {
			if (item && itemHasInterestingOrUnknownVariables(item)) {
				itemIds.add(item.id);
			}
		}
	}

	return itemIds
		.values()
		.map((itemId): IDamageSectionOption<IGameAbilityId>['abilities'][number] => ({
			name: ITEMS[itemId]!.name,
			id: GameAbilityId.build(AbilityType.item, itemId),
		}))
		.toArray()
		.sort((a, b) => a.name.localeCompare(b.name));
});

const damageSectionDragonAbilities = computed<IDamageSectionOption<IGameAbilityId>['abilities']>((): IDamageSectionOption<IGameAbilityId>['abilities'] => {
	const dragons: IDragonName[] = [];
	for (const damageSource of damageSources) {
		const { value } = damageSource.dragonSoul;
		if (value && INTERESTING_SOULS_DRAGONS.includes(value) && !dragons.includes(value)) {
			dragons.push(value);
		}
	}
	for (const damageSource of damageTargets) {
		const { value } = damageSource.dragonSoul;
		if (value && INTERESTING_SOULS_DRAGONS.includes(value) && !dragons.includes(value)) {
			dragons.push(value);
		}
	}

	return dragons
		.map((dragon): IDamageSectionOption<IGameAbilityId>['abilities'][number] => ({
			name: `${dragon} Soul`,
			id: GameAbilityId.build(AbilityType.dragon, dragon, 'soul'),
		}))
		.sort((a, b) => a.name.localeCompare(b.name));
});

const damageSectionEffectAbilities = computed<IDamageSectionOption<IGameAbilityId>['abilities']>((): IDamageSectionOption<IGameAbilityId>['abilities'] => {
	const effectObjectNames = new Set(
		damageSources
			.flatMap((damageSource) =>
				damageSource.computed.effects.value
					.map((effect) => effect.resultVariables && effect.abilityId.id)
					.concat(damageSource.effectsAppliedToTarget.value.map(([effectAbilityId, effectSpecific]) => effectSpecific.variables && effectAbilityId.id))
					.concat(damageSource.effectsApplicableToSelf.value.map(([effectAbilityId, effectSpecific]) => effectSpecific.variables && effectAbilityId.id)),
			)
			.concat(
				damageTargets.flatMap((damageSource) =>
					damageSource.computed.effects.value
						.map((effect) => effect.resultVariables && effect.abilityId.id)
						.concat(damageSource.effectsApplicableToSelf.value.map(([effectAbilityId, effectSpecific]) => effectSpecific.variables && effectAbilityId.id)),
				),
			)
			.filter(Boolean),
	);

	return effectObjectNames
		.values()
		.map((effectObjectName): IDamageSectionOption<IGameAbilityId>['abilities'][number] => ({
			name: (EFFECT_SPECIFICS as IHypotheticalEffectSpecifics)[effectObjectName!]!.label,
			id: GameAbilityId.build(AbilityType.effect, effectObjectName!),
		}))
		.toArray()
		.sort((a, b) => a.name.localeCompare(b.name));
});

const damageSectionCustomSectionAbilities = computed<IDamageSectionOption<ResultSectionId>['abilities']>((): IDamageSectionOption<ResultSectionId>['abilities'] => {
	return Object.values(ResultSectionId)
		.filter((id) => !resultSections.some((section) => section.id === id))
		.map((id): IDamageSectionOption<ResultSectionId>['abilities'][number] => ({
			id,
			name: customSectionFromId(id, customSections)!.name as string,
		}));
});

const damageSectionOptions = computed<IDamageSectionOption[]>(() => {
	const options: IDamageSectionOption[] = damageSectionChampionAbilityOptions.value.map((option): IDamageSectionOption => ({
		type: option.type,
		optionId: option.optionId,
		optionName: option.optionName,
		abilities: option.abilities!.filter((ability) => !resultSections.some((section) => section.abilityId.type !== 'all' && GameAbilityId.isSame(section.abilityId, ability.id))),
	}));

	options.push({
		optionId: 'items',
		optionName: 'items',
		type: 'item',
		abilities: damageSectionItemAbilities.value!.filter((ability) => !resultSections.some((section) => section.abilityId.type !== 'all' && GameAbilityId.isSame(section.abilityId, ability.id))),
	});

	options.push({
		optionId: 'dragons',
		optionName: 'dragons',
		type: 'dragon',
		abilities: damageSectionDragonAbilities.value!.filter((ability) => !resultSections.some((section) => section.abilityId.type !== 'all' && GameAbilityId.isSame(section.abilityId, ability.id))),
	});

	options.push({
		optionId: 'effects',
		optionName: 'effects',
		type: 'effect',
		abilities: damageSectionEffectAbilities.value!.filter((ability) => !resultSections.some((section) => section.abilityId.type !== 'all' && GameAbilityId.isSame(section.abilityId, ability.id))),
	});

	options.push({
		optionId: 'custom',
		optionName: 'custom',
		type: 'all',
		abilities: damageSectionCustomSectionAbilities.value,
	});

	return options.filter((option) => option.abilities!.length);
});

function championAbilitySectionName(championName: string, abilityKey: IChampionAbilityKey, abilityName: string) {
	return `${championName} ${abilityKey === 'passive' ? 'P' : abilityKey.toUpperCase()} - ${abilityName}`;
}

interface IComputedSection {
	sectionId: string;
	rows: Map<string, IComputedSectionRow>;
}

interface IComputedSectionRow {
	rowId: string;
	columns: Map<string, IComputedSectionRowColumn>;
}

interface IComputedSectionRowColumn {
	columnId: string;
	isIrrelevant?: boolean;
	isUnknown?: boolean;
	numberValue?: number;
	value: string | number;
}

const computedResults = new Map<string, IComputedSection>();
const dirtySections = new Map<string, Set<string>>();

function getCustomTotalReferencedSectionIds(): Set<string> {
	const ids = new Set<string>();
	for (const rowId of customTotalRowIds.value) {
		const sep = rowId.indexOf('*');
		if (sep > 0) {
			ids.add(rowId.slice(0, sep));
		}
	}
	return ids;
}

function markSectionDirty(sectionId: string, columnId: string): void {
	let cols = dirtySections.get(sectionId);
	if (!cols) {
		cols = new Set();
		dirtySections.set(sectionId, cols);
	}
	cols.add(columnId);
}

function clearColumnFromDirtySections(columnId: string): void {
	for (const [sectionId, cols] of dirtySections) {
		cols.delete(columnId);
		if (!cols.size) {
			dirtySections.delete(sectionId);
		}
	}
}

function flushDirtySection(sectionId: string): boolean {
	if (sectionId === ResultSectionId.CustomTotal) {
		let didFlush = false;
		for (const refSectionId of getCustomTotalReferencedSectionIds()) {
			if (flushDirtySection(refSectionId)) {
				didFlush = true;
			}
		}
		const dirtyCols = dirtySections.get(ResultSectionId.CustomTotal);
		if (dirtyCols?.size) {
			for (const columnId of dirtyCols) {
				const column = resultColumns.find((col) => col.id === columnId);
				if (column) {
					computeCustomTotalColumn(column);
					didFlush = true;
				}
			}
			dirtySections.delete(ResultSectionId.CustomTotal);
		}
		return didFlush;
	}

	const dirtyCols = dirtySections.get(sectionId);
	if (!dirtyCols?.size) {
		return false;
	}
	const section = resultSections.find((s) => s.id === sectionId);
	if (!section) {
		dirtySections.delete(sectionId);
		return false;
	}
	const rows = toValue(section.rows);
	if (rows) {
		for (const columnId of dirtyCols) {
			const column = resultColumns.find((col) => col.id === columnId);
			if (!column) continue;
			for (const row of rows) {
				computeSectionRowColumn(section, row, column);
			}
		}
	}
	dirtySections.delete(sectionId);
	return true;
}

function ensureComputedSection(sectionId: string): IComputedSection {
	let section = computedResults.get(sectionId);
	if (!section) {
		section = { sectionId, rows: new Map() };
		computedResults.set(sectionId, section);
	}
	return section;
}

function ensureComputedRow(sectionId: string, rowId: string): IComputedSectionRow {
	const section = ensureComputedSection(sectionId);
	let row = section.rows.get(rowId);
	if (!row) {
		row = { rowId, columns: new Map() };
		section.rows.set(rowId, row);
	}
	return row;
}

function ensureComputedCell(sectionId: string, rowId: string, columnId: string): IComputedSectionRowColumn {
	const row = ensureComputedRow(sectionId, rowId);
	let cell = row.columns.get(columnId);
	if (!cell) {
		cell = shallowReactive<IComputedSectionRowColumn>({
			columnId,
			isIrrelevant: true,
			isUnknown: false,
			numberValue: undefined,
			value: '-',
		});
		row.columns.set(columnId, cell);
	}
	return cell;
}

/** `rowSectionId` overrides `sectionId`, expected to be used for custom total rows since they just point to other rows for their values */
function getCell(sectionId: string, rowId: string, columnId: string, rowSectionId?: string): IComputedSectionRowColumn {
	return ensureComputedCell(rowSectionId ?? sectionId, rowId, columnId);
}

function addComputedSection(sectionId: string) {
	const section = resultSections.find((s) => s.id === sectionId)!;
	computeSection(section);
	dirtySections.delete(sectionId);
	if (sectionId !== ResultSectionId.CustomTotal && customTotalRowIds.value.some((id) => id.startsWith(`${sectionId}*`))) {
		recomputeCustomTotal();
	}
	refreshActiveRowComparisons();
}

function computeSection(section: IDamageResultTableSection): IComputedSection {
	const computedSection = ensureComputedSection(section.id);
	const rows = toValue(section.rows);
	if (rows) {
		for (const row of rows) {
			computeSectionRow(section, row);
		}
	}
	return computedSection;
}

function computeSectionRow(section: IDamageResultTableSection, row: IDamageResultTableSectionRow): IComputedSectionRow {
	const computedRow = ensureComputedRow(section.id, row.id);
	for (const column of resultColumns) {
		computeSectionRowColumn(section, row, column);
	}
	return computedRow;
}

function computeSectionRowColumn(section: IDamageResultTableSection, row: IDamageResultTableSectionRow, column: IDamageResultTableColumn): IComputedSectionRowColumn {
	const source = column[flipResults.value ? '_computedTarget' : '_computedSource'];
	const target = column[flipResults.value ? '_computedSource' : '_computedTarget'];
	const rv = ensureComputedCell(section.id, row.id, column.id);

	let isIrrelevant = true;
	let isUnknown = false;
	let numberValue: number | undefined;
	let value: string | number = '-';

	if (!source || (!source.listedChampion.value && section.abilityId.type === AbilityType.champion)) {
		value = '-';
	} else if (source.isLoading.value || (target && target.isLoading.value)) {
		value = 'loading...';
	} else if ((section.abilityId.type === 'champion' && source.champion.value?.id !== section.abilityId.id) || (section.id === 'aa' && source.champion.value?.id === 'Zeri')) {
		value = 'n/a';
	} else if (section.id === ResultSectionId.CustomTotal) {
		/* this branch is expected to happen only for the total row, other custom total rows use computedCustomTotalRows */
		if (customTotalRowIds.value.length) {
			const sum =
				computedCustomTotalRows.value.slice(1).reduce((acc, curr) => {
					if (curr.id === row.id) {
						return acc;
					}

					const computedColumn = computedResults.get(curr.sectionId)?.rows.get(curr.id)?.columns.get(column.id);

					return acc + (computedColumn?.numberValue ?? 0);
				}, 0) ?? 0;

			isIrrelevant = false;
			numberValue = sum;
			value = roundNumber(sum);
		}
	} else {
		const cellValue = section.getCellValue?.(section, row, source, target);
		if (cellValue) {
			({ value, numberValue, isUnknown = false } = cellValue);
			isIrrelevant = false;
		} else {
			value = 'n/a';
		}
	}

	rv.value = value;
	rv.numberValue = numberValue;
	rv.isIrrelevant = isIrrelevant;
	rv.isUnknown = isUnknown;

	return rv;
}

function addResultsColumn() {
	const column: IDamageResultTableColumn = {
		id: crypto.randomUUID(),
		source: shallowRef(),
		target: shallowRef(),
	};
	resultColumns.push(column);
	addComputedColumn(column);
	debouncedSaveState();
	nextTick(() => tutorialEvent('resultsColumnAdded', { resultColumn: column.id }));
}

function addComputedColumn(column: IDamageResultTableColumn) {
	const customTotalExpanded = expandedSectionSet.value.has(ResultSectionId.CustomTotal);
	const customTotalRefs = customTotalExpanded ? getCustomTotalReferencedSectionIds() : undefined;
	for (const section of resultSections) {
		if (section.isCustomTotal) continue;
		if (!expandedSectionSet.value.has(section.id) && !customTotalRefs?.has(section.id)) {
			markSectionDirty(section.id, column.id);
			continue;
		}
		const rows = toValue(section.rows);
		if (rows) {
			for (const row of rows) {
				computeSectionRowColumn(section, row, column);
			}
		}
		dirtySections.get(section.id)?.delete(column.id);
	}
	if (customTotalExpanded) {
		computeCustomTotalColumn(column);
		dirtySections.get(ResultSectionId.CustomTotal)?.delete(column.id);
	} else if (computedResults.has(ResultSectionId.CustomTotal)) {
		markSectionDirty(ResultSectionId.CustomTotal, column.id);
	}
	refreshActiveRowComparisons();
}

function startRemovingColumn(event: MouseEvent, index: number) {
	const removeButton = (event.target as HTMLElement).closest('button');
	const undoRemoveButton = removeButton?.nextElementSibling?.nextElementSibling as HTMLButtonElement | undefined;
	if (!undoRemoveButton || !(resultColumns[index]?.source || resultColumns[index]?.target)) {
		removeResultsColumn(index);
		return;
	}

	const container = removeButton?.closest('td');

	function removeAndFocusNext() {
		undoRemoveButton!.removeEventListener('focusout', removeAndFocusNext);
		container?.removeEventListener('mouseleave', removeAndFocusNext);
		const nextElement = container?.nextElementSibling;
		removeResultsColumn(index);
		nextTick(() => {
			nextElement?.querySelector('button')?.focus();
		});
	}

	function undoRemove() {
		undoRemoveButton!.removeEventListener('click', undoRemove);
		undoRemoveButton!.removeEventListener('focusout', removeAndFocusNext);
		container?.removeEventListener('mouseleave', removeAndFocusNext);
		undoRemoveButton!.style.display = 'none';
		removeButton?.focus();
	}

	undoRemoveButton.addEventListener('click', undoRemove);
	undoRemoveButton.addEventListener('focusout', removeAndFocusNext);
	container?.addEventListener('mouseleave', removeAndFocusNext);
	undoRemoveButton.style.display = 'grid';
	undoRemoveButton.focus();
}

function removeResultsColumn(index: number) {
	const [column] = resultColumns.splice(index, 1);
	if (column) {
		for (const section of computedResults.values()) {
			for (const row of section.rows.values()) {
				row.columns.delete(column.id);
			}
		}
		clearColumnFromDirtySections(column.id);
		if (hoveredColumn === column) hoveredColumn = undefined;
		if (focusedColumn === column) focusedColumn = undefined;
		syncActiveColumnSources();
		if (activeComparisonColId === column.id) {
			clearActiveRowComparisons();
		} else {
			refreshActiveRowComparisons();
		}
	}
	debouncedSaveState();
	nextTick(() => tutorialEvent('resultsColumnRemoved', {}));
}

function toggleResultsSection(sectionId: string) {
	const index = expandedSections.value.indexOf(sectionId);
	if (~index) {
		expandedSections.value.splice(index, 1);
	} else {
		expandedSections.value.push(sectionId);
		if (flushDirtySection(sectionId)) {
			refreshActiveRowComparisons();
		}
	}
	debouncedSaveState();
}

function preventDoubleClickSelect(event: MouseEvent) {
	event.detail > 1 && event.preventDefault();
}

const runaanBoltVarsCache = new WeakMap<DamageSource, { target: DamageSource | undefined; vars: ReturnType<(typeof ITEM_SPECIFICS)[typeof ITEM_NAME_TO_ID.runaan]['calculateBoltVars']> }>();
const selfAppliedEffectVarsCache = new WeakMap<DamageSource, Map<EffectObjectName, ReturnType<typeof computeEffectResultVariables>>>();

const itemVariableCellValue: IDamageResultTableSection['getCellValue'] = (section, row, source, _target) => {
	const itemId = (section.abilityId as IItemAbilityId).id;
	const slotIndex = source?.items.value.findIndex((item) => item?.id === itemId) ?? -1;
	const computedItem = slotIndex >= 0 ? source!.computed.items.value[slotIndex] : undefined;
	return gameVariablesCellValue(row.id, computedItem?.variables);
};

const runaanItemVariableCellValue: IDamageResultTableSection['getCellValue'] = (_section, row, source, target) => {
	const slotIndex = source?.items.value.findIndex((item) => item?.id === ITEM_NAME_TO_ID.runaan) ?? -1;
	const computedItem = slotIndex >= 0 ? source!.computed.items.value[slotIndex] : undefined;
	if (!computedItem) {
		return;
	}
	if ((row.id === 'TotalBoltDamage' || row.id === 'BoltDPS') && customSections.basicAttack.selectValue !== 'normal') {
		const mode = customSections.basicAttack.selectValue as 'crit' | 'average';
		let cached = runaanBoltVarsCache.get(source!);
		if (!cached || cached.target !== target) {
			cached = { target, vars: ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(source!, target) };
			runaanBoltVarsCache.set(source!, cached);
		}
		const value = cached.vars[mode][row.id === 'BoltDPS' ? 'dps' : 'total'];
		const meta = computedItem.variables.get(row.id)?.meta;
		if (Number.isNaN(value)) {
			return { value: '?', numberValue: value, isUnknown: true, meta };
		}
		const rounded = roundNumber(value, 2);
		return { value: `${rounded}`, numberValue: rounded, isUnknown: false, meta };
	}
	return gameVariablesCellValue(row.id, computedItem.variables);
};

function onSectionSelectChange(section: IDamageResultTableSection) {
	addComputedSection(section.id);
	if (section.id === ResultSectionId.BasicAttack) {
		if (resultSections.some((s) => s.id === RUNAAN_SECTION_ID)) {
			addComputedSection(RUNAAN_SECTION_ID);
		}
		debouncedSaveState();
	}
}

const dragonVariableCellValue: IDamageResultTableSection['getCellValue'] = (section, row, source, _target) => {
	if (source?.computed.dragonSoulAbility.value?.dragon === (section.abilityId as IDragonAbilityId).id) {
		return gameVariablesCellValue(row.id, source.computed.dragonSoulAbility.value.variables);
	}
};

const abilityVariableCellValue: IDamageResultTableSection['getCellValue'] = (section, row, source, _target) => {
	if (source) {
		const { gameAbilityId } = toValue(section.hoverTooltipData as IChampionAbilityHoverTooltipProps).precomputedDescription!;
		const computedDescription = source.computed.abilities.value[gameAbilityId.abilityKey!][gameAbilityId.abilityVariantIndex!];
		return gameVariablesCellValue(row.id, computedDescription?.variables);
	}
};

const effectVariableCellValue: IDamageResultTableSection['getCellValue'] = (section, row, source, _target) => {
	const effectObjectName = section.abilityId.id as EffectObjectName;
	const effectSpecific = (EFFECT_SPECIFICS as IHypotheticalEffectSpecifics)[effectObjectName];
	const isAppliedBySelf = source && effectSpecific?.isAppliedBySelf?.(source);
	/* accessing refs here directly because they have already been `toValue`d somewhere, not sure when */
	const computedEffect = source?.computed.effects.value.find((effect) => effect.abilityId.id === effectObjectName);
	if (!isAppliedBySelf && (!computedEffect || !computedEffect.isActive)) {
		return;
	}
	let resultVariables = computedEffect?.resultVariables as UnwrapRef<IComputedAppliedEffect['resultVariables']>;
	if (!resultVariables && source) {
		let sourceCache = selfAppliedEffectVarsCache.get(source);
		if (!sourceCache) {
			sourceCache = new Map();
			selfAppliedEffectVarsCache.set(source, sourceCache);
		}
		if (sourceCache.has(effectObjectName)) {
			resultVariables = sourceCache.get(effectObjectName);
		} else {
			resultVariables = computeEffectResultVariables(source, effectObjectName);
			sourceCache.set(effectObjectName, resultVariables);
		}
	}
	const rv = gameVariablesCellValue(row.id, resultVariables);
	/* other variable's values are rounded by `replaceGameVariables` but these are gotten raw from IEffectSpecifics.variables.calulate() so round them here */
	if (typeof rv?.numberValue === 'number') {
		rv.value = `${roundNumber(rv.numberValue)}${rv.meta?.resultsIsPercentage ? '%' : ''}`;
	}
	return rv;
};

function gameVariablesCellValue(variableName: string, variables?: IReplaceGameVariablesRV['variables']): ReturnType<NonNullable<IDamageResultTableSection['getCellValue']>> {
	if (variables) {
		const rv: ReturnType<NonNullable<IDamageResultTableSection['getCellValue']>> = {
			value: '?',
			isUnknown: false,
		};
		const variable = variables.get(variableName);
		rv.meta = variable?.meta;
		const suffix = variable?.isPercentage || rv.meta?.resultsIsPercentage ? '%' : '';
		const multiplier = rv.meta?.resultsMultiplier;

		let precision = rv.meta?.roundReplaced ?? (rv.meta?.isCustom ? 2 : undefined);
		if (typeof precision === 'boolean') {
			precision = 0;
		}

		const value = variable?.value;
		if (value === undefined || Number.isNaN(value)) {
			rv.numberValue = (value as number) ?? 0;
			rv.value = '?';
			rv.isUnknown = true;
		} else if (Array.isArray(value)) {
			const v1 = typeof value[0] === 'number' ? (multiplier ? roundNumber(value[0] * multiplier, precision) : roundNumber(value[0], precision)) : value[0];
			const v2 = typeof value[1] === 'number' ? (multiplier ? roundNumber(value[1] * multiplier, precision) : roundNumber(value[1], precision)) : value[1];
			rv.value = `${v1}${suffix} | ${v2}${suffix}`;
		} else {
			if (typeof value === 'number') {
				const totalValue = multiplier ? roundNumber(value * multiplier, precision) : roundNumber(value, precision);
				rv.value = `${totalValue}${suffix}`;
				rv.numberValue = totalValue;
			} else {
				rv.value = `${value}${suffix}`;
			}
		}

		return rv;
	}
}

function submitResultsSection(event: SubmitEvent) {
	const value = new FormData(event.target as HTMLFormElement).get('sectionOptionIndex')! as string;
	if (!value) {
		return;
	}

	const [rawOptionIndex, rawAbilityIndex] = value.split('-');
	(event.target as HTMLFormElement).reset();
	const ability = damageSectionOptions.value[Number.parseInt(rawOptionIndex!)]!.abilities[Number.parseInt(rawAbilityIndex!)]!;
	const section = addResultsSection(ability.id, ability.name);
	debouncedSaveState();
	section && nextTick(() => tutorialEvent('resultsSectionAdded', { resultSection: section.id }, section));
}

/** to be used for removing a section that was eagerly added but during full resolve turned out to be incorrect */
function removeBeingAddedSection(section: IDamageResultTableSection) {
	const index = resultSections.indexOf(section);
	~index && resultSections.splice(index, 1);
	const expandedIndex = expandedSections.value.indexOf(section.id);
	~expandedIndex && expandedSections.value.splice(expandedIndex, 1);
}

function addResultsSection(abilityId: IGameAbilityId | ResultSectionId, name: string, expand = true, spliceAt = 0) {
	let section: IDamageResultTableSection;

	if (typeof abilityId === 'string') {
		const customSection = customSectionFromId(abilityId, customSections);
		if (abilityId === ResultSectionId.CustomTotal) {
			seenCustomTotalSection.value ||= true;
			localStorage.setItem('lolcalc-seen-results-custom-total', 'true');
		}
		if (!customSection) return;
		section = customSection;
	} else {
		const id = GameAbilityId.stringify(abilityId);
		if (resultSections.some((section) => section.id === id) || (abilityId.type === 'champion' && abilityId.id === 'TargetDummy')) return;

		section = {
			id,
			name,
			abilityId,
			notImplemented: abilityId.type === AbilityType.champion && abilityId.abilityKey !== 'passive' && !IMPLEMENTED_CHAMPION_IDS.includes(abilityId.id),
			image: shallowRef(),
			rows: shallowRef([]),
			hoverTooltipData: shallowRef(),
		};
	}

	resultSections.splice(spliceAt, 0, section);
	expand && expandedSections.value.push(section.id);
	hydrateResultSection(section);
	return section;
}

async function hydrateResultSection(section: IDamageResultTableSection) {
	const { abilityId } = section;
	if (abilityId.type === 'all') {
		addComputedSection(section.id);
		return;
	}

	let name = toValue(section.name),
		image: IGameImageData | undefined,
		rows: IDamageResultTableSectionRow[],
		hoverTooltipData: any;

	if (abilityId.type === AbilityType.champion) {
		const [champion, championSpecific] = await Promise.all([useChampion(abilityId.id), useChampionSpecific(abilityId.id)]);
		/* since abilities are added eagerly despite potentially needing to await something to fully resolve, if the champion is not resolved then remove the section. Unknown champions can be added when restoring state */
		if (!champion?.abilities[abilityId.abilityKey].variants[abilityId.abilityVariantIndex]) {
			removeBeingAddedSection(section);
			return;
		}

		const championVariables = specificKnownVariables(championSpecific?.variables);
		const abilityVariables = specificKnownVariables(championSpecific?.[abilityId.abilityKey]?.variables);

		const precomputedDescription = computeAbilityDescription(champion, abilityId, undefined, {
			replaceWithName: true,
			overrideVariables: {
				values: Object.assign(championVariables?.values ?? {}, abilityVariables?.values),
				meta: Object.assign(championVariables?.meta ?? {}, abilityVariables?.meta),
				uninteresting: (championVariables?.uninteresting ?? []).concat(abilityVariables?.uninteresting ?? []),
			},
		});

		name ??= championAbilitySectionName(champion.name, abilityId.abilityKey, precomputedDescription.name);
		image = [abilityImage(precomputedDescription.image, champion.id, `${flipResults.value ? 'target' : 'source'}s`), abilityImageSize(champion.id)];
		rows = await getAbilitySectionRows(precomputedDescription);
		hoverTooltipData = { precomputedDescription };
		section.getCellValue = abilityVariableCellValue;
	} else if (abilityId.type === AbilityType.item) {
		const item = ITEMS[abilityId.id]!;

		const precomputedDescription = computeItemDescription(item, undefined, {
			replaceWithName: true,
			overrideVariables: specificKnownVariables((ITEM_SPECIFICS as IHypotheticalItemSpecifics)[abilityId.id as keyof IHypotheticalItemSpecifics]?.variables),
		})!;

		name ??= item.name;
		image = [imgUrl(`img/item/${item.image}`, true), 64];
		rows = await getAbilitySectionRows(precomputedDescription);
		hoverTooltipData = { precomputedDescription };
		section.getCellValue = abilityId.id === ITEM_NAME_TO_ID.runaan ? runaanItemVariableCellValue : itemVariableCellValue;
	} else if (abilityId.type === AbilityType.dragon) {
		if (!INTERESTING_SOULS_DRAGONS.includes(abilityId.id)) {
			removeBeingAddedSection(section);
			return;
		}

		const precomputedDescription = computeDragonAbilityDescription(abilityId.id, abilityId.subtype, undefined, false, {
			replaceWithName: true,
			overrideVariables: specificKnownVariables((DRAGON_SPECIFICS as IHypotheticalDragonSpecifics)[abilityId.id]?.[abilityId.subtype]?.variables),
		});
		name ??= `${abilityId.id} Soul`;
		image = await gameAbilityImage(abilityId);
		rows = await getAbilitySectionRows(precomputedDescription);
		hoverTooltipData = { precomputedDescription };
		section.getCellValue = dragonVariableCellValue;
	} else {
		const effectSpecific = (EFFECT_SPECIFICS as IHypotheticalEffectSpecifics)[abilityId.id]!;
		if (!effectSpecific.variables) {
			removeBeingAddedSection(section);
			return;
		}

		name = effectSpecific.label;
		image = await gameAbilityImage(abilityId);
		rows = await getAbilitySectionRows({
			variables: new Map(
				Object.entries(effectSpecific.variables.known!).map(([variableName, variableValue]) => {
					return [
						variableName,
						{
							baseValue: variableValue[0]!,
							value: variableValue[0]!,
							meta: effectSpecific.variables!.meta?.[variableName],
							modifyMeta: {},
						} satisfies IReplacedGameVariable,
					];
				}) as [string, IReplacedGameVariable][],
			),
			unknownVariables: [],
		});
		hoverTooltipData = { abilityId };
		section.getCellValue = effectVariableCellValue;
	}

	if (name && isRef(section.name)) {
		section.name.value = name;
	}
	(section.image as Ref).value = image;
	(section.rows as Ref).value = rows;
	(section.hoverTooltipData as Ref).value = hoverTooltipData;

	addComputedSection(section.id);
}

async function getAbilitySectionRows({ variables, unknownVariables }: Pick<IReplaceGameVariablesRV, 'variables' | 'unknownVariables'>): Promise<UnwrapRef<IDamageResultTableSection['rows']>> {
	let rows: UnwrapRef<IDamageResultTableSection['rows']> = await Promise.all(
		variables
			.entries()
			.filter((entry) => !entry[1].isUninteresting)
			.map(async (entry): Promise<IDamageResultTableSectionRow> => ({
				id: entry[0],
				name: entry[1].meta?.displayedName ?? entry[1].actualName ?? entry[0],
				isCustom: entry[1].meta?.isCustom,
				additionalInfo: entry[1].meta?.additionalInfo && (await simpleDescriptionFormatting(entry[1].meta?.additionalInfo, true)),
			})),
	);

	rows = rows.concat(
		unknownVariables.map(([rawName]) => ({
			id: rawName,
			name: rawName,
			isUnknown: true,
		})),
	);

	rows.sort((a, b) => Number(a.isCustom) - Number(b.isCustom));
	const nonCustoms = [];
	const customs = [];
	for (const row of rows) {
		if (row.isCustom) customs.push(row);
		else nonCustoms.push(row);
	}
	rows.length = 0;
	rows.push(...nonCustoms, ...customs);

	return rows;
}

function removeResultsSection(index: number, force = false) {
	const section = resultSections[index]!;
	let remove = true;
	let customTotalChanged = false;

	if (section.isCustomTotal) {
		remove = force || !customTotalRowIds.value.length;
		customTotalRowIds.value.length = 0;
		customTotalChanged = true;
	} else if (section.isCustomValue) {
		const rows = section.rows as Ref<IDamageResultTableSectionRow[]>;
		remove = force || !rows.value.length;

		for (const row of rows.value) {
			const cTotalIndex = customTotalRowIds.value.indexOf(`${ResultSectionId.CustomValue}*${row.id}`);
			if (~cTotalIndex) {
				customTotalRowIds.value.splice(cTotalIndex, 1);
				customTotalChanged = true;
			}
		}
		rows.value.length = 0;
		computedResults.get(section.id)?.rows.clear();
	}

	if (remove) {
		const [section] = resultSections.splice(index, 1);
		for (let i = customTotalRowIds.value.length - 1; i >= 0; i--) {
			if (customTotalRowIds.value[i]!.startsWith(`${section!.id}*`)) {
				customTotalRowIds.value.splice(i, 1);
				customTotalChanged = true;
			}
		}
		computedResults.delete(section!.id);
		dirtySections.delete(section!.id);
		if ((section!.id === ResultSectionId.BasicAttack || section!.id === RUNAAN_SECTION_ID) && !resultSections.some((s) => s.id === ResultSectionId.BasicAttack || s.id === RUNAAN_SECTION_ID)) {
			customSections.basicAttack.selectValue = 'normal';
		}
	}

	if (customTotalChanged) {
		recomputeCustomTotal();
	}

	debouncedSaveState();
	nextTick(() => tutorialEvent('resultsSectionAdjusted', {}));
}

const damageSourceWatchers = new Map<string, WatchHandle>();

watch(
	() => damageSources.map((source) => source.id),
	(newV, oldV) => handleSourceUpdate(damageSources, newV, oldV),
	{ immediate: true },
);
watch(
	() => damageTargets.map((source) => source.id),
	(newV, oldV) => handleSourceUpdate(damageTargets, newV, oldV),
	{ immediate: true },
);

function handleSourceUpdate(target: DamageSource[], currIds: string[], prevIds: string[] = []) {
	debouncedSaveState();
	const addedIds = currIds.filter((id) => !prevIds.includes(id));
	const removedIds = prevIds.filter((id) => !currIds.includes(id));
	const columnProperty = target === damageSources ? 'source' : 'target';

	for (const id of removedIds) {
		damageSourceWatchers.get(id)?.();
		damageSourceWatchers.delete(id);

		for (let i = 0; i < resultColumns.length; i++) {
			const column = resultColumns[i]!;
			if (column[columnProperty].value?.id === id) {
				column[columnProperty].value = undefined;
				recalculateColumn(column);
			}
		}
	}

	for (const id of addedIds) {
		const source = target.find((damageSource) => damageSource.id === id)!;
		damageSourceWatchers.set(
			source.id,
			watch(source.getWatchable(), () => {
				debouncedSaveState();
				const columns = resultColumns.filter((column) => column.source.value?.id === source.id || column.target.value?.id === source.id);
				for (const column of columns) {
					recalculateColumn(column);
				}
			}),
		);
	}
}

onBeforeUnmount(() => {
	endResultColumnDrag();
	endResultSectionDrag();
	for (const unwatch of damageSourceWatchers.values()) {
		unwatch();
	}
	for (const id of activeHighlightedSourceIds) {
		highlightedDamageSources.remove(id);
	}
	activeHighlightedSourceIds.clear();
});

function columnDamageSourcesColorStyles(column: Pick<IDamageResultTableColumn, 'source' | 'target'>) {
	return {
		'--col-damage-source-clr': column.source.value?.color,
		'--col-damage-target-clr': column.target.value?.color,
	};
}

function recalculateAllColumns() {
	/* for now it's only called when `flipResults` is flipped */
	debouncedSaveState();
	const customTotalExpanded = expandedSectionSet.value.has(ResultSectionId.CustomTotal);
	const customTotalRefs = customTotalExpanded ? getCustomTotalReferencedSectionIds() : undefined;
	for (const column of resultColumns) {
		for (const section of resultSections) {
			if (section.isCustomTotal) continue;
			if (!expandedSectionSet.value.has(section.id) && !customTotalRefs?.has(section.id)) {
				markSectionDirty(section.id, column.id);
				continue;
			}
			const rows = toValue(section.rows);
			if (rows) {
				for (const row of rows) {
					computeSectionRowColumn(section, row, column);
				}
			}
			dirtySections.get(section.id)?.delete(column.id);
		}
		if (customTotalExpanded) {
			computeCustomTotalColumn(column);
			dirtySections.get(ResultSectionId.CustomTotal)?.delete(column.id);
		} else if (computedResults.has(ResultSectionId.CustomTotal)) {
			markSectionDirty(ResultSectionId.CustomTotal, column.id);
		}
	}
	refreshActiveRowComparisons();
}

function recalculateColumn(column: IDamageResultTableColumn) {
	addComputedColumnSources(column);
	const customTotalExpanded = expandedSectionSet.value.has(ResultSectionId.CustomTotal);
	const customTotalRefs = customTotalExpanded ? getCustomTotalReferencedSectionIds() : undefined;

	for (const section of resultSections) {
		if (section.isCustomTotal) continue;
		if (!expandedSectionSet.value.has(section.id) && !customTotalRefs?.has(section.id)) {
			markSectionDirty(section.id, column.id);
			continue;
		}
		const rows = toValue(section.rows);
		if (rows) {
			for (const row of rows) {
				computeSectionRowColumn(section, row, column);
			}
		}
		dirtySections.get(section.id)?.delete(column.id);
	}
	if (customTotalExpanded) {
		computeCustomTotalColumn(column);
		dirtySections.get(ResultSectionId.CustomTotal)?.delete(column.id);
	} else if (computedResults.has(ResultSectionId.CustomTotal)) {
		markSectionDirty(ResultSectionId.CustomTotal, column.id);
	}
	refreshActiveRowComparisons();
}

function addComputedColumnSources(column: IDamageResultTableColumn) {
	if (column.source.value) {
		column._computedSource = column.source.value.clone({}, true);
		column._computedSource.champion.value = column.source.value.champion.value;
	} else {
		column._computedSource = undefined;
	}

	if (column.target.value) {
		column._computedTarget = column.target.value.clone({}, true);
		column._computedTarget.champion.value = column.target.value.champion.value;
		column._computedTarget._seedComputedStatsFrom(column.target.value);
		if (column.source.value) {
			const revBeforeEffects = column._computedTarget._rev;
			applyEffectsFromTo(column.source.value, column._computedTarget);
			const effectsAdded = column._computedTarget._rev !== revBeforeEffects;
			column._computedTarget.calculationDamageTarget.value = column.source.value;
			column._computedSource!.calculationDamageTarget.value = column._computedTarget;
			column._computedSource!._seedComputedStatsFrom(column.source.value);
			if (!effectsAdded) {
				column._computedTarget._seedComputedStatsFrom(column.target.value);
			}
		}
	} else {
		column._computedTarget = undefined;
		if (column.source.value) {
			column._computedSource!._seedComputedStatsFrom(column.source.value);
		}
	}
}

const cleanableColumnsSections = computed<[[index: number, column: IDamageResultTableColumn][], [index: number, section: IDamageResultTableSection][]]>(() => {
	const anyColumnFilled = resultColumns.some((column) => column.source.value || column.target.value);
	const columns = (resultColumns.map((column, index) => [index, column]) as [number, IDamageResultTableColumn][]).filter(([index, column]) => (anyColumnFilled ? !column.source.value && !column.target.value : index));

	const sections = (resultSections.map((section, index) => [index, section]) as [number, IDamageResultTableSection][]).filter(([, section]) => {
		if (section.abilityId.type === 'all') {
			return section.id === ResultSectionId.CustomTotal
				? !customTotalRowIds.value.length
				: !toValue(section.rows).length || (section.id === ResultSectionId.CustomValue && (section.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value.some((row) => !row.value));
		} else if (section.abilityId.type === AbilityType.item) {
			return !resultColumns.some((column) => column.source.value?.items.value.some((item) => item?.id === section.abilityId.id) || column.target.value?.items.value.some((item) => item?.id === section.abilityId.id));
		} else if (section.abilityId.type === AbilityType.champion) {
			return !resultColumns.some((column) => column.source.value?.listedChampion.value?.id === section.abilityId.id || column.target.value?.listedChampion.value?.id === section.abilityId.id);
		} else if (section.abilityId.type === AbilityType.effect) {
			return !resultColumns.some(
				(column) =>
					column.source.value?.appliedEffects.value.some((effect) => effect.abilityId.id === section.abilityId.id) ||
					column.source.value?.effectsAppliedToTarget.value.some((effectEntry) => effectEntry[0].id === section.abilityId.id) ||
					column.source.value?.effectsApplicableToSelf.value.some((effectEntry) => effectEntry[0].id === section.abilityId.id) ||
					column.target.value?.appliedEffects.value.some((effect) => effect.abilityId.id === section.abilityId.id) ||
					column.target.value?.effectsApplicableToSelf.value.some((effectEntry) => effectEntry[0].id === section.abilityId.id),
			);
		}

		/* this could consider dragon stacks too but atm only souls have abilities that can be added to results */
		return !resultColumns.some((column) => column.source.value?.dragonSoul.value === section.abilityId.id || column.target.value?.dragonSoul.value === section.abilityId.id);
	});

	return [columns, sections];
});

function cleanupUnused() {
	for (let i = cleanableColumnsSections.value[0].length - 1; i >= 0; i--) {
		const [columnIndex, column] = cleanableColumnsSections.value[0][i]!;
		for (const section of computedResults.values()) {
			for (const row of section.rows.values()) {
				row.columns.delete(column.id);
			}
		}
		clearColumnFromDirtySections(column.id);
		if (hoveredColumn === column) hoveredColumn = undefined;
		if (focusedColumn === column) focusedColumn = undefined;
		resultColumns.splice(columnIndex, 1);
	}
	syncActiveColumnSources();
	refreshActiveRowComparisons();

	for (let i = cleanableColumnsSections.value[1].length - 1; i >= 0; i--) {
		const [sectionIndex, section] = cleanableColumnsSections.value[1][i]!;
		let removeSection = true;
		let customTotalChanged = false;
		if (section.id === ResultSectionId.CustomValue) {
			const rows = section.rows as Ref<IDamageResultTableSectionCustomValueRow[]>;
			for (let i = rows.value.length - 1; i >= 0; i--) {
				const row = rows.value[i]!;
				if (row.value) {
					removeSection = false;
					continue;
				}
				const cTotalIndex = customTotalRowIds.value.indexOf(`${ResultSectionId.CustomValue}*${row.id}`);
				if (~cTotalIndex) {
					customTotalRowIds.value.splice(cTotalIndex, 1);
					customTotalChanged = true;
				}
				rows.value.splice(i, 1);
				computedResults.get(ResultSectionId.CustomValue)?.rows.delete(row.id);
			}
		}
		if (removeSection) {
			removeResultsSection(sectionIndex, true);
		} else if (customTotalChanged) {
			recomputeCustomTotal();
		}
	}
}

let hoveredColumn: IDamageResultTableColumn | undefined;
let focusedColumn: IDamageResultTableColumn | undefined;
const activeHighlightedSourceIds = new Set<string>();

function syncActiveColumnSources() {
	const active = hoveredColumn ?? focusedColumn;
	highlightedColumnId.value = active?.id;

	const nextSourceId = active?.source.value?.id;
	const nextTargetId = active?.target.value?.id;

	for (const id of activeHighlightedSourceIds) {
		if (id !== nextSourceId && id !== nextTargetId) {
			highlightedDamageSources.remove(id);
			activeHighlightedSourceIds.delete(id);
		}
	}
	if (nextSourceId && !activeHighlightedSourceIds.has(nextSourceId)) {
		highlightedDamageSources.add(nextSourceId);
		activeHighlightedSourceIds.add(nextSourceId);
	}
	if (nextTargetId && !activeHighlightedSourceIds.has(nextTargetId)) {
		highlightedDamageSources.add(nextTargetId);
		activeHighlightedSourceIds.add(nextTargetId);
	}
}

const highlightedColumnIds = computed<Set<string>>(() => {
	const activeColId = highlightedColumnId.value;
	const set = new Set<string>();
	if (activeColId) {
		set.add(activeColId);
		return set;
	}
	const activeSources = highlightedDamageSources.value.value;
	for (const column of resultColumns) {
		if ((column.source.value && activeSources.includes(column.source.value.id)) || (column.target.value && activeSources.includes(column.target.value.id))) {
			set.add(column.id);
		}
	}
	return set;
});

const tableHighlightHeight = ref(0);

const highlightedColumnOverlays = computed(() => {
	const ids = highlightedColumnIds.value;
	if (!ids.size) {
		return [];
	}
	const flipped = flipResults.value;
	const { controls, header, result } = colW.value;
	const height = tableHighlightHeight.value || tableEl.value?.offsetHeight || 0;
	const overlays: { id: string; left: number; width: number; height: number; backgroundImage: string }[] = [];
	for (let i = 0; i < resultColumns.length; i++) {
		const column = resultColumns[i]!;
		if (!ids.has(column.id)) {
			continue;
		}
		const srcClr = (flipped ? column.target.value?.color : column.source.value?.color) ?? 'white';
		const tgtClr = (flipped ? column.source.value?.color : column.target.value?.color) ?? 'white';
		overlays.push({
			id: column.id,
			left: controls + header + i * result,
			width: result,
			height,
			backgroundImage: `linear-gradient(to right,oklch(from ${srcClr} l c h / 0.12),oklch(from ${tgtClr} l c h / 0.12))`,
		});
	}
	return overlays;
});

let activeComparisonRowEl: HTMLTableRowElement | undefined;
let activeComparisonColId: string | undefined;
const activeComparisonSpans: HTMLElement[] = [];

function clearActiveRowComparisons() {
	for (let i = 0; i < activeComparisonSpans.length; i++) {
		const span = activeComparisonSpans[i]!;
		span.removeAttribute('data-higher');
		span.removeAttribute('data-lower');
	}
	activeComparisonSpans.length = 0;
	activeComparisonRowEl = undefined;
	activeComparisonColId = undefined;
}

function applyRowComparisons(tr: HTMLTableRowElement, activeColId: string) {
	const secId = tr.dataset.secId;
	const rowId = tr.dataset.rowId;
	if (!secId || !rowId) {
		clearActiveRowComparisons();
		return;
	}

	if (activeComparisonRowEl && activeComparisonRowEl !== tr) {
		for (let i = 0; i < activeComparisonSpans.length; i++) {
			const span = activeComparisonSpans[i]!;
			span.removeAttribute('data-higher');
			span.removeAttribute('data-lower');
		}
		activeComparisonSpans.length = 0;
	}

	activeComparisonRowEl = tr;
	activeComparisonColId = activeColId;
	activeComparisonSpans.length = 0;

	const computedRow = computedResults.get(secId)?.rows.get(rowId);
	const baseVal = computedRow?.columns.get(activeColId)?.numberValue;
	const meta = secId === ResultSectionId.Stats ? CHAMPION_STAT_META[rowId as IChampionStatName] : undefined;
	const mult = meta?.isPercentage ? 100 : 1;

	const cells = tr.cells;
	for (let i = 0; i < cells.length; i++) {
		const td = cells[i]!;
		const colIdxStr = td.dataset.colIdx;
		if (colIdxStr === undefined) continue;
		const span = td.firstElementChild as HTMLElement | null;
		if (!span) continue;

		const col = resultColumns[Number(colIdxStr)];
		const otherVal = col && col.id !== activeColId ? computedRow?.columns.get(col.id)?.numberValue : undefined;
		if (baseVal !== undefined && otherVal !== undefined) {
			const diff = roundNumber((otherVal - baseVal) * mult);
			if (diff !== 0 && !Number.isNaN(diff)) {
				if (diff < 0) {
					span.setAttribute('data-lower', String(diff));
					span.removeAttribute('data-higher');
				} else {
					span.setAttribute('data-higher', String(diff));
					span.removeAttribute('data-lower');
				}
				activeComparisonSpans.push(span);
				continue;
			}
		}
		span.removeAttribute('data-higher');
		span.removeAttribute('data-lower');
	}
}

function refreshActiveRowComparisons() {
	if (activeComparisonRowEl && activeComparisonColId) {
		if (!activeComparisonRowEl.isConnected) {
			clearActiveRowComparisons();
		} else {
			applyRowComparisons(activeComparisonRowEl, activeComparisonColId);
		}
	}
}

function onTableMouseover(event: MouseEvent) {
	const td = (event.target as HTMLElement | null)?.closest<HTMLTableCellElement>('td[data-col-idx]');
	if (!td) {
		if (hoveredColumn !== undefined) {
			hoveredColumn = undefined;
			syncActiveColumnSources();
		}
		if (activeComparisonRowEl) {
			clearActiveRowComparisons();
		}
		return;
	}

	const column = resultColumns[Number(td.dataset.colIdx)];
	if (hoveredColumn !== column) {
		hoveredColumn = column;
		syncActiveColumnSources();
	}

	const tr = td.parentElement as HTMLTableRowElement | null;
	if (tr?.dataset.rowId && column) {
		if (activeComparisonRowEl !== tr || activeComparisonColId !== column.id) {
			applyRowComparisons(tr, column.id);
		}
	} else if (activeComparisonRowEl) {
		clearActiveRowComparisons();
	}
}

function onTableMouseleave() {
	if (hoveredColumn !== undefined) {
		hoveredColumn = undefined;
		syncActiveColumnSources();
	}
	if (activeComparisonRowEl) {
		clearActiveRowComparisons();
	}
}

function onTableFocusin(event: FocusEvent) {
	const td = (event.target as HTMLElement | null)?.closest<HTMLTableCellElement>('thead td[data-col-idx]');
	const column = td ? resultColumns[Number(td.dataset.colIdx)] : undefined;
	if (focusedColumn !== column) {
		focusedColumn = column;
		syncActiveColumnSources();
	}
}

function onTableFocusout(event: FocusEvent) {
	const nextTarget = event.relatedTarget as HTMLElement | null;
	const nextTd = nextTarget && tableEl.value?.contains(nextTarget) ? nextTarget.closest<HTMLTableCellElement>('thead td[data-col-idx]') : null;
	const column = nextTd ? resultColumns[Number(nextTd.dataset.colIdx)] : undefined;
	if (focusedColumn !== column) {
		focusedColumn = column;
		syncActiveColumnSources();
	}
}

function moveResultColumn(fromIndex: number, toIndex: number, copy: boolean) {
	const column: IDamageResultTableColumn = copy
		? {
				id: crypto.randomUUID(),
				source: shallowRef(resultColumns[fromIndex]!.source.value),
				target: shallowRef(resultColumns[fromIndex]!.target.value),
			}
		: resultColumns.splice(fromIndex, 1)[0]!;

	resultColumns.splice(toIndex, 0, column);
	if (copy) {
		addComputedColumnSources(column);
		addComputedColumn(column);
	}
	debouncedSaveState();
	nextTick(() => tutorialEvent('resultsColumnMoved', { resultColumn: column.id }));
}

interface IColumnDragCache {
	wrapper: HTMLElement;
	startScrollLeft: number;
	scrollLeft: number;
	startWinScrollX: number;
	winScrollX: number;
	cols: { left: number; width: number }[];
	seams: number[];
}

interface ISectionDragCache {
	wrapper: HTMLElement;
	startScrollTop: number;
	scrollTop: number;
	startWinScrollY: number;
	winScrollY: number;
	sections: { top: number; height: number }[];
	seams: number[];
}

let columnDraggedFromIndex: number | undefined;
let columnDragCache: IColumnDragCache | undefined;
let sectionDraggedFromIndex: number | undefined;
let sectionDragCache: ISectionDragCache | undefined;
let activeDropAxis: 'col' | 'row' | undefined;
let activeDropIndex: number | undefined;

function hideResultsDropIndicator() {
	if (activeDropIndex === undefined && activeDropAxis === undefined) return;
	activeDropAxis = undefined;
	activeDropIndex = undefined;
	if (dropIndicator.value) {
		dropIndicator.value.hidden = true;
	}
}

function showResultsDropIndicator(axis: 'col' | 'row', toIndex: number, seams: number[]) {
	if (activeDropAxis === axis && activeDropIndex === toIndex) return;
	const el = dropIndicator.value;
	if (!el) return;
	const seam = seams[toIndex];
	if (seam === undefined) {
		hideResultsDropIndicator();
		return;
	}
	activeDropAxis = axis;
	activeDropIndex = toIndex;
	const edge = toIndex === 0 ? 'start' : toIndex === seams.length - 1 ? 'end' : 'middle';
	el.dataset.edge = edge;
	el.style.transform = axis === 'col' ? `translate3d(${seam}px, 0, 0)` : `translate3d(0, ${seam}px, 0)`;
	el.hidden = false;
}

function onColumnDragScroll() {
	if (columnDragCache) {
		columnDragCache.scrollLeft = columnDragCache.wrapper.scrollLeft;
		columnDragCache.winScrollX = window.scrollX;
	}
}

function onSectionDragScroll() {
	if (sectionDragCache) {
		sectionDragCache.scrollTop = sectionDragCache.wrapper.scrollTop;
		sectionDragCache.winScrollY = window.scrollY;
	}
}
function onResultColumnDragstart(index: number, event: DragEvent) {
	event.dataTransfer!.effectAllowed = globalKeyModifiers.value.alt ? 'copy' : 'move';
	columnDraggedFromIndex = index;

	const table = tableEl.value;
	const wrapper = table?.parentElement;
	if (table && wrapper && table.tHead) {
		const tableRect = table.getBoundingClientRect();
		const theadRect = table.tHead.getBoundingClientRect();
		const headerCells = table.tHead.rows[1]?.querySelectorAll<HTMLTableCellElement>('td[data-col-idx]');
		const cols: { left: number; width: number }[] = [];
		const rects: DOMRect[] = [];
		if (headerCells) {
			for (let i = 0; i < headerCells.length; i++) {
				const rect = headerCells[i]!.getBoundingClientRect();
				rects.push(rect);
				cols.push({ left: rect.left, width: rect.width });
			}
		}
		const seams: number[] = [];
		if (rects.length) {
			seams.push(rects[0]!.left - tableRect.left);
			for (let i = 1; i < rects.length; i++) {
				seams.push((rects[i - 1]!.right + rects[i]!.left) / 2 - tableRect.left);
			}
			seams.push(rects[rects.length - 1]!.right - tableRect.left);
		}
		const startScrollLeft = wrapper.scrollLeft;
		const startWinScrollX = window.scrollX;
		columnDragCache = {
			wrapper,
			startScrollLeft,
			scrollLeft: startScrollLeft,
			startWinScrollX,
			winScrollX: startWinScrollX,
			cols,
			seams,
		};
		wrapper.addEventListener('scroll', onColumnDragScroll, { passive: true });
		window.addEventListener('scroll', onColumnDragScroll, { passive: true });
		const indicator = dropIndicator.value;
		if (indicator) {
			indicator.dataset.axis = 'col';
			indicator.style.width = '';
			indicator.style.height = `${tableRect.height}px`;
			indicator.style.setProperty('--caret-top', `${theadRect.top - tableRect.top}px`);
		}
	}

	const el = (event.target as HTMLElement).closest('div')!;
	event.dataTransfer!.setDragImage(el, 0, 0);
	event.currentTarget && (event.currentTarget as Node).addEventListener('dragend', endResultColumnDrag, { once: true });
}

function getColumnDropIndex(event: DragEvent, index: number): [toIndex: number | undefined, fromIndex: number | undefined] {
	const fromIndex = columnDraggedFromIndex;
	if (fromIndex === undefined || fromIndex === index || !columnDragCache) {
		return [undefined, undefined];
	}
	if (index === fromIndex - 1) {
		return [index, fromIndex];
	}
	if (index === fromIndex + 1) {
		return [index + 1, fromIndex];
	}
	const col = columnDragCache.cols[index];
	if (!col) {
		return [undefined, undefined];
	}
	const dx = columnDragCache.scrollLeft - columnDragCache.startScrollLeft + (columnDragCache.winScrollX - columnDragCache.startWinScrollX);
	const posInEl = event.clientX - (col.left - dx);
	return [posInEl < col.width / 2 ? index : index + 1, fromIndex];
}

function endResultColumnDrag() {
	columnDraggedFromIndex = undefined;
	if (columnDragCache) {
		columnDragCache.wrapper.removeEventListener('scroll', onColumnDragScroll);
		window.removeEventListener('scroll', onColumnDragScroll);
		columnDragCache = undefined;
	}
	hideResultsDropIndicator();
}

function moveResultSection(fromIndex: number, toIndex: number) {
	const [section] = resultSections.splice(fromIndex, 1);
	resultSections.splice(toIndex, 0, section!);
	debouncedSaveState();
	nextTick(() => tutorialEvent('resultsSectionAdjusted', { resultSection: section!.id }));
}

function startResultSectionDrag(event: DragEvent, index: number) {
	event.dataTransfer!.effectAllowed = 'move';
	sectionDraggedFromIndex = index;

	const table = tableEl.value;
	const wrapper = table?.parentElement;
	if (table && wrapper) {
		const tableRect = table.getBoundingClientRect();
		const tbodies = table.tBodies;
		const sections: { top: number; height: number }[] = [];
		const bottoms: number[] = [];
		for (let i = 0; i < tbodies.length; i += 2) {
			const headerTbody = tbodies[i];
			const bodyTbody = tbodies[i + 1];
			if (!headerTbody) continue;
			const rect1 = headerTbody.getBoundingClientRect();
			const rect2 = bodyTbody && !bodyTbody.hidden ? bodyTbody.getBoundingClientRect() : rect1;
			/* section header row is sticky, this should take care of top of body possibly being above header */
			const top = rect2.top < rect1.top ? rect1.top : Math.min(rect1.top, rect2.top);
			const bottom = Math.max(rect1.bottom, rect2.bottom);
			sections.push({ top, height: bottom - top });
			bottoms.push(bottom);
		}
		const seams: number[] = [];
		if (sections.length) {
			seams.push(sections[0]!.top - tableRect.top);
			for (let i = 1; i < sections.length; i++) {
				seams.push((bottoms[i - 1]! + sections[i]!.top) / 2 - tableRect.top);
			}
			seams.push(bottoms[bottoms.length - 1]! - tableRect.top);
		}
		const startScrollTop = wrapper.scrollTop;
		const startWinScrollY = window.scrollY;
		sectionDragCache = {
			wrapper,
			startScrollTop,
			scrollTop: startScrollTop,
			startWinScrollY,
			winScrollY: startWinScrollY,
			sections,
			seams,
		};
		wrapper.addEventListener('scroll', onSectionDragScroll, { passive: true });
		window.addEventListener('scroll', onSectionDragScroll, { passive: true });
		const indicator = dropIndicator.value;
		if (indicator) {
			indicator.dataset.axis = 'row';
			indicator.style.width = `${tableRect.width}px`;
			indicator.style.height = '';
		}
	}

	const el = (event.target as HTMLElement).closest('tr')!;
	event.dataTransfer!.setDragImage(el, 0, 0);
	event.currentTarget && (event.currentTarget as Node).addEventListener('dragend', endResultSectionDrag, { once: true });
}

function getSectionDropIndex(event: DragEvent, index: number): [toIndex: number | undefined, fromIndex: number | undefined] {
	const fromIndex = sectionDraggedFromIndex;
	if (fromIndex === undefined || fromIndex === index || !sectionDragCache) {
		return [undefined, undefined];
	}
	if (index === fromIndex - 1) {
		return [index, fromIndex];
	}
	if (index === fromIndex + 1) {
		return [index + 1, fromIndex];
	}
	const sec = sectionDragCache.sections[index];
	if (!sec) {
		return [undefined, undefined];
	}
	const dy = sectionDragCache.scrollTop - sectionDragCache.startScrollTop + (sectionDragCache.winScrollY - sectionDragCache.startWinScrollY);
	const posInEl = event.clientY - (sec.top - dy);
	return [posInEl < sec.height / 2 ? index : index + 1, fromIndex];
}

function endResultSectionDrag() {
	sectionDraggedFromIndex = undefined;
	if (sectionDragCache) {
		sectionDragCache.wrapper.removeEventListener('scroll', onSectionDragScroll);
		window.removeEventListener('scroll', onSectionDragScroll);
		sectionDragCache = undefined;
	}
	hideResultsDropIndicator();
}

function onTableDragMove(event: DragEvent, isDragover: boolean) {
	if (columnDraggedFromIndex !== undefined && columnDragCache) {
		const td = (event.target as HTMLElement | null)?.closest<HTMLTableCellElement>('td[data-col-idx]');
		if (!td) {
			hideResultsDropIndicator();
			return;
		}
		const [toIndex] = getColumnDropIndex(event, Number(td.dataset.colIdx));
		if (toIndex !== undefined) {
			isDragover && event.preventDefault();
			showResultsDropIndicator('col', toIndex, columnDragCache.seams);
		} else {
			hideResultsDropIndicator();
		}
	} else if (sectionDraggedFromIndex !== undefined && sectionDragCache) {
		const tbody = (event.target as HTMLElement | null)?.closest<HTMLTableSectionElement>('tbody[data-sec-idx]');
		if (!tbody) {
			hideResultsDropIndicator();
			return;
		}
		const [toIndex] = getSectionDropIndex(event, Number(tbody.dataset.secIdx));
		if (toIndex !== undefined) {
			isDragover && event.preventDefault();
			showResultsDropIndicator('row', toIndex, sectionDragCache.seams);
		} else {
			hideResultsDropIndicator();
		}
	}
}

function onTableDragleave(event: DragEvent) {
	if (columnDraggedFromIndex === undefined && sectionDraggedFromIndex === undefined) return;
	const related = event.relatedTarget as Node | null;
	if (!related || !tableEl.value?.contains(related)) {
		hideResultsDropIndicator();
	}
}

function onTableDrop(event: DragEvent) {
	if (columnDraggedFromIndex !== undefined && columnDragCache) {
		const td = (event.target as HTMLElement | null)?.closest<HTMLTableCellElement>('td[data-col-idx]');
		const [toIndex, fromIndex] = td ? getColumnDropIndex(event, Number(td.dataset.colIdx)) : [undefined, undefined];
		endResultColumnDrag();
		if (toIndex === undefined || fromIndex === undefined) {
			return;
		}

		if (globalKeyModifiers.value.alt) {
			const column: IDamageResultTableColumn = {
				id: crypto.randomUUID(),
				source: shallowRef(resultColumns[fromIndex]!.source.value),
				target: shallowRef(resultColumns[fromIndex]!.target.value),
			};
			resultColumns.splice(toIndex, 0, column);
			addComputedColumnSources(column);
			addComputedColumn(column);
			debouncedSaveState();
			nextTick(() => tutorialEvent('resultsColumnMoved', { resultColumn: column.id }));
			return;
		}

		const [column] = resultColumns.splice(fromIndex, 1);
		const adjustedIndex = fromIndex < toIndex ? toIndex - 1 : toIndex;
		resultColumns.splice(adjustedIndex, 0, column!);
		debouncedSaveState();
		nextTick(() => tutorialEvent('resultsColumnMoved', { resultColumn: column!.id }));
	} else if (sectionDraggedFromIndex !== undefined && sectionDragCache) {
		const tbody = (event.target as HTMLElement | null)?.closest<HTMLTableSectionElement>('tbody[data-sec-idx]');
		const [toIndex, fromIndex] = tbody ? getSectionDropIndex(event, Number(tbody.dataset.secIdx)) : [undefined, undefined];
		endResultSectionDrag();
		if (toIndex === undefined || fromIndex === undefined) {
			return;
		}

		const [section] = resultSections.splice(fromIndex, 1);
		const adjustedIndex = fromIndex < toIndex ? toIndex - 1 : toIndex;
		resultSections.splice(adjustedIndex, 0, section!);
		debouncedSaveState();
		nextTick(() => tutorialEvent('resultsSectionAdjusted', { resultSection: section!.id }));
	}
}

const { addItemTooltipViewListeners, removeItemTooltipViewListeners } = useItemHoverTooltipView('Inventory');

function sectionHasTooltip(section: IDamageResultTableSection) {
	return toValue(section.hoverTooltipData);
}

let hoveredSectionType: undefined | IDamageResultTableSection['abilityId']['type'];
let hoveredSectionPopoverEl: HTMLElement | undefined;
let hoveredSectionBodyEl: HTMLElement | undefined;
let hoveredSectionHeaderRowEl: HTMLElement | undefined;

const { bind: bindSectionHoverTooltip } = useHoverTooltip<{ section: IDamageResultTableSection; fromCustom?: boolean }>({
	el: () => hoveredSectionPopoverEl,
	beforeShow({ section, fromCustom }, trigger) {
		const popover = (fromCustom ? document.getElementById(`results-header-${section.id}`) : trigger)?.querySelector<HTMLElement>('[popover]');
		if (popover) {
			if (fromCustom) {
				popover.style.setProperty('position-anchor', '--custom-total-section-header');
				hoveredSectionHeaderRowEl?.style.removeProperty('anchor-name');
				hoveredSectionHeaderRowEl = undefined;
			} else {
				/* styles are applied based on `[style]` */
				popover.removeAttribute('style');
				const headerRowEl = document.getElementById(`results-header-row-${section.id}`) ?? undefined;
				if (headerRowEl !== hoveredSectionHeaderRowEl) {
					hoveredSectionHeaderRowEl?.style.removeProperty('anchor-name');
					hoveredSectionHeaderRowEl = headerRowEl;
					hoveredSectionHeaderRowEl?.style.setProperty('anchor-name', '--section-header-row');
				}
			}
			const bodyEl = document.getElementById(`results-body-${fromCustom ? ResultSectionId.CustomTotal : section.id}`) ?? undefined;
			if (bodyEl !== hoveredSectionBodyEl) {
				hoveredSectionBodyEl?.style.removeProperty('anchor-name');
				hoveredSectionBodyEl = bodyEl;
				hoveredSectionBodyEl?.style.setProperty('anchor-name', '--results-section-body');
			}
			hoveredSectionType = section.abilityId.type;
			hoveredSectionPopoverEl = popover;
			return true;
		}
	},
	onShow() {
		hoveredSectionType === 'item' && addItemTooltipViewListeners();
	},
	onHide() {
		hoveredSectionHeaderRowEl?.style.removeProperty('anchor-name');
		hoveredSectionHeaderRowEl = undefined;
		hoveredSectionBodyEl?.style.removeProperty('anchor-name');
		hoveredSectionBodyEl = undefined;
		hoveredSectionPopoverEl = undefined;
		hoveredSectionType === 'item' && removeItemTooltipViewListeners();
	},
});

interface IColumnAddableOption {
	championOptionIndex?: number;
	itemOptionsIndexes: number[];
}

const columnAddableSourceOptions = computed<IColumnAddableOption[]>(() => resultColumns.map((column) => columnAddableOption(column.source.value)));
const columnAddableTargetOptions = computed<IColumnAddableOption[]>(() => resultColumns.map((column) => columnAddableOption(column.target.value)));

function columnAddableOption(damageSource?: DamageSource): IColumnAddableOption {
	const rv: IColumnAddableOption = {
		championOptionIndex: undefined,
		itemOptionsIndexes: [],
	};

	if (damageSource?.champion.value) {
		rv.championOptionIndex = damageSectionOptions.value.findIndex((option) => option.type === 'champion' && option.optionId === damageSource!.champion.value!.id);
		if (rv.championOptionIndex === -1) {
			rv.championOptionIndex = undefined;
		}
	}

	const itemOptions = damageSectionOptions.value.findLast((option) => option.type === 'item');
	rv.itemOptionsIndexes =
		damageSource && itemOptions
			? (damageSource!.items.value.map((item) => (item ? itemOptions.abilities.findIndex((ability) => (ability.id as IGameAbilityId).id === item.id) : undefined)).filter((index) => index !== undefined && ~index) as number[])
			: [];

	return rv;
}

async function addColumnAbilities(columnIndex: number, isSource: boolean) {
	const { championOptionIndex } = (isSource ? columnAddableSourceOptions : columnAddableTargetOptions).value[columnIndex]!;
	const option = damageSectionOptions.value[championOptionIndex!];
	if (option) {
		for (let i = option.abilities.length - 1; i >= 0; i--) {
			addResultsSection(option.abilities[i]!.id, option.abilities[i]!.name);
		}
	}
	debouncedSaveState();
}

function addColumnItems(columnIndex: number, isSource: boolean) {
	const { itemOptionsIndexes } = (isSource ? columnAddableSourceOptions : columnAddableTargetOptions).value[columnIndex]!;
	const option = damageSectionOptions.value.findLast((option) => option.type === 'item');
	if (option) {
		/* `addResultsSection` causes the underlying ability to disappear, which would make indexes not match so first collect the relevant abilities then add them */
		const abilities = [];
		for (let i = itemOptionsIndexes.length - 1; i >= 0; i--) {
			const abilityIndex = itemOptionsIndexes[i]!;
			abilities.push(option.abilities[abilityIndex]!);
		}
		for (const ability of abilities) {
			addResultsSection(ability.id, ability.name);
		}
	}
	debouncedSaveState();
}

function onCustomTotalRowsChange() {
	if (!resultSections.some((section) => section === customSections.customTotal)) {
		addResultsSection(ResultSectionId.CustomTotal, customSections.customTotal.name as string, true);
	}
	recomputeCustomTotal();
	if (!expandedSections.value.includes(ResultSectionId.CustomTotal) && customTotalRowIds.value.length) {
		expandedSections.value.push(ResultSectionId.CustomTotal);
	}
	debouncedSaveState();
}

function computeCustomTotalColumn(column: IDamageResultTableColumn) {
	if (computedResults.has(ResultSectionId.CustomTotal)) {
		computeSectionRowColumn(customSections.customTotal, (customSections.customTotal.rows as IDamageResultTableSectionRow[])[0]!, column);
	}
}

function recomputeCustomTotal() {
	if (!computedResults.has(ResultSectionId.CustomTotal)) return;
	for (const refSectionId of getCustomTotalReferencedSectionIds()) {
		flushDirtySection(refSectionId);
	}
	for (const column of resultColumns) {
		computeCustomTotalColumn(column);
	}
	dirtySections.delete(ResultSectionId.CustomTotal);
	refreshActiveRowComparisons();
}

const controlButtonSize = ref(28);
const baseHeaderColWidth = ref(280);
let resizeRafId: number | undefined;

function updateColWidth() {
	/* any element that uses --manipulate-btn-size var */
	controlButtonSize.value = document.getElementById('results-remove-unused')?.getBoundingClientRect().height ?? 28;
	const controlsW = 2 * controlButtonSize.value + 12;
	/* match --fluid-164-254-t940 on the top-left select + padding/gap/add button */
	const selectW = 164 + Math.max(0, Math.min(1, (window.innerWidth - 320) / (940 - 320))) * 90;
	baseHeaderColWidth.value = Math.max(200, Math.ceil(selectW) + 68 - controlsW, Math.min(280, Math.round(window.innerWidth * 0.3)));
}

function onWindowResize() {
	if (resizeRafId === undefined) {
		resizeRafId = requestAnimationFrame(() => {
			resizeRafId = undefined;
			updateColWidth();
		});
	}
}

watch(
	tableEl,
	(el, _prev, onCleanup) => {
		if (!el) return;
		tableHighlightHeight.value = el.offsetHeight;
		const observer = new ResizeObserver((entries) => {
			const entry = entries[0];
			if (entry) {
				tableHighlightHeight.value = Math.round(entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height);
			}
		});
		observer.observe(el);
		onCleanup(() => observer.disconnect());
	},
	{ immediate: true },
);

onMounted(() => {
	window.addEventListener('resize', onWindowResize, { passive: true });
	updateColWidth();
});

onBeforeUnmount(() => {
	if (resizeRafId !== undefined) {
		cancelAnimationFrame(resizeRafId);
		resizeRafId = undefined;
	}
	window.removeEventListener('resize', onWindowResize);
});

const colW = computed(() => {
	const growUpToCols = 4;
	const n = growUpToCols - Math.min(resultColumns.length, growUpToCols);

	return {
		/* + padding left */
		controls: 2 * controlButtonSize.value + 12,
		header: Math.round(baseHeaderColWidth.value + (140 * n) / (growUpToCols + 1)),
		result: Math.round(120 + (90 * n) / (growUpToCols + 1)),
	};
});

const totalTableWidth = computed(() => colW.value.controls + colW.value.header + resultColumns.length * colW.value.result);

const maxCols = computed(() => 2 + resultColumns.length);

const { updateThumbnail } = useDamageSourceThumbnail();
let thumbnailTooltipPopoverEl: HTMLElement | null = null;

const { bind: bindThumbnailTriggerAttrs, bindPopover: bindThumbnailPopoverAttrs } = useHoverTooltip<{ index: number; isTarget?: boolean }>({
	el: () => thumbnailTooltipPopoverEl,
	beforeShow({ index, isTarget }, trigger) {
		const damageSource = resultColumns[index]![isTarget ? 'target' : 'source'].value;
		if (!damageSource) return false;
		const popover = trigger.parentElement?.lastElementChild;
		if (popover) {
			thumbnailTooltipPopoverEl = popover as HTMLElement;
			popover.firstElementChild && updateThumbnail(popover.firstElementChild as HTMLElement, damageSource);
			return true;
		}
	},
});

const variableTypeOptionNames: Partial<Record<VariableType, string>> = {
	physical: 'physical damage',
	magic: 'magic damage',
	adaptive: 'adaptive damage',
	true: 'true damage',
	heal: 'heal',
	shield: 'shield',
};

const newCustomValueRowType = ref<VariableType>(VariableType.physical);
const newCustomValueRowValue = ref<number>(0);

function submitCustomValueRow() {
	if (!computedResults.has(ResultSectionId.CustomValue)) return;
	const id = crypto.randomUUID();
	const rows = (customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value;
	rows.push({ id, name: id, type: newCustomValueRowType.value, value: newCustomValueRowValue.value });
	computeSectionRow(customSections.customValue, rows.at(-1)!);

	newCustomValueRowType.value = VariableType.physical;
	newCustomValueRowValue.value = 0;
	debouncedSaveState();
}

function computeCustomValueRow(row: IDamageResultTableSectionRow) {
	if (computedResults.has(ResultSectionId.CustomValue)) {
		computeSectionRow(customSections.customValue, row);
	}
}

function onCustomValueRowChange(row: IDamageResultTableSectionRow) {
	recomputeCustomValueRow(row);
	debouncedSaveState();
}

function recomputeCustomValueRow(row: IDamageResultTableSectionRow) {
	const computedRow = computedResults.get(ResultSectionId.CustomValue)?.rows.get(row.id);
	if (computedRow) {
		for (const column of resultColumns) {
			computeSectionRowColumn(customSections.customValue, row, column);
		}
		if (customTotalRowIds.value.includes(`${ResultSectionId.CustomValue}*${row.id}`)) {
			recomputeCustomTotal();
		} else {
			refreshActiveRowComparisons();
		}
	} else {
		console.warn('custom value row not found for recomputing', row.id);
	}
}

let currentCustomValueInputRowRef: IDamageResultTableSectionCustomValueRow | undefined;
const customValueOnInput = useNumberInput(() => [currentCustomValueInputRowRef, 'value'], false);

function updateCustomValueRowValue(rowIndex: number, event: Event) {
	(event as any).composing = false;
	const row = (customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value[rowIndex];
	if (row) {
		currentCustomValueInputRowRef = row;
		customValueOnInput(event);
		onCustomValueRowChange(row);
	}
}

function updateCustomValueRowType(rowIndex: number, event: Event) {
	const row = (customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value[rowIndex];
	if (row) {
		row.type = (event.target as HTMLInputElement).value as VariableType;
		onCustomValueRowChange(row);
	}
}

function removeCustomValueRow(rowIndex: number) {
	const row = (customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value[rowIndex];
	if (row) {
		const cTotalIndex = customTotalRowIds.value.indexOf(`${ResultSectionId.CustomValue}*${row.id}`);
		(customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value.splice(rowIndex, 1);
		computedResults.get(ResultSectionId.CustomValue)?.rows.delete(row.id);
		if (~cTotalIndex) {
			customTotalRowIds.value.splice(cTotalIndex, 1);
			recomputeCustomTotal();
		}
		debouncedSaveState();
	}
}

const anyColumnsLoading = computed(() => resultColumns.some((column) => column.source.value?.listedChampion.value && column.source.value.listedChampion.value.id !== column.source.value.champion.value?.id));

const { openDebugDialog } = useDialogs();

function openDebugOnDblclick(event: MouseEvent, damageSource?: DamageSource) {
	if (damageSource && (event.ctrlKey || event.metaKey)) {
		openDebugDialog(damageSource);
		event.preventDefault();
	}
}

for (const section of resultSections) {
	computeSection(section);
}

{
	/* restoring state, basically what app.vue does onMounted but it can do so only when it's being mounted on the index page. If page is entered from somewhere else and there's state, it will be restored but the component needs to update itself on navigation to it */
	const hydrateResultSectionPromises: Promise<void>[] = [];
	for (const section of resultSections) {
		hydrateResultSectionPromises.push(hydrateResultSection(section));
	}
	for (const cValueRow of (customSections.customValue.rows as Ref<IDamageResultTableSectionRow[]>).value) {
		computeCustomValueRow(cValueRow);
	}
	for (const column of resultColumns) {
		recalculateColumn(column);
	}
	restoreSavedCustomTotalRows.value &&
		Promise.all(hydrateResultSectionPromises).then(() => {
			restoreSavedCustomTotalRows.value?.();
			recomputeCustomTotal();
		});
}

defineExpose({
	recomputeCustomTotal,
	hydrateResultSection,
	computeCustomValueRow,
	addComputedColumn,
	recalculateColumn,
});
</script>

<template>
	<ClientOnly>
		<table
			id="results-table"
			ref="tableEl"
			:aria-busy="anyColumnsLoading"
			:data-flip-results="flipResults || undefined"
			:style="{ width: `${totalTableWidth}px` }"
			@mouseover="onTableMouseover"
			@mouseleave="onTableMouseleave"
			@focusin="onTableFocusin"
			@focusout="onTableFocusout"
			@dragenter="onTableDragMove($event, false)"
			@dragover="onTableDragMove($event, true)"
			@dragleave="onTableDragleave"
			@drop="onTableDrop"
		>
			<caption>
				comparison table
			</caption>
			<colgroup>
				<col :style="{ width: `${colW.controls}px` }" />
				<col :style="{ width: `${colW.header}px` }" />
				<col v-for="column in resultColumns" :key="column.id" :style="{ width: `${colW.result}px` }" />
			</colgroup>
			<thead>
				<tr>
					<th :width="`${colW.controls}px`" scope="col">
						<span>row controls</span>
					</th>
					<th id="results-table-header-variable" scope="col" :width="`${colW.header}px`">
						<span>variable</span>
					</th>
					<th v-for="column in resultColumns" :key="column.id" scope="col" :width="`${colW.result}px`">
						<span>
							{{ (toValue(column.source) && sourceOptions.find((option) => option[0] === toValue(column.source)!.id)?.[1]) || 'undefined source' }}
							vs
							{{ (toValue(column.target) && targetOptions.find((option) => option[0] === toValue(column.target)!.id)?.[1]) || 'undefined target' }}
						</span>
					</th>
				</tr>
				<tr>
					<td :width="`${colW.controls + colW.header}px`" colspan="2">
						<div>
							<label for="results-table-values-for" @mouseenter="tutorialEvent('flipResultsEntered', {})">
								<input id="results-table-values-for" v-model="flipResults" type="checkbox" @change="recalculateAllColumns" @focus="tutorialEvent('flipResultsEntered', {})" />
								flip target vs source
								<span aria-describedby="flip-results-info" tabindex="0" class="info-tooltip-trigger" v-bind="bindInfoTriggerAttrs(undefined, true)" @click.prevent="">
									<span>important info</span>
									<Icon class="i-ph:info-fill" />
								</span>
								<p id="flip-results-info" popover="hint" class="hover-tooltip" v-bind="bindInfoPopoverAttrs()" @click.prevent="">
									this is not equivalent to swapping <i>scoreboard's</i> <i>sources</i> with the <i>targets</i>. See the <NuxtLink to="/guide#apply-x-on-target" target="_blank" @click.stop.capture="">guide page</NuxtLink> for a more
									detailed explanation
								</p>
							</label>
							<button
								id="results-remove-unused"
								class="pretend-ui-btn"
								:disabled="!cleanableColumnsSections[0].length && !cleanableColumnsSections[1].length"
								title="remove empty columns and sections without a corresponding damage source"
								@click="cleanupUnused"
							>
								<span>remove empty columns and sections without a corresponding damage source</span>
								<Icon class="i-ph:eraser" />
							</button>
							<form @submit.prevent="submitResultsSection">
								<label for="results-table-row-new-section-ability">add section</label>
								<select id="results-table-row-new-section-ability" name="sectionOptionIndex" required :disabled="!damageSectionOptions.length">
									<option v-if="!damageSectionOptions.length">no options left</option>
									<optgroup v-for="(option, optionIndex) in damageSectionOptions" :key="option.optionId" :label="option.optionName">
										<option v-for="(ability, abilityIndex) in option.abilities" :key="typeof ability.id === 'string' ? ability.id : GameAbilityId.stringify(ability.id)" :value="`${optionIndex}-${abilityIndex}`">
											{{ ability.name }}
										</option>
									</optgroup>
								</select>
								<button id="add-section" class="pretend-ui-btn" :class="{ 'rotating-glow': !resultSections.length }" type="submit" :disabled="!damageSectionOptions.length">add</button>
							</form>
						</div>
					</td>
					<td v-for="(column, index) in resultColumns" :key="column.id" :width="`${colW.result}px`" :data-col-idx="index" :class="{ highlighted: highlightedColumnIds.has(column.id) }" :style="columnDamageSourcesColorStyles(column)">
						<div>
							<VSelect
								:id="`results-table-column-source-${index}`"
								:model-value="toValue(resultColumns[index]!.source)?.id"
								label="column's damage source"
								:options="sourceOptions"
								clearable
								:tooltip-trigger-attrs="bindThumbnailTriggerAttrs({ index, isTarget: false })"
								@update:model-value="setColumnChampion(column, damageSources, $event)"
								@dblclick="openDebugOnDblclick($event, column._computedSource)"
							>
								<img
									v-if="toValue(column.source)?.listedChampion.value"
									:src="championImage(toValue(column.source)!.listedChampion.value!.image, toValue(column.source)!.listedChampion.value!.id)"
									loading="lazy"
									:width="championImageSize(toValue(column.source)!.listedChampion.value!.id)"
									:height="championImageSize(toValue(column.source)!.listedChampion.value!.id)"
									style="--focus-brightness: 1.2"
									aria-hidden="true"
								/>
								<img v-else :src="`https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png`" width="256" height="256" style="--focus-brightness: 1.5" aria-hidden="true" />
								<template #post>
									<div popover="hint" v-bind="bindThumbnailPopoverAttrs()">
										<CalculatorDamageSourceThumbnail />
									</div>
								</template>
							</VSelect>
							<span>vs</span>
							<VSelect
								:id="`results-table-column-target-${index}`"
								:model-value="toValue(resultColumns[index]!.target)?.id"
								label="column's damage target"
								:options="targetOptions"
								clearable
								:tooltip-trigger-attrs="bindThumbnailTriggerAttrs({ index, isTarget: true })"
								@update:model-value="setColumnChampion(column, damageTargets, $event)"
								@dblclick="openDebugOnDblclick($event, column._computedTarget)"
							>
								<img
									v-if="toValue(column.target)?.listedChampion.value"
									:src="championImage(toValue(column.target)!.listedChampion.value!.image, toValue(column.target)!.listedChampion.value!.id)"
									loading="lazy"
									:width="championImageSize(toValue(column.target)!.listedChampion.value!.id)"
									:height="championImageSize(toValue(column.target)!.listedChampion.value!.id)"
									style="--focus-brightness: 1.2"
									aria-hidden="true"
								/>
								<img v-else :src="`https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png`" width="256" height="256" style="--focus-brightness: 1.5" aria-hidden="true" />
								<template #post>
									<div popover="hint" v-bind="bindThumbnailPopoverAttrs()">
										<CalculatorDamageSourceThumbnail />
									</div>
								</template>
							</VSelect>
							<button v-if="index === resultColumns.length - 1" id="add-column" class="pretend-ui-btn" @click="addResultsColumn">add column</button>
							<template v-if="index !== resultColumns.length - 1">
								<button
									title="move left, alt+click to duplicate to the left"
									class="pretend-ui-btn"
									:disabled="index === 0"
									draggable="true"
									@click="moveResultColumn(index, index + (globalKeyModifiers.alt ? 0 : -1), globalKeyModifiers.alt)"
									@dragstart="onResultColumnDragstart(index, $event)"
									@dragend="endResultColumnDrag"
								>
									<span>move left <span>(alt+click to duplicate to the left)</span></span>
									<Icon class="i-ph:arrow-left" />
								</button>
								<VMenu
									:id="`results-col-${index}`"
									:label="`column ${index + 1} actions`"
									:items="[
										['add source abilities', () => addColumnAbilities(index, true), columnAddableSourceOptions[index]?.championOptionIndex === undefined],
										['add source items', () => addColumnItems(index, true), !columnAddableSourceOptions[index]?.itemOptionsIndexes.length],
										['add target abilities', () => addColumnAbilities(index, false), columnAddableTargetOptions[index]?.championOptionIndex === undefined],
										['add target items', () => addColumnItems(index, false), !columnAddableTargetOptions[index]?.itemOptionsIndexes.length],
									]"
									title="column actions"
									class="pretend-ui-btn"
								>
									<span>actions</span>
									<Icon class="i-ph:dots-three-bold" />
								</VMenu>
								<button title="remove" class="pretend-ui-btn remove" @click="startRemovingColumn($event, index)">
									<span>remove</span>
									<Icon class="i-ph:trash" />
								</button>
								<button
									title="move right, alt+click to duplicate to the right"
									class="pretend-ui-btn"
									draggable="true"
									@click="moveResultColumn(index, index + 1, globalKeyModifiers.alt)"
									@dragstart="onResultColumnDragstart(index, $event)"
									@dragend="endResultColumnDrag"
								>
									<span>move right <span>(alt+click to duplicate to the right)</span></span>
									<Icon class="i-ph:arrow-right" />
								</button>
								<button style="display: none">restore</button>
							</template>
						</div>
					</td>
				</tr>
			</thead>
			<template v-for="(section, index) in resultSections" :key="section.id">
				<tbody :data-sec-idx="index" :aria-busy="!section.image" @mousedown="preventDoubleClickSelect" @dblclick="toggleResultsSection(section.id)">
					<tr :id="`results-header-row-${section.id}`">
						<td :headers="`results-header-${section.id}`">
							<button
								title="move up"
								class="pretend-ui-btn"
								:disabled="index === 0"
								draggable="true"
								@dblclick.stop=""
								@click.stop="moveResultSection(index, index - 1)"
								@dragstart="startResultSectionDrag($event, index)"
								@dragend="endResultSectionDrag"
							>
								<span>move up</span>
								<Icon class="i-ph:arrow-up" />
							</button>
							<button
								title="move down"
								class="pretend-ui-btn"
								draggable="true"
								:disabled="index === resultSections.length - 1"
								@dblclick.stop=""
								@click.stop="moveResultSection(index, index + 1)"
								@dragstart="startResultSectionDrag($event, index)"
								@dragend="endResultSectionDrag"
							>
								<span>move down</span>
								<Icon class="i-ph:arrow-down" />
							</button>
							<button class="pretend-ui-btn remove" :title="toValue(section.clearable) ? 'clear, shift+click to remove' : 'remove'" @dblclick.stop="" @click.stop="removeResultsSection(index, $event.shiftKey)">
								<span>{{ toValue(section.clearable) ? 'clear, shift+click to remove' : 'remove' }}</span>
								<Icon :class="toValue(section.clearable) ? 'i-ph:eraser' : 'i-ph:trash'" />
							</button>
							<button
								:title="expandedSectionSet.has(section.id) ? 'collapse' : 'expand'"
								class="pretend-ui-btn"
								:aria-expanded="expandedSectionSet.has(section.id)"
								:aria-controls="`results-body-${section.id}`"
								@dblclick.stop=""
								@click.stop="toggleResultsSection(section.id)"
							>
								<span>
									{{ expandedSectionSet.has(section.id) ? 'collapse' : 'expand' }}
								</span>
								<Icon class="i-ph:caret-down" />
							</button>
						</td>
						<th :id="`results-header-${section.id}`" scope="colgroup" :colspan="1 + resultColumns.length">
							<div v-bind="sectionHasTooltip(section) ? bindSectionHoverTooltip({ section }) : undefined">
								<img v-bind="toValue(section.image) && gameImageAttrs(toValue(section.image)!, 24)" aria-hidden="true" />
								<span v-html="toValue(section.image) ? `${toValue(section.name)}${section.abilityId.type === AbilityType.effect ? ' effect' : ''}` : 'loading...'" />
								<template v-if="sectionHasTooltip(section)">
									<article v-if="section.abilityId.type === AbilityType.item" popover="hint" class="hover-tooltip champion-item" :data-expanded="isTooltipExpanded || undefined">
										<LolItemDescription v-bind="toValue(section.hoverTooltipData) as any" hover-tooltip source="Inventory" />
									</article>
									<LolChampionAbilityHoverTooltip v-else-if="section.abilityId.type === AbilityType.champion" v-bind="toValue(section.hoverTooltipData) as any" />
									<LolEffectHoverTooltip v-else-if="section.abilityId.type === AbilityType.effect" v-bind="toValue(section.hoverTooltipData) as any" />
									<LolDragonHoverTooltip v-else-if="section.abilityId.type === AbilityType.dragon" v-bind="toValue(section.hoverTooltipData) as any" />
									<article v-else-if="typeof toValue(section.hoverTooltipData) === 'string'" popover="hint" class="hover-tooltip custom game-description info-tooltip" v-html="toValue(section.hoverTooltipData)" />
								</template>
								<template v-if="section.selectOptions?.length">
									<label :for="`results-header-select-${section.id}`">
										{{ section.selectLabel }}
									</label>
									<select :id="`results-header-select-${section.id}`" v-model="section.selectValue" @change="onSectionSelectChange(section)">
										<option v-for="[value, optionText] in section.selectOptions" :key="value" :value>
											{{ optionText }}
										</option>
									</select>
								</template>
								<template v-if="section.notImplemented">
									<span :aria-describedby="`${section.id}-tooltip-not-implemented`" tabindex="0" class="info-tooltip-trigger warning" v-bind="bindInfoTriggerAttrs(undefined, true)">
										<span>not fully implemented</span>
										<Icon class="i-ph:warning-fill" />
									</span>
									<p :id="`${section.id}-tooltip-not-implemented`" popover="hint" class="hover-tooltip" v-bind="bindInfoPopoverAttrs()">
										This ability is not fully implemented. The values shown are most likely wrong (not factoring in target's resists, champion's heal and shield power, etc.)<br />
										<NuxtLink to="/about#implemented-champions" target="_blank">list of fully implemented champions</NuxtLink>
									</p>
								</template>
							</div>
						</th>
					</tr>
				</tbody>
				<tbody :id="`results-body-${section.id}`" :data-sec-idx="index" :aria-labelledby="`results-header-${section.id}`" :hidden="!expandedSectionSet.has(section.id)" :aria-busy="!section.image">
					<template v-if="expandedSectionSet.has(section.id)">
						<tr v-if="!section.image" class="info-row">
							<td :colspan="maxCols">loading...</td>
						</tr>
						<tr v-else-if="!restoreSavedCustomTotalRows && !section.isCustomValue && (section.isCustomTotal ? computedCustomTotalRows.length < 2 : !toValue(section.rows)?.length)" class="info-row">
							<td :colspan="maxCols">
								{{ section.isCustomTotal ? 'check boxes next to variable rows to sum them' : 'no variables detected' }}
							</td>
						</tr>
						<tr
							v-for="(row, rowIndex) in section.isCustomTotal ? (computedCustomTotalRows.length > 1 ? computedCustomTotalRows : []) : toValue(section.rows)"
							:key="`${section.id}*${row.id}`"
							:class="{ unknown: row.isUnknown }"
							:data-sec-id="(row as ICustomTotalSectionRow).sectionId ?? section.id"
							:data-row-id="row.id"
						>
							<td v-if="!section.isCustomTotal && section.id !== ResultSectionId.Stats">
								<label v-if="seenCustomTotalSection">
									<span>include in custom total</span>
									<input v-model="customTotalRowIds" type="checkbox" title="include in custom total" :value="`${section.id}*${row.id}`" @change="onCustomTotalRowsChange" />
								</label>
							</td>
							<th
								scope="row"
								:colspan="section.isCustomTotal || section.id === ResultSectionId.Stats ? 2 : undefined"
								headers="results-table-header-variable"
								:data-type="(row as IDamageResultTableSectionCustomValueRow).type"
								v-bind="(row as ICustomTotalSectionRow).section && sectionHasTooltip((row as ICustomTotalSectionRow).section) ? bindSectionHoverTooltip({ section: (row as ICustomTotalSectionRow).section, fromCustom: true }) : undefined"
							>
								<img v-if="row.image" aria-hidden="true" v-bind="gameImageAttrs(row.image, 24)" />
								<div v-if="section.isCustomValue">
									<input
										:id="`value-${row.id}`"
										:value="(row as IDamageResultTableSectionCustomValueRow).value"
										type="number"
										min="0"
										step="any"
										aria-labelledby="lbl-result-custom-v-value"
										required
										@input="updateCustomValueRowValue(rowIndex, $event)"
									/>
									<select :id="`type-${row.id}`" :value="(row as IDamageResultTableSectionCustomValueRow).type" aria-labelledby="lbl-result-custom-v-select" @change="updateCustomValueRowType(rowIndex, $event)">
										<option v-for="(name, type) in variableTypeOptionNames" :value="type" :key="type">
											{{ name }}
										</option>
									</select>
									<button class="pretend-ui-btn remove" title="remove" @click="removeCustomValueRow(rowIndex)">
										<span>remove</span>
										<Icon class="i-ph:trash" />
									</button>
								</div>
								<template v-else>
									<span v-if="row.isUnknown">unknown</span>
									<template v-if="(row as IDamageResultTableSectionCustomValueRow).type">
										<span :data-type="(row as IDamageResultTableSectionCustomValueRow).type">{{ (row as IDamageResultTableSectionCustomValueRow).value }}</span>
										<span :data-type="(row as IDamageResultTableSectionCustomValueRow).type">{{ variableTypeOptionNames[(row as IDamageResultTableSectionCustomValueRow).type] }}</span>
									</template>
									<template v-else>
										{{ row.name }}
									</template>
									<span v-if="row.isCustom" :aria-describedby="`${section.id}-${row.id}-tooltip-custom`" tabindex="0" class="info-tooltip-trigger" v-bind="bindInfoTriggerAttrs(undefined, true)">
										<img src="/logo_dark.webp" alt="lolcalc logo" width="192" height="192" />
									</span>
									<p v-if="row.isCustom" :id="`${section.id}-${row.id}-tooltip-custom`" popover="hint" class="hover-tooltip" v-bind="bindInfoPopoverAttrs()">
										this variable is added by <strong>lolcalc</strong>. It's either not present in the original description or a calculated version of an existing one
									</p>
									<span v-if="row.additionalInfo" :aria-describedby="`${section.id}-${row.id}-tooltip-info`" class="info-tooltip-trigger" tabindex="0" v-bind="bindInfoTriggerAttrs(undefined, true)">
										<span>additional info</span>
										<Icon class="i-ph:info-fill" />
									</span>
									<p v-if="row.additionalInfo" :id="`${section.id}-${row.id}-tooltip-info`" popover="hint" class="hover-tooltip game-description" v-bind="bindInfoPopoverAttrs()" v-html="row.additionalInfo" />
								</template>
							</th>
							<td
								v-for="(column, cellIndex) in resultColumns"
								:key="column.id"
								:data-col-idx="cellIndex"
								:class="{
									unknown: getCell(section.id, row.id, column.id, (row as ICustomTotalSectionRow).sectionId).isUnknown,
									irrelevant: getCell(section.id, row.id, column.id, (row as ICustomTotalSectionRow).sectionId).isIrrelevant,
								}"
							>
								<span>
									{{ getCell(section.id, row.id, column.id, (row as ICustomTotalSectionRow).sectionId).value }}
								</span>
							</td>
						</tr>
						<tr v-if="section.isCustomValue" id="results-new-custom-v-row">
							<td>
								<button class="pretend-ui-btn" @click="submitCustomValueRow">add</button>
							</td>
							<th :data-type="newCustomValueRowType">
								<form @submit.prevent="submitCustomValueRow">
									<label id="lbl-result-custom-v-value" for="result-custom-v-value">value</label>
									<input id="result-custom-v-value" v-model="newCustomValueRowValue" type="number" min="0" step="any" required />
									<label id="lbl-result-custom-v-select" for="results-custom-v-select">type</label>
									<select id="results-custom-v-select" v-model="newCustomValueRowType">
										<option v-for="(name, type) in variableTypeOptionNames" :value="type" :key="type">
											{{ name }}
										</option>
									</select>
								</form>
							</th>
							<td :colspan="resultColumns.length" />
						</tr>
						<tr v-else-if="section.id === ResultSectionId.CustomTotal && restoreSavedCustomTotalRows" class="info-row">
							<td :colspan="maxCols">loading...</td>
						</tr>
					</template>
				</tbody>
			</template>
			<tfoot>
				<tr>
					<td :colspan="maxCols" :class="{ empty: !resultSections.length }"><span>Add sections you'd like to see results for</span></td>
				</tr>
			</tfoot>
		</table>
		<div
			v-for="overlay in highlightedColumnOverlays"
			:key="overlay.id"
			class="results-col-highlight"
			aria-hidden="true"
			:style="{
				width: `${overlay.width}px`,
				height: `${overlay.height}px`,
				transform: `translate3d(${overlay.left}px, 0, 0)`,
				backgroundImage: overlay.backgroundImage,
			}"
		/>
		<div ref="dropIndicator" class="results-drop-indicator" aria-hidden="true" hidden />
		<template #fallback>
			<table id="results-table" :style="{ width: `${colW.controls + colW.header + colW.result}px` }">
				<caption>
					comparison table
				</caption>
				<colgroup>
					<col :style="{ width: `${colW.controls}px` }" />
					<col :style="{ width: `${colW.header}px` }" />
					<col :style="{ width: `${colW.result}px` }" />
				</colgroup>
				<thead>
					<tr>
						<th :width="`${colW.controls}px`" scope="col">
							<span>row controls</span>
						</th>
						<th id="results-table-header-variable" scope="col" :width="`${colW.header}px`">
							<span>damage type</span>
						</th>
						<th scope="col" :width="`${colW.result}px`">
							<span> undefined source vs undefined target </span>
						</th>
					</tr>
					<tr>
						<td :width="`${colW.controls + colW.header}px`" colspan="2">
							<div>
								<label for="results-table-values-for">
									<input id="results-table-values-for" type="checkbox" />
									flip results (target vs source)
								</label>
								<button class="pretend-ui-btn">remove unused</button>
								<span aria-hidden="true">damage type</span>
							</div>
						</td>
						<td :width="`${colW.result}px`">
							<div>
								<VSelect id="results-table-column-source-0" label="column's damage source" :options="[]" clearable>
									<img :src="`https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png`" width="256" height="256" aria-hidden="true" />
								</VSelect>
								<span>vs</span>
								<VSelect id="results-table-column-target-0" label="column's damage target" :options="[]" clearable>
									<img :src="`https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png`" width="256" height="256" aria-hidden="true" />
								</VSelect>
								<button class="pretend-ui-btn">add column</button>
							</div>
						</td>
					</tr>
				</thead>
				<tbody>
					<tr>
						<td>
							<button class="pretend-ui-btn">move up</button>
							<button class="pretend-ui-btn">move down</button>
							<button class="pretend-ui-btn">move remove</button>
							<button class="pretend-ui-btn">move expand</button>
						</td>
						<th scope="colgroup" colspan="2">
							<div>
								<img src="" width="" height="" aria-hidden="true" />
								<span>loading...</span>
							</div>
						</th>
					</tr>
				</tbody>
				<tbody hidden />
				<tfoot>
					<tr>
						<td colspan="2"><span>Add sections you'd like to see results for</span></td>
					</tr>
				</tfoot>
			</table>
		</template>
	</ClientOnly>
</template>

<style>
@layer components {
	#results-table-scroll-wrapper {
		--at-apply: 'of-auto max-block-[calc(100svb-var(--mbe)-var(--section-header-my)-var(--text-xl-fontSize))] mbe-10 inline-min max-inline-full mx-auto b b-[--b-clr] relative';
		--mbe: calc(10 * var(--spacing));
		--b-clr: theme('colors.neutral.600');

		> .results-col-highlight {
			--at-apply: 'pointer-events-none absolute top-0 start-0 z-1 will-change-transform';
			contain: layout style;
		}

		> .results-drop-indicator {
			--at-apply: 'pointer-events-none absolute top-0 start-0 will-change-transform';
			contain: layout style;

			&::before,
			&::after {
				--at-apply: 'content-empty absolute size-4 bg-neutral-300';
				mask: icon('i-ph:caret-up-bold') center / 100% 100% no-repeat;
			}

			&[data-axis='col'] {
				--at-apply: 'z-6 inline-8 -ms-4';
				background-image: linear-gradient(90deg, transparent 0%, hsl(0 100% 100% / 0.2) calc(50% - 0.5px), hsl(0 100% 100%) calc(50% - 0.5px), hsl(0 100% 100%) calc(50% + 0.5px), hsl(0 100% 100% / 0.2) calc(50% + 0.5px), transparent 100%);

				&::before,
				&::after {
					top: calc(var(--caret-top, 0px) + var(--manipulate-btn-size));
				}

				&::before {
					--at-apply: 'end-[calc(50%+0.0625rem)] rotate-90';
				}

				&::after {
					--at-apply: 'start-[calc(50%+0.0625rem)] rotate-270';
				}

				&[data-edge='start'] {
					--at-apply: 'inline-4 ms-0';
					background-image: linear-gradient(90deg, hsl(0 100% 100%) 0px, hsl(0 100% 100%) 1px, hsl(0 100% 100% / 0.2) 1px, transparent 100%);

					&::before {
						--at-apply: 'hidden';
					}

					&::after {
						--at-apply: 'start-0.25';
					}
				}

				&[data-edge='end'] {
					--at-apply: 'inline-4 -ms-4';
					background-image: linear-gradient(270deg, hsl(0 100% 100%) 0px, hsl(0 100% 100%) 1px, hsl(0 100% 100% / 0.2) 1px, transparent 100%);

					&::before {
						--at-apply: 'end-0.25';
					}

					&::after {
						--at-apply: 'hidden';
					}
				}
			}

			&[data-axis='row'] {
				--at-apply: 'z-4 block-8 -mt-4';
				background-image: linear-gradient(180deg, transparent 0%, hsl(0 100% 100% / 0.2) calc(50% - 0.5px), hsl(0 100% 100%) calc(50% - 0.5px), hsl(0 100% 100%) calc(50% + 0.5px), hsl(0 100% 100% / 0.2) calc(50% + 0.5px), transparent 100%);

				&::before {
					--at-apply: 'bottom-[calc(50%+0.125rem)] start-1/2 -translate-x-1/2 rotate-180';
				}

				&::after {
					--at-apply: 'top-[calc(50%+0.125rem)] start-1/2 -translate-x-1/2';
				}

				&[data-edge='start'] {
					--at-apply: 'block-4 mt-0';
					background-image: linear-gradient(180deg, hsl(0 100% 100%) 0px, hsl(0 100% 100%) 1px, hsl(0 100% 100% / 0.2) 1px, transparent 100%);

					&::before {
						--at-apply: 'hidden';
					}

					&::after {
						--at-apply: 'top-0.5';
					}
				}

				&[data-edge='end'] {
					--at-apply: 'block-4 -mt-4';
					background-image: linear-gradient(0deg, hsl(0 100% 100%) 0px, hsl(0 100% 100%) 1px, hsl(0 100% 100% / 0.2) 1px, transparent 100%);

					&::before {
						--at-apply: 'bottom-0.5';
					}

					&::after {
						--at-apply: 'hidden';
					}
				}
			}
		}
	}

	#results-table {
		--at-apply: 'border-separate border-spacing-0 bg-[--bg-clr] block-px';
		table-layout: fixed;
		--bg-clr: theme('colors.slate.950');
		--table-ps: calc(3 * var(--spacing));
		--header-row-gap-y: calc(3 * var(--spacing));
		--header-champion-select-size: calc(10 * var(--spacing));
		--header-row-pb: calc(3 * var(--spacing));
		--header-row-pt: calc(2 * var(--spacing));
		--header-h: calc(var(--header-row-pt) + var(--header-row-pb) + var(--header-champion-select-size) + var(--header-row-gap-y) + var(--manipulate-btn-size) + 1px); /* offset by 1 px to undouble button borders */
		--section-header-row-pt: calc(2 * var(--spacing));
		--section-header-row-pb: calc(1 * var(--spacing));
		--section-header-not-first-pt: calc(6 * var(--spacing));
		--section-header-not-first-tooltip-offset-y: calc(var(--section-header-not-first-pt) - var(--section-header-row-pt));
		--ctotal-tooltip-offset-y: var(--section-header-not-first-tooltip-offset-y);
		--section-body-pb: 0px;
		--manipulate-icon-size: calc(5.5 * var(--spacing));

		&:has(> tbody:first-of-type > #results-header-row-a-cTtl) {
			--ctotal-tooltip-offset-y: 0px;
		}

		> caption {
			--at-apply: 'sr-only';
		}

		th {
			--at-apply: 'text-start font-normal';
		}

		> thead {
			--at-apply: 'sticky inset-bs-0 z-5';

			> tr:nth-child(1) > th > * {
				--at-apply: 'sr-only';
			}

			> tr:nth-child(2) {
				--at-apply: 'min-h-px h-full';

				> * {
					--at-apply: 'pt-[--header-row-pt] b-b b-[--b-clr]';
				}
			}

			> tr:nth-child(2) > td:first-child {
				--at-apply: 'ps-[--table-ps] pb-[--header-row-pb] bg-[--bg-clr] min-block-px block-inherit text-start align-top';

				> div {
					--at-apply: 'grid grid-cols-[auto_max-content] grid-rows-[auto_1fr] inline-min block-full';

					> button {
						--at-apply: 'size-[--manipulate-btn-size] grid-center justify-self-end';

						.icon {
							--at-apply: 'size-[--manipulate-icon-size]';
						}
					}

					> label {
						--at-apply: 'self-center inline-max';

						> input {
							--at-apply: 'size-[--checkbox-input-size] align-[-3.5px] me-[0.25ch]';
						}
					}

					> form {
						--at-apply: 'col-span-full grid grid-cols-subgrid rows-1 gap-x-2 self-end';

						> label {
							--at-apply: 'sr-only';
						}

						> select {
							/* make sure to more or less sync `t940` with `baseHeaderColWidth`. Also to `254` so that it aligns with the scoreboard middle divider. Not really necessary, just happened to be close */
							--at-apply: 'inline-[--fluid-164-254-t940] px-1.5 bg-white text-black';
							color-scheme: light;

							&:disabled {
								--at-apply: 'text-neutral-700 bg-neutral-200';
							}
						}

						> button {
							--at-apply: 'relative inline-max px-2 block-[--manipulate-btn-size]';
						}
					}
				}
			}

			> tr:nth-child(2) > td:not(:first-child) {
				--at-apply: 'pb-[--header-row-pb] bg-[--bg-clr] align-top';

				> div {
					--at-apply: 'grid grid-rows-[auto_1fr] relative grid-cols-[1fr_auto_min-content_min-content_auto_1fr] gap-y-[--header-row-gap-y]';
					grid-template-areas:
						'move-left manipulate manipulate remove remove move-right'
						'source source vs vs target target';
					--glow-offset-path: inset(-4px 10px -4px 10px);

					> .v-select {
						--at-apply: 'size-[--header-champion-select-size]';
						--b-width: 2px;
						anchor-name: --select;
						anchor-scope: --select;

						&:has(> select[value]) {
							--b-width: 2.5px;
						}

						&:nth-of-type(1) {
							--at-apply: 'justify-self-end';
							grid-area: source;
						}

						&:nth-of-type(2) {
							grid-area: target;
						}

						> select {
							--at-apply: 'rounded-1/2 size-full';
						}

						> label {
							--at-apply: 'rounded-1/2 size-full of-hidden bg-[--placeholder-champion-bg-clr] b-[length:--b-width]';
							border-color: var(--col-damage-source-clr, var(--ui-btn-border-clr));

							> img {
								--at-apply: 'max-w-none size-[115%] -ms-[7.5%] -mt-[7.5%]';
							}
						}

						> select:is(:hover, :focus-visible) + label {
							--at-apply: 'bg-neutral-800';

							> img {
								--at-apply: 'brightness-[--focus-brightness]';
							}
						}

						&:nth-of-type(2) > label {
							border-color: var(--col-damage-target-clr, var(--ui-btn-border-clr));
						}

						> [popover] {
							--at-apply: 'shadow';
							position-anchor: --select;
							inset-block-start: calc(anchor(end));
							justify-self: anchor-center;

							> .damage-source-thumbnail {
								/* default py is 1 but add 1px to make it align it with the bottom of manipulate buttons */
								--at-apply: 'py-1.25';
							}
						}
					}

					> span {
						--at-apply: 'pointer-events-none text-center self-center text-lg font-600 z-1 px-[0.33ch]';
						-webkit-text-stroke: black 0.15em;
						paint-order: stroke fill;
						grid-area: vs;
					}
				}

				&:not(:last-child) > div {
					anchor-scope: --v-menu-trigger;

					> button {
						--at-apply: 'grid place-items-center self-center';

						&:not(:last-child) {
							--at-apply: 'size-[--manipulate-btn-size]';

							> .icon {
								--at-apply: 'size-[--manipulate-icon-size]';
							}
						}

						&:nth-of-type(1) {
							--at-apply: 'justify-self-end -me-[1.5px]';
							grid-area: move-left;
						}

						&:nth-of-type(2) {
							--at-apply: 'justify-self-end -me-[0.5px] z-1';
							grid-area: manipulate;
						}

						&:nth-of-type(3) {
							--at-apply: 'z-1 -ms-[0.5px] z-1';
							grid-area: remove;
						}

						&:nth-of-type(4) {
							--at-apply: 'justify-self-start -ms-[1.5px]';
							grid-area: move-right;
						}

						&:nth-of-type(5) {
							--at-apply: 'absolute inset-0 -top-[--header-row-pt] h-[calc(100%+2*var(--header-row-pt))] grid place-items-center text-center text-xl font-600 backdrop-blur-2 z-10 tracking-wide focus-visible:outline-none bg-black/20';
							-webkit-text-stroke: black 0.15em;
							paint-order: stroke fill;

							&::before {
								--at-apply: 'content-empty absolute top-1/2 start-1/2 translate-center outline-auto h-7 w-[4.5em]';
							}
						}
					}

					> .v-menu {
						inset-block-start: calc(anchor(end) - 1px);
						justify-self: anchor-center;
					}
				}

				&:last-child > div {
					> button {
						&:nth-of-type(1) {
							--at-apply: 'inline-auto block-[--manipulate-btn-size] px-2 justify-self-center';
							grid-area: 1 / 1 / 2 / 7;
						}
					}
				}
			}
		}

		> tbody {
			anchor-scope: --section-header-row;

			&:not([aria-labelledby]) {
				--at-apply: 'sticky inset-bs-[calc(var(--header-h)-0.5px)] z-4 bg-[--bg-clr]';
				--tooltip-offset-y: 0px;

				> tr {
					&#results-header-row-a-cTtl {
						anchor-name: --custom-total-section-header;
					}

					> td {
						--at-apply: 'grid grid-flow-col grid-cols-2 grid-rows-2 ps-[--table-ps]';

						> button {
							--at-apply: 'size-(--manipulate-btn-size) grid-center';

							> .icon {
								--at-apply: 'size-[--manipulate-icon-size]';
							}

							&[aria-expanded='true'] > span {
								--at-apply: 'rotate-180';
							}

							&:nth-of-type(2),
							&:nth-of-type(4) {
								--at-apply: '-mt-px z-1';
							}

							&:nth-of-type(3),
							&:nth-of-type(4) {
								--at-apply: '-ms-px z-2';
							}
						}
					}

					> * {
						--at-apply: 'pt-[--section-header-row-pt] pb-[--section-header-row-pb]';
					}

					> th {
						--at-apply: 'relative';
						anchor-scope: --parent;

						> div {
							--at-apply: 'sticky inset-s-0 ps-3 inline-fit';

							> span,
							> select {
								--at-apply: 'text-lg font-500 align-middle';
							}

							> span {
								> unknown {
									color: var(--unknown-clr);
								}
							}

							> img {
								--at-apply: 'size-7 me-1.5 inline-block';
							}

							/** not implemented warning tooltip has id attribute, don't target it, just use the default info tooltip positioning (from `index.css`) */
							> [popover]:not([id]) {
								position-anchor: --section-header-row;
								inset-block-start: auto;
								inset-block-end: calc(anchor(start) - var(--tooltip-offset-y, 0px));
								position-try-fallbacks: --results-body-flip-block, --results-header-flip-block, --hover-tooltip-sheet;

								/* tooltips shown from a custom total row (the only one with style attribute) anchor to custom total's header, so match its top-padding offset instead of the source section's */
								&[style] {
									--tooltip-offset-y: var(--ctotal-tooltip-offset-y);
								}

								.hover-tooltip.effect {
									--at-apply: 'self-center';
								}
							}

							> .hover-tooltip.custom {
								--tooltip-max-w: calc(160 * var(--spacing));
							}

							> label {
								--at-apply: 'sr-only';
							}

							> select {
								--at-apply: 'px-1 ms-[0.5ch] me-2';
							}

							> .info-tooltip-trigger.warning {
								--at-apply: 'inline-block ms-2 size-5';

								&::after {
									--at-apply: 'absolute content-empty inset-x-0 inset-be-0 translate-y-full block-2.25';
								}
							}
						}
					}
				}

				/* when a section is collapsed its body is hidden and cannot be anchored to; skip the body fallback unless shown from a custom total row (which has a `style` attribute and anchors to custom total's body) */
				&:has(+ tbody[aria-labelledby][hidden]) > tr > th > div > [popover]:not([id], [style]) {
					position-try-fallbacks: --results-header-flip-block, --hover-tooltip-sheet;
				}

				&:not(:first-of-type) {
					--at-apply: 'top-[calc(var(--header-h)-var(--section-header-not-first-pt)+var(--section-header-row-pt))]';
					--tooltip-offset-y: var(--section-header-not-first-tooltip-offset-y);

					> tr > * {
						--at-apply: 'pt-[--section-header-not-first-pt]';
					}
				}
			}

			&[aria-labelledby] {
				--at-apply: 'text-neutral-200';

				> tr {
					--ps: calc(2 * var(--manipulate-btn-size));
					--at-apply: 'bg-[--bg-clr]';

					&.info-row {
						--at-apply: 'text-neutral-400 font-600';

						> td {
							--at-apply: 'relative z-2 bg-inherit';
						}
					}

					&:where(:not(.info-row, #results-new-custom-v-row)):hover {
						--at-apply: 'text-white';

						> * {
							--at-apply: 'b-[--ui-btn-border-clr]';
						}

						> td:not(.irrelevant) {
							> span[data-higher] {
								--at-apply: 'text-green-400';

								&::after {
									content: '+' attr(data-higher);
									/* static text-green-400 with brightness-70 */
									color: #049c50;
								}
							}

							> span[data-lower] {
								--at-apply: 'text-red-400';

								&::after {
									content: attr(data-lower);
									/* static text-red-400 with brightness-70 */
									color: #b24648;
								}
							}
						}
					}

					> * {
						--row-py: var(--spacing);
						--row-th-ps: var(--spacing);
						--at-apply: 'py-[--row-py] b-y b-transparent';
					}

					> th {
						--at-apply: 'hyphens-auto wrap-anywhere sticky inset-s-0 ps-[--row-th-ps] z-2 bg-inherit';
						anchor-scope: --parent;

						&[colspan] {
							--at-apply: 'ps-[calc(var(--table-ps)+var(--ps))]';
						}

						> img {
							--at-apply: 'inline-block size-[--size] align-middle -ms-[--ms] me-[calc(0.5*var(--size))]';
							--size: calc(5 * var(--spacing));
							--ms: calc(0.5 * (var(--ps) + var(--size)));
						}

						> span:not([aria-describedby], [data-type]) {
							--at-apply: 'sr-only';
						}

						> span[data-type] {
							--at-apply: 'text-[--type-clr]';

							&:first-of-type {
								--at-apply: 'font-600 bg-black px-1 py-0.5 -my-0.5 rounded-sm';
							}

							&:not(:first-of-type) {
								--at-apply: 'ms-[0.33ch]';
							}
						}
					}

					> td {
						--ctl-col-px: calc(3 * var(--spacing));
						--at-apply: 'px-[--ctl-col-px]';

						&:first-child {
							--at-apply: 'relative';

							> label {
								--at-apply: 'absolute inset-0 grid-center ms-[--table-ps]';

								> span {
									--at-apply: 'sr-only';
								}

								> input {
									--at-apply: 'size-[--checkbox-input-size]';
								}
							}
						}

						&.irrelevant {
							--at-apply: 'text-neutral-500';
						}

						&:not(.irrelevant) > span {
							--at-apply: 'relative';

							&::after {
								--at-apply: 'absolute text-xs top-1/2 -translate-y-1/2 -end-1.5 translate-x-full whitespace-nowrap';
							}
						}
					}

					&:nth-child(even) {
						/* static 5% white over --bg-clr (slate-950) */
						background-color: #0f1224;
					}
				}

				&#results-body-a-cV {
					> tr {
						--ctl-btn-gap: calc(2 * var(--spacing));

						input:not([type='checkbox']),
						select {
							--at-apply: 'ps-1.5 pe-1 leading-7 block-[--manipulate-btn-size] bg-black b b-[--type-clr]/70';
						}

						input:not([type='checkbox']) {
							/* to 930 because around there the header col reaches max width */
							--at-apply: 'inline-[--fluid-80-87-t930] -me-px';
						}

						select {
							--at-apply: 'truncate inline-full max-inline-40';
						}

						&:not(:last-child) {
							> th {
								> div {
									--at-apply: 'flex items-center inline-full';

									> button {
										--at-apply: 'shrink-0 size-[--manipulate-btn-size] ms-[--ctl-btn-gap] grid place-items-center -my-0.5';

										> .icon {
											--at-apply: 'size-[--manipulate-icon-size]';
										}
									}
								}

								input,
								select {
									--at-apply: '-my-0.5';
								}
							}
						}

						&:last-child {
							> td {
								--at-apply: 'relative z-2 bg-inherit';
							}

							button {
								--at-apply: 'leading-7 block-[--manipulate-btn-size] px-2 absolute inset-be-[--row-py] inset-s-[calc(var(--table-ps)*0.5+50%+1px)] -translate-x-1/2';
							}

							form {
								--at-apply: 'relative grid grid-rows-[auto_1fr] grid-cols-[auto_minmax(0,1fr)] grid-flow-col inline-[calc(100%)]';

								label {
									--at-apply: 'text-start';
								}
							}
						}
					}
				}
			}

			/* basic attack hover tooltip has a list of things included, style them */
			#results-header-a-ba > div > .hover-tooltip {
				#basic-attack-rows-list {
					--at-apply: 'my-[1em]';

					li {
						--at-apply: 'mbe-0';
					}
				}

				#basic-attack-implemented {
					--at-apply: 'flex';

					li {
						--at-apply: 'list-none m-0';
					}
				}
			}
		}

		> thead > tr:nth-child(2) > td:nth-child(n + 2).highlighted {
			background-image: linear-gradient(to right, oklch(from var(--col-damage-source-clr, white) l c h / 0.12), oklch(from var(--col-damage-target-clr, white) l c h / 0.12));
		}

		> thead > tr:nth-child(2) > td {
			--at-apply: 'relative';
		}

		> tfoot {
			> tr > td {
				--at-apply: 'pb-[--header-row-pt] text-neutral-300 font-500 text-start px-[--table-ps] bg-[--bg-clr] relative z-2';

				&.empty {
					--at-apply: 'py-[--vfluid-12-20]';
				}

				@media (width >= 520px) {
					& {
						--at-apply: 'text-center';
					}
				}

				> span {
					--at-apply: 'block max-inline-140';
				}

				&:not(.empty) > span {
					--at-apply: 'hidden';
				}
			}
		}
	}
}

@layer overrides {
	#results-table {
		&[data-flip-results] {
			> thead > tr:nth-child(2) > td:not(:first-child) > div {
				.v-select {
					--at-apply: 'justify-self-start';
					grid-area: target;

					&:nth-of-type(2) {
						--at-apply: 'justify-self-end';
						grid-area: source;
					}
				}
			}

			> thead > tr:nth-child(2) > td:nth-child(n + 2).highlighted {
				background-image: linear-gradient(to right, oklch(from var(--col-damage-target-clr, white) l c h / 0.12), oklch(from var(--col-damage-source-clr, white) l c h / 0.12));
			}
		}
	}
}
</style>
