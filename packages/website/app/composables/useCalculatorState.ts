import { IMPLEMENTED_BASIC_ATTACK_THINGS } from '@lolcalc/core/calculate/damage';
import { DamageSource } from '@lolcalc/core/DamageSource';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { linkedFormattedItemImage, linkedFormattedChampionImage, simpleFormattingGameAbilityImage } from '@lolcalc/core/misc';
import type { IGameImageData } from '@lolcalc/core/misc';
import { IMPLEMENTED_CHAMPION_IDS } from '@lolcalc/core/specifics/championLoader';
import { ICON_GOLD, imgUrl, PATCH_VERSION, STAT_ICON } from '@lolcalc/data';
import type { IDragonName } from '@lolcalc/data/types';
import type { EffectObjectName, IBasicAttackVars, IChampionStatName, IVariableModifyMeta } from '@lolcalc/shared';
import { AbilityType, ALL_CHAMPION_STATS_ENTRIES, ALL_VARIABLE_TYPES, CHAMPION_STAT_META, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import { roundNumber } from '@lolcalc/shared/utils.js';
import type { ShallowRef, ShallowReactive } from 'vue';
import type { ICustomTotalSectionRow, IDamageResultTableSectionCustomValueRow, IDamageResultTableColumn, IDamageResultTableSection } from '~/utils/types';

const { vMinor } = PATCH_VERSION;

export const ResultSectionId = {
	Stats: 'a-stats',
	BasicAttack: 'a-ba',
	CustomTotal: 'a-cTtl',
	CustomValue: 'a-cV',
} as const;
export type ResultSectionId = (typeof ResultSectionId)[keyof typeof ResultSectionId];
export const RUNAAN_SECTION_ID = GameAbilityId.stringify(GameAbilityId.build(AbilityType.item, ITEM_NAME_TO_ID.runaan));
export const STATE_SESSION_STORAGE_KEY = 'lolcalc-calculator-state';
export const STATE_LAST_QUERY_SESSION_KEY = 'lolcalc-calculator-last-query';
export const STATE_LOCAL_STORAGE_KEY = 'lolcalc-calculator-state';
const STATE_VERSION = '1';

export interface ICalculatorState {
	damageSources: ShallowReactive<DamageSource[]>;
	damageTargets: ShallowReactive<DamageSource[]>;
	/**
	 * map of **filled** sources/targets ids for restoring/saving DamageSource.appliedEffects state
	 * also has actual `DamageSource`s for some calculations like milio passive
	 */
	sourcesTargetsRef: [[sourceIds: ComputedRef<string[]>, sources: ComputedRef<DamageSource[]>], [targetIds: ComputedRef<string[]>, targets: ComputedRef<DamageSource[]>]];
	resultColumns: ShallowReactive<IDamageResultTableColumn[]>;
	resultSections: ShallowReactive<IDamageResultTableSection[]>;
	resultsTableFlip: Ref<boolean>;
	expandedSections: Ref<string[]>;
	/** custom total row ids formatted like `${sectionId}*${rowId}` */
	customTotalRowIds: Ref<string[]>;
	computedCustomTotalRows: ComputedRef<ICustomTotalSectionRow[]>;
	/** custom total rows must be restored after saved sections have been hydrated, because they reference them and some might be invalid. Restore function is stored here and called either in app onMounted restore or result's table setup */
	restoreSavedCustomTotalRows: ShallowRef<(() => void) | undefined>;
	customSections: Record<'stats' | 'basicAttack' | 'customTotal' | 'customValue', IDamageResultTableSection>;
}

export function customSectionFromId(id: string, customSections: ICalculatorState['customSections']): IDamageResultTableSection | undefined {
	return id === ResultSectionId.Stats ? customSections.stats : id === ResultSectionId.BasicAttack ? customSections.basicAttack : id === ResultSectionId.CustomTotal ? customSections.customTotal : customSections.customValue;
}

export function initCalculatorState(): ICalculatorState {
	const damageSources = shallowReactive<DamageSource[]>([]);
	const damageTargets = shallowReactive<DamageSource[]>([]);
	const resultColumns = shallowReactive<IDamageResultTableColumn[]>([{ id: useId(), source: shallowRef(), target: shallowRef() }]);
	const resultSections = shallowReactive<IDamageResultTableSection[]>([]);

	const customValueRows = ref<IDamageResultTableSectionCustomValueRow[]>([]);
	const customTotalRowIds = ref<string[]>([]);

	const customSections: ICalculatorState['customSections'] = {
		stats: {
			id: ResultSectionId.Stats,
			abilityId: { type: 'all', id: 'stats' },
			name: 'stats',
			image: [`https://raw.communitydragon.org/${vMinor}/game/assets/ux/deathrecap/itemdamage.png`, 32],
			rows: [
				{
					id: 'eqValue',
					name: 'Inventory Value',
					image: [ICON_GOLD.src, ICON_GOLD.width, ICON_GOLD.height] as Extract<IGameImageData, any[]>,
				},
			].concat(
				ALL_CHAMPION_STATS_ENTRIES.map(([statName, statMeta]) => {
					const icon = STAT_ICON[statName as IChampionStatName];
					const image: IGameImageData = typeof icon === 'string' ? [`https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${icon}.png`, 20] : icon;

					return {
						id: statName as string,
						name: statMeta.name,
						image,
					};
				}),
			),
			getCellValue(_section, row, source, _target) {
				if (!source) {
					return;
				}

				if (row.id === 'eqValue') {
					const numberValue = source.items.value.reduce((acc, item) => acc + (item?.gold.total ?? 0), 0);
					return { numberValue, value: numberValue };
				}

				if (row.id === 'hpRegen' || row.id === 'manaRegen') {
					const numberValue = roundNumber(source.stats.value.total[row.id], 2);
					return {
						value: numberValue,
						numberValue,
					};
				}

				return {
					numberValue: source.stats.value.total[row.id as IChampionStatName],
					value: `${source.computed.formattedStatTotals.value[row.id as IChampionStatName]}${CHAMPION_STAT_META[row.id as IChampionStatName].isPercentage ? '%' : ''}`,
				};
			},
		},
		basicAttack: {
			id: ResultSectionId.BasicAttack,
			abilityId: { type: 'all', id: 'basicAttack' },
			name: 'basic attack',
			image: [imgUrl('game/assets/ux/deathrecap/autoattack.png'), 32],
			rows: [
				{
					name: 'total',
					id: 'total' satisfies keyof IBasicAttackVars['normal'],
				},
				{
					name: 'physical damage',
					id: 'physical' satisfies keyof IBasicAttackVars['normal'],
				},
				{
					name: 'magic damage',
					id: 'magic' satisfies keyof IBasicAttackVars['normal'],
				},
				{
					name: 'true damage',
					id: 'true' satisfies keyof IBasicAttackVars['normal'],
				},
				{
					name: 'total on-hit',
					id: 'onHit',
				},
				{
					name: 'DPS',
					id: 'dps' satisfies keyof IBasicAttackVars['normal'],
				},
			],
			getCellValue(section, row, source) {
				if (source) {
					const value = row.id === 'onHit' ? source.basicAttackVars.value.onHit.total : source.basicAttackVars.value[section.selectValue as 'normal' | 'crit' | 'average'][row.id as keyof IBasicAttackVars['normal']];
					return {
						value: roundNumber(value),
						numberValue: value,
					};
				}
			},
			selectValue: 'normal',
			selectOptions: markRaw([
				['normal', 'normal'],
				['crit', 'critical'],
				['average', 'average'],
			]),
			selectLabel: 'attack type',
			hoverTooltipData: useSimpleDescription(
				'results-basic-attack',
				`Basic attack damage, including every on-hit effect and modifier. Make sure to read its <a href="guide#custom-section-basic-attack" target="_blank">guide page section</a>.<ul id="basic-attack-rows-list">
<li><b>"DPS"</b> row is <var>total * attack speed</var>.</li>
<li><b>"total on-hit"</b> row is the sum of all on-hit effects present on the <i>column's source</i></li>
<li><b>"average"</b> setting merges "normal" and "crit" appropriately to the crit chance <i>(not including in-game's crit pity system)</i>.</li>
</ul>
Effects affecting basic attacks are currently being worked on. So far implemented:<ul id="basic-attack-implemented">${IMPLEMENTED_BASIC_ATTACK_THINGS.map((id) => `<li>${simpleFormattingGameAbilityImage(id)}</li>`).join('')}</ul><br> <rules><b>lolcalc</b> will enter beta version once auto attack damage is calculated for all champion and item passives</rules>`,
			),
		},
		customTotal: {
			id: ResultSectionId.CustomTotal,
			abilityId: { type: 'all', id: 'customTotal' },
			name: 'custom total',
			isCustomTotal: true,
			clearable: computed(() => customTotalRowIds.value.length),
			image: [imgUrl('game/assets/ux/ruby/db_mode_statuseffecticon_doom.png'), 64],
			rows: [{ id: 'cTtl-total', name: 'total' }],
			getCellValue() {
				console.warn("results section custom total 'getCellValue' called, should be handled manually");
				return { value: 0, numberValue: 0 };
			},
		},
		customValue: {
			id: ResultSectionId.CustomValue,
			abilityId: { type: 'all', id: 'customValue' },
			name: 'custom value',
			isCustomValue: true,
			clearable: computed(() => customValueRows.value.length),
			image: [imgUrl('game/assets/ux/deathrecap/unknowndamage.png'), 32],
			rows: customValueRows,
			getCellValue(_section, row, source) {
				const { value: baseValue = 0, type } = row as IDamageResultTableSectionCustomValueRow;

				const modifyMeta: IVariableModifyMeta = { source: 'custom' };
				const value = source?.modifyVariableFunctions.value[type]?.reduce((acc, modify) => modify(acc, modifyMeta) as number, baseValue) ?? baseValue;

				return {
					value: roundNumber(value),
					numberValue: value,
				};
			},
			hoverTooltipData: useSimpleDescription(
				'results-custom-value',
				`This section lets you add custom values for some variable types. For example you could have a ${linkedFormattedItemImage('redemption')} <healing>heal</healing> value from one champion that a different one with ${linkedFormattedItemImage('spiritVisage')} receives, factoring in its passive. Or add a <magicdamage>magic damage</magicdamage> value and it will be calculated with column source's effects (like ${linkedFormattedItemImage('shadowflame', "Shadowflame's")} passive) against column target's <scalemr>resists</scalemr>.
`,
			),
		},
	};

	const computedCustomTotalRows = computed<ICustomTotalSectionRow[]>(() => {
		/** `customSections.customTotal.rows` is expected contain only the `total` row which doesn't have `sectionId` but it's not expected to be used */
		const rows: ICustomTotalSectionRow[] = ((toValue(customSections.customTotal.rows) as ICustomTotalSectionRow[]) ?? []).concat(
			customTotalRowIds.value.map((combinedId): ICustomTotalSectionRow => {
				const [sectionId, rowId] = combinedId.split('*');

				const section = resultSections.find((section) => section.id === sectionId)!;
				const rowIndex = toValue(section.rows).findIndex((row) => row.id === rowId)!;
				const row = toValue(section.rows)[rowIndex]!;

				return {
					...row,
					sectionId: section.id,
					section,
					rowIndex,
					image: toValue(section.image),
				};
			}),
		);

		return rows;
	});

	const state: ICalculatorState = {
		damageSources,
		damageTargets,
		sourcesTargetsRef: [
			[computed(() => damageSources.filter((source) => source.anythingFilled.value).map((source) => source.id)), computed(() => damageSources.filter((source) => source.anythingFilled.value))],
			[computed(() => damageTargets.filter((target) => target.anythingFilled.value).map((target) => target.id)), computed(() => damageTargets.filter((target) => target.anythingFilled.value))],
		],
		resultColumns,
		resultSections,
		resultsTableFlip: ref(false),
		expandedSections: ref<string[]>([]),
		customTotalRowIds,
		computedCustomTotalRows,
		restoreSavedCustomTotalRows: shallowRef(),
		customSections,
	};

	provide('calculatorState', state);

	return state;
}

export function useCalculatorState(): ICalculatorState {
	return inject<ICalculatorState>('calculatorState')!;
}

export function useManageCalculatorState(state = useCalculatorState()) {
	const { damageSources, damageTargets, sourcesTargetsRef, resultColumns, resultSections, resultsTableFlip, expandedSections, customTotalRowIds, computedCustomTotalRows, restoreSavedCustomTotalRows, customSections } = state;
	const isStateTooLargeForQuery = ref(false);
	const debounceTimeout = useState<ReturnType<typeof setTimeout> | undefined>('saveStateDebounce');

	function saveState() {
		if (debounceTimeout.value) {
			clearTimeout(debounceTimeout.value);
			debounceTimeout.value = undefined;
		}
		const data = calculatorStateString();
		window?.sessionStorage.setItem(STATE_SESSION_STORAGE_KEY, data[0]);
		window?.sessionStorage.setItem(STATE_LAST_QUERY_SESSION_KEY, data[1]);
		try {
			window?.localStorage.setItem(STATE_LOCAL_STORAGE_KEY, data[0]);
		} catch {
			/* ignore storage quota or privacy mode errors */
		}
		window?.history.replaceState(window?.history.state, '', `${location.pathname}${data[1] ? `?${data[1]}` : ''}`);
		isStateTooLargeForQuery.value = data[1].length !== data[0].length;
	}

	function debouncedSaveState() {
		if (debounceTimeout.value) {
			clearTimeout(debounceTimeout.value);
			debounceTimeout.value = undefined;
		}
		if (import.meta.client) {
			debounceTimeout.value = setTimeout(saveState, 500);
		}
	}

	const damageSourcesState = computed<[state: string, sourceIndex: number][]>(() => {
		const rv: [string, number][] = [];
		for (let i = 0; i < damageSources.length; i++) {
			const damageSource = damageSources[i]!;
			if (damageSource.anythingFilled.value) {
				const params = new URLSearchParams();
				params.append('src', (damageSource.stringifiedData as unknown as Ref<string>).value);
				rv.push([params.toString(), i]);
			}
		}
		return rv;
	});

	const damageTargetsState = computed<[state: string, sourceIndex: number][]>(() => {
		const rv: [string, number][] = [];
		for (let i = 0; i < damageTargets.length; i++) {
			const damageSource = damageTargets[i]!;
			if (damageSource.anythingFilled.value) {
				const params = new URLSearchParams();
				params.append('tgt', (damageSource.stringifiedData as unknown as Ref<string>).value);
				rv.push([params.toString(), i]);
			}
		}
		return rv;
	});

	/* assuming browsers take up to ~2000 */
	const MAX_QUERY_STATE_STRING_LENGTH = 1920;
	function calculatorStateString(): [wholeState: string, queryState: string] {
		let wholeState = `v=${STATE_VERSION}`;
		let queryState = wholeState;

		for (const [str] of damageSourcesState.value) {
			wholeState += `&${str}`;
			if (queryState.length + str.length > MAX_QUERY_STATE_STRING_LENGTH) {
				break;
			}
			queryState += `&${str}`;
		}

		for (const [str] of damageTargetsState.value) {
			wholeState += `&${str}`;
			if (queryState.length + str.length > MAX_QUERY_STATE_STRING_LENGTH) {
				break;
			}
			queryState += `&${str}`;
		}

		const tableResultsStr = resultsTableFlip.value ? `&flpTbl=` : '';
		wholeState += tableResultsStr;
		if (queryState.length + tableResultsStr.length <= MAX_QUERY_STATE_STRING_LENGTH) {
			queryState += tableResultsStr;
		}

		const savedChampionIds = new Set<string>();
		const savedItemIds = new Set<string>();
		const savedEffectObjectNames = new Set<EffectObjectName>();
		const savedDragonsSoulAbilities = new Set<IDragonName>();

		function savedUsedResultColumnIds(column: IDamageResultTableColumn): [sourceIndex: number, targetIndex: number] {
			const columnSourceIndex = column.source.value ? damageSources.indexOf(column.source.value) : -1;
			const columnTargetIndex = column.target.value ? damageTargets.indexOf(column.target.value) : -1;
			if (~columnSourceIndex || ~columnTargetIndex) {
				column.source.value?.champion.value?.id && savedChampionIds.add(column.source.value.champion.value!.id);
				column.target.value?.champion.value?.id && savedChampionIds.add(column.target.value.champion.value!.id);
				if (column.source.value) {
					for (const item of column.source.value.items.value) {
						item && savedItemIds.add(item.id);
					}
					for (const effect of column.source.value.appliedEffects.value) {
						savedEffectObjectNames.add(effect.abilityId.id);
					}
					for (const effectEntry of column.source.value.effectsAppliedToTarget.value) {
						savedEffectObjectNames.add(effectEntry[0].id);
					}
					for (const effectEntry of column.source.value.effectsApplicableToSelf.value) {
						savedEffectObjectNames.add(effectEntry[0].id);
					}
					column.source.value.dragonSoul.value && savedDragonsSoulAbilities.add(column.source.value.dragonSoul.value);
				}
				if (column.target.value) {
					for (const item of column.target.value.items.value) {
						item && savedItemIds.add(item.id);
					}
					for (const effect of column.target.value.appliedEffects.value) {
						savedEffectObjectNames.add(effect.abilityId.id);
					}
					for (const effectEntry of column.target.value.effectsApplicableToSelf.value) {
						savedEffectObjectNames.add(effectEntry[0].id);
					}
					column.target.value.dragonSoul.value && savedDragonsSoulAbilities.add(column.target.value.dragonSoul.value);
				}
			}
			return [columnSourceIndex, columnTargetIndex];
		}

		const saveColumnsToQuery =
			resultColumns.slice(1).some((col) => col.source.value || col.target.value) ||
			damageSources.length > 1 ||
			damageTargets.length > 1 ||
			((resultColumns[0]!.source.value !== damageSources[0] || resultColumns[0]!.target.value !== damageTargets[0]) && (resultColumns[0]!.source.value || resultColumns[0]!.target.value));
		for (const column of resultColumns) {
			const [columnSourceIndex, columnTargetIndex] = savedUsedResultColumnIds(column);

			if (saveColumnsToQuery) {
				const params = new URLSearchParams();
				params.append('tblCol', `${~columnSourceIndex ? columnSourceIndex : ''}-${~columnTargetIndex ? columnTargetIndex : ''}`);
				const str = params.toString();
				wholeState += `&${str}`;
				if (queryState.length + str.length > MAX_QUERY_STATE_STRING_LENGTH) {
					break;
				}
				queryState += `&${str}`;
			}
		}

		const keptSections =
			resultSections.filter(
				(section) =>
					section.abilityId.type === 'all' ||
					(section.abilityId.type === AbilityType.item
						? savedItemIds.has(section.abilityId.id)
						: section.abilityId.type === AbilityType.champion
							? savedChampionIds.has(section.abilityId.id)
							: section.abilityId.type === AbilityType.effect
								? savedEffectObjectNames.has(section.abilityId.id)
								: savedDragonsSoulAbilities.has(section.abilityId.id)),
			) ?? [];
		const savedSectionIds: string[] = [];

		if (keptSections.length) {
			for (const section of keptSections) {
				savedSectionIds.push(section.id);

				if (keptSections.length) {
					const params = new URLSearchParams();
					params.append('tblSct', `${section.id}_${expandedSections.value.includes(section.id) ? 1 : ''}`);
					const str = params.toString();
					wholeState += `&${str}`;
					if (queryState.length + str.length > MAX_QUERY_STATE_STRING_LENGTH) {
						break;
					}
					queryState += `&${str}`;
				}
			}

			if (savedSectionIds.includes(ResultSectionId.BasicAttack) || savedSectionIds.includes(RUNAAN_SECTION_ID)) {
				const basicAttackSelectIndex = customSections.basicAttack.selectOptions?.findIndex(([value]: [string, string]) => value === customSections.basicAttack.selectValue) ?? 0;
				if (basicAttackSelectIndex > 0) {
					const str = `&baSct=${basicAttackSelectIndex}`;
					wholeState += str;
					if (queryState.length + str.length <= MAX_QUERY_STATE_STRING_LENGTH) {
						queryState += str;
					}
				}
			}

			if (computedCustomTotalRows.value?.length) {
				const value: string[] = [];
				for (const row of computedCustomTotalRows.value) {
					const { sectionId, rowIndex } = row;
					const savedSectionIndex = savedSectionIds.indexOf(sectionId!);
					if (~savedSectionIndex) {
						value.push(`${savedSectionIndex}-${rowIndex}`);
					}
				}

				if (value.length) {
					/** using `*` as separator because some champions (Ambessa) already use '_' in variable names */
					const str = `tblCTtl=${value.join('*')}`;
					wholeState += `&${str}`;
					if (queryState.length + str.length < MAX_QUERY_STATE_STRING_LENGTH) {
						queryState += `&${str}`;
					}
				}
			}

			const saveableCustomValueRows = (customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value?.filter((row) => row.value);
			if (saveableCustomValueRows.length) {
				const str = `tblCV=${saveableCustomValueRows.map((v) => `${ALL_VARIABLE_TYPES.indexOf(v.type)}_${v.value ?? 0}`).join('-')}`;
				wholeState += `&${str}`;
				if (queryState.length + str.length < MAX_QUERY_STATE_STRING_LENGTH) {
					queryState += `&${str}`;
				}
			}
		}

		return wholeState.length === 3 ? ['', ''] : [wholeState, queryState];
	}

	function restoreState(params: URLSearchParams): void {
		if (!import.meta.client) {
			return;
		}

		const version = params.get('v');
		if (version !== STATE_VERSION) {
			damageSources.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
			damageTargets.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
			resultColumns[0]!.source.value = damageSources[0];
			resultColumns[0]!.target.value = damageTargets[0];
			return;
		}

		const savedSources = params.getAll('src');
		if (savedSources.length) {
			for (const data of savedSources) {
				damageSources.push(DamageSource.fromStringifiedData(data, sourcesTargetsRef));
			}
		} else {
			damageSources.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
		}

		const savedTargets = params.getAll('tgt');
		if (savedTargets.length) {
			for (const data of savedTargets) {
				damageTargets.push(DamageSource.fromStringifiedData(data, sourcesTargetsRef));
			}
		} else {
			damageTargets.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
		}

		for (const source of damageSources) {
			if (source.fromStringifiedEffectSources?.length) {
				for (let i = 0; i < source.appliedEffects.value.length; i++) {
					const stringifiedEffectSource = source.fromStringifiedEffectSources[i];
					if (stringifiedEffectSource) {
						const group = stringifiedEffectSource[0] === 's' ? damageSources : damageTargets;
						const index = Number.parseInt(stringifiedEffectSource.slice(1));
						if (!Number.isNaN(index)) {
							source.appliedEffects.value[i]!.source.value = group[index];
						}
					}
				}
				source.fromStringifiedEffectSources = undefined;
			}
		}
		for (const target of damageTargets) {
			if (target.fromStringifiedEffectSources?.length) {
				for (let i = 0; i < target.appliedEffects.value.length; i++) {
					const stringifiedEffectSource = target.fromStringifiedEffectSources[i];
					if (stringifiedEffectSource) {
						const group = stringifiedEffectSource[0] === 's' ? damageSources : damageTargets;
						const index = Number.parseInt(stringifiedEffectSource.slice(1));
						if (!Number.isNaN(index)) {
							target.appliedEffects.value[i]!.source.value = group[index];
						}
					}
				}
				target.fromStringifiedEffectSources = undefined;
			}
		}

		const flipResults = params.has('flpTbl');
		if (flipResults) {
			resultsTableFlip.value = true;
		}

		let noColumnsRestored = true;
		const savedColumns = params.getAll('tblCol');
		for (let i = 0; i < savedColumns.length; i++) {
			const [rawSourceIndex, rawTargetIndex] = savedColumns[i]!.split('-');

			if (!rawSourceIndex && !rawTargetIndex) {
				continue;
			}

			let sourceIndex = rawSourceIndex ? Number.parseInt(rawSourceIndex) : undefined;
			let targetIndex = rawTargetIndex ? Number.parseInt(rawTargetIndex) : undefined;

			if (Number.isNaN(sourceIndex)) {
				sourceIndex = undefined;
			}
			if (Number.isNaN(targetIndex)) {
				targetIndex = undefined;
			}

			const source = sourceIndex !== undefined ? damageSources[sourceIndex] : undefined;
			const target = targetIndex !== undefined ? damageTargets[targetIndex] : undefined;

			if (source || target) {
				noColumnsRestored = false;
				i && resultColumns.push({ id: crypto.randomUUID(), source: shallowRef(), target: shallowRef() });
				const column = resultColumns.at(-1)!;
				column.source.value = source;
				column.target.value = target;
			}
		}

		if (noColumnsRestored && damageSources.length === 1 && damageTargets.length === 1) {
			resultColumns[0]!.source.value = damageSources[0];
			resultColumns[0]!.target.value = damageTargets[0];
		}

		const savedSections = params.getAll('tblSct');
		let currentSectionIndex = 0;
		for (const section of savedSections) {
			const [id, isExpanded] = section.split('_');
			if (!id) continue;

			/* `all` (custom) sections start with 'a-' */
			if (id.startsWith('a-')) {
				const section = customSectionFromId(id, customSections);
				if (section) {
					resultSections.splice(currentSectionIndex, 0, section);
					isExpanded && expandedSections.value.push(id);
				} else {
					console.warn('[useCalculatorState restoreState] skipping unknown custom section id', id);
				}
				currentSectionIndex += 1;
				continue;
			}

			const abilityId = GameAbilityId.parse(id);
			if (abilityId) {
				/* name and image expected to be filled in results table with `hydrateResultSection` that's supposed to be called after `restoreState` is, currently done in `app.vue`'s `onMounted` */
				const section = {
					id,
					abilityId,
					notImplemented: abilityId.type === AbilityType.champion && abilityId.abilityKey !== 'passive' && !IMPLEMENTED_CHAMPION_IDS.includes(abilityId.id),
					name: shallowRef(),
					image: shallowRef(),
					rows: shallowRef([]),
					hoverTooltipData: shallowRef(),
				} satisfies Omit<IDamageResultTableSection, 'getCellValue'> as unknown as IDamageResultTableSection;

				resultSections.splice(currentSectionIndex, 0, section);
				isExpanded && expandedSections.value.push(section.id);
				currentSectionIndex += 1;
			}
		}

		const savedBasicAttackSelect = params.get('baSct');
		if (savedBasicAttackSelect !== null && resultSections.some((section) => section.id === ResultSectionId.BasicAttack || section.id === RUNAAN_SECTION_ID)) {
			const index = Number.parseInt(savedBasicAttackSelect);
			const option = customSections.basicAttack.selectOptions?.[index];
			if (option) {
				customSections.basicAttack.selectValue = option[0];
			}
		}

		const savedCustomTotalRows = params.get('tblCTtl');
		if (savedCustomTotalRows?.length) {
			restoreSavedCustomTotalRows.value = () => {
				for (const totalRow of savedCustomTotalRows.split('*')) {
					const [rawSectionIndex, rawRowIndex] = totalRow.split('-');
					const sectionIndex = rawSectionIndex ? Number.parseInt(rawSectionIndex) : undefined;
					const rowIndex = rawRowIndex ? Number.parseInt(rawRowIndex) : undefined;
					if (sectionIndex !== undefined && !Number.isNaN(sectionIndex) && rowIndex !== undefined && !Number.isNaN(rawRowIndex)) {
						const section = resultSections[sectionIndex];
						if (section && section.id !== ResultSectionId.Stats && section.id !== ResultSectionId.CustomTotal) {
							const row = section && toValue(section.rows)[rowIndex];
							if (row) {
								const id = `${section.id}*${row.id}`;
								!customTotalRowIds.value.includes(id) && customTotalRowIds.value.push(id);
							}
						}
					}
				}
				restoreSavedCustomTotalRows.value = undefined;
			};
		}

		const savedCustomValueRows = params.get('tblCV');
		if (savedCustomValueRows) {
			for (const rawRowId of savedCustomValueRows.split('-')) {
				const [rawTypeIndex, rawValue] = rawRowId.split('_');
				const typeIndex = rawTypeIndex === undefined ? undefined : Number.parseInt(rawTypeIndex);
				if (typeIndex === undefined || Number.isNaN(typeIndex) || !ALL_VARIABLE_TYPES[typeIndex]) continue;

				const value = rawValue === undefined ? undefined : Number.parseFloat(rawValue);
				if (value !== undefined && !Number.isNaN(rawValue) && value > 0) {
					const id = crypto.randomUUID();
					(customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value.push({ id, name: id, type: ALL_VARIABLE_TYPES[typeIndex]!, value });
				}
			}
		}
	}

	return { saveState, debouncedSaveState, restoreState, isStateTooLargeForQuery };
}
