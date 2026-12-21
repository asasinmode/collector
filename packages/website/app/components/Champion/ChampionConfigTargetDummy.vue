<script setup vapor lang="ts">
import { DamageSource, formatChampionStatValue } from '@lolcalc/core/DamageSource';
import { linkedFormattedItemImage } from '@lolcalc/core/misc.js';
import { getLoadedChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import { PATCH_VERSION, STAT_ICON } from '@lolcalc/data';
import type { ALL_CHAMPION_STATS, IChampionStatName } from '@lolcalc/shared';
import { ALL_CHAMPION_STATS_ENTRIES, CHAMPION_STAT_META } from '@lolcalc/shared';
import type { IExtraComponentProps } from '~/utils/types';

const props = defineProps<IExtraComponentProps>();
const bonusImitatingStats = computed(() => getLoadedChampionSpecific('TargetDummy')?.bonusImitatingStats ?? []);

const el = useTemplateRef('el');

const { vMinor } = PATCH_VERSION;
const { damageSources, damageTargets } = useCalculatorState();
const { sourceOptions, targetOptions } = useDamageSourceOptions();

const MODIFIABLE_CHAMPION_STATS = Object.fromEntries(
	ALL_CHAMPION_STATS_ENTRIES.filter(([statName]) => !(['summonerHaste', 'ultimateHaste', 'basicHaste', 'immobilizingHaste'] as IChampionStatName[]).includes(statName)),
) as unknown as typeof ALL_CHAMPION_STATS;
const ALL_MODFIABLE_CHAMPION_STATS = Object.keys(MODIFIABLE_CHAMPION_STATS);
const MODIFIABLE_CHAMPION_STAT_ENTRIES = Object.entries(MODIFIABLE_CHAMPION_STATS) as unknown as typeof ALL_CHAMPION_STATS_ENTRIES;

function statImage(statName: IChampionStatName) {
	const icon = STAT_ICON[statName];
	return typeof icon === 'string'
		? {
				src: `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${icon}.png`,
				width: 20,
				height: 20,
			}
		: {
				src: icon[0],
				width: icon[1],
				height: icon[2] ?? icon[1],
			};
}

const statInputs = MODIFIABLE_CHAMPION_STAT_ENTRIES.map(
	([statName, statMeta]): {
		name: string;
		label: string;
		onInput: (event: Event) => void;
	} => {
		return {
			name: statMeta.name,
			label: statMeta.isPercentage && !statMeta.name.startsWith('Percent') ? ' %' : '',
			onInput: useNumberInput([props.damageSource.internalData, statName], Boolean(!statMeta.decimal || statMeta.isPercentage)),
		};
	},
);

onMounted(() => {
	for (const statName of ALL_MODFIABLE_CHAMPION_STATS) {
		updateStat(undefined, props.damageSource.internalData.value[statName], el.value?.querySelector(`#${statName}-${props.idSuffix}`) as HTMLInputElement);
	}
});

function reset(event: MouseEvent, statName: IChampionStatName) {
	updateStat(statName, props.damageSource.stats.value.initial[statName] * (CHAMPION_STAT_META[statName].isPercentage ? 100 : 1), (event.currentTarget as HTMLElement).previousElementSibling as HTMLInputElement);
}

function resetAll() {
	for (const [statName, statMeta] of MODIFIABLE_CHAMPION_STAT_ENTRIES) {
		updateStat(statName as IChampionStatName, props.damageSource.stats.value.initial[statName as IChampionStatName] * (statMeta.isPercentage ? 100 : 1), el.value?.querySelector(`#${statName}-${props.idSuffix}`) as HTMLInputElement);
	}
}

const copyStatsFrom = ref('');

watch(
	() => sourceOptions.value.length || targetOptions.value.length,
	(value) => {
		if (!value) {
			copyStatsFrom.value = '';
		}
	},
	{ immediate: true },
);

function copyFrom(event: SubmitEvent) {
	const copyFromId = new FormData(event.target as HTMLFormElement).get('fromId')! as string;
	let stats = event.submitter?.dataset.value as 'baseOnLevel' | 'total';
	if (!stats || !copyFromId) {
		return;
	}
	if (stats !== 'baseOnLevel' && stats !== 'total') {
		stats = 'baseOnLevel';
	}

	const source = damageSources.find((source) => source.id === copyFromId) ?? damageTargets.find((source) => source.id === copyFromId);
	if (!source) {
		console.warn(`no damage source with id ${copyFromId} found`);
		return;
	}

	for (const statName in MODIFIABLE_CHAMPION_STATS) {
		updateStat(statName as IChampionStatName, formatChampionStatValue(statName as IChampionStatName, source.stats.value[stats][statName as IChampionStatName]), el.value?.querySelector(`#${statName}-${props.idSuffix}`) as HTMLInputElement);
	}
}

function updateStat(statName: IChampionStatName | undefined, value: number, inputEl?: HTMLInputElement) {
	if (statName) {
		props.damageSource.internalData.value[statName] = value;
	}
	if (inputEl) {
		inputEl.value = value.toString();
		inputEl.setAttribute('value', value.toString());
	}
}

const imitateTooltip = `The stats set here are set as <b>base stats of the target dummy</b>. It's different from the practice tool's dummy, specifically its resists. In game, when you give the dummy <scalearmor>armor</scalearmor> and <scalemr>MR</scalemr>, they count as bonus stats and, for example, ${linkedFormattedItemImage('jakSho', "Jak Sho's")} passive will boost them while in <strong>lolcalc</strong> it won't.<br><br> Check <b>"imitate game stats"</b> to make <scalehealth>%i:${STAT_ICON.hp}% HP</scalehealth>, <scalearmor>%i:${STAT_ICON.armor}% armor</scalearmor> and <scalemr>%i:${STAT_ICON.magicResist}% MR</scalemr> count toward the <b>bonus stats</b>, the same way the game does for the target dummy`;

const statsImitateInGame = computed(() => (props.damageSource as DamageSource<'TargetDummy'>).internalData.value.imitateInGame);

function updateStatsImitateInGame(event: Event) {
	(props.damageSource as DamageSource<'TargetDummy'>).internalData.value.imitateInGame = (event.target as HTMLInputElement).checked ? 1 : 0;
}
</script>

<template>
	<article ref="el" class="config-el-target-dummy-stats" :data-imitate="statsImitateInGame ? '' : undefined">
		<header>
			<form @submit.prevent="copyFrom">
				<label :for="`copy-from-${idSuffix}`">copy from</label>
				<select :id="`copy-from-${idSuffix}`" v-model="copyStatsFrom" name="fromId" :disabled="!(sourceOptions.length || targetOptions.length)">
					<option v-if="!(sourceOptions.length || targetOptions.length)" value="">no valid targets</option>
					<optgroup v-if="sourceOptions.length" label="sources">
						<option v-for="[sourceId, sourceIndex, championName] in sourceOptions" :key="sourceId" :value="sourceId">({{ sourceIndex + 1 }}) {{ championName }}</option>
					</optgroup>
					<optgroup v-if="targetOptions.length" label="targets">
						<option v-for="[sourceId, sourceIndex, championName] in targetOptions" :key="sourceId" :value="sourceId">({{ sourceIndex + 1 }}) {{ championName }}</option>
					</optgroup>
				</select>
				<button :disabled="!copyStatsFrom" class="pretend-ui-btn" type="submit" data-value="baseOnLevel" title="set to base stats">base</button>
				<button :disabled="!copyStatsFrom" class="pretend-ui-btn" type="submit" data-value="total" title="set to total stats">total</button>
			</form>
			<label :for="`as-bonus-${idSuffix}`">
				<input :id="`as-bonus-${idSuffix}`" type="checkbox" :checked="!!statsImitateInGame" @change="updateStatsImitateInGame" />
				imitate game stats
				<InfoTooltip id-prefix="dummy-extra" :id-suffix :tooltip="imitateTooltip" />
			</label>
			<button class="pretend-ui-btn remove" @click="resetAll">reset all</button>
		</header>
		<div v-for="([statName, statMeta], statIndex) in MODIFIABLE_CHAMPION_STAT_ENTRIES" :key="statName" :data-imitate-bonus="bonusImitatingStats.includes(statName) ? '' : undefined">
			<label :for="`${statName}-${idSuffix}`" :title="`${statInputs[statIndex]!.name}${statInputs[statIndex]!.label}`">
				<img v-bind="statImage(statName)" loading="lazy" />
				<span>{{ statInputs[statIndex]!.name }}</span>
				{{ statInputs[statIndex]!.label }}
			</label>
			<input :id="`${statName}-${idSuffix}`" type="number" min="0" :step="statMeta.decimal && !statMeta.isPercentage ? 0.01 : 1" @input="statInputs[statIndex]!.onInput" />
			<button class="pretend-ui-btn" @click="reset($event, statName)">
				<span>reset</span>
			</button>
		</div>
	</article>
</template>

<style>
@layer overrides {
	[data-scoreboard-item='TargetDummy'] .config-el-target-dummy-stats {
		--at-apply: 'col-span-full max-inline-none grid grid-cols-[repeat(auto-fill,minmax(135px,1fr))] auto-rows-min gap-x-3.5 gap-y-2.5 py-[--p]';

		> header {
			--at-apply: 'col-span-full grid grid-cols-[max-content_minmax(0,1fr)] auto-rows-auto';

			> label {
				--at-apply: 'inline-max col-span-2 row-start-2 mbs-1';

				> input {
					--at-apply: 'size-[--checkbox-input-size] align-[-3.5px] me-[0.25ch]';
				}
			}

			> button {
				--at-apply: 'inline-max justify-self-end col-start-2 row-start-1';
			}

			button {
				--at-apply: 'px-1.5 block-[--manipulate-btn-size]';
			}

			@media (width >= 460px) {
				& {
					--at-apply: 'grid-rows-[min-content_minmax(0,1fr)]';
				}

				> form {
					--at-apply: 'row-span-2';
				}

				> label {
					--at-apply: 'col-start-2 row-start-2 m-0 leading-[--manipulate-btn-size] justify-self-end';
				}
			}

			@media (width >= 512px) {
				> form {
					--at-apply: 'row-span-1';
				}

				> label {
					--at-apply: 'col-start-auto row-start-auto justify-self-start leading-normal mbs-1';
				}
			}

			@media (width >= 800px) {
				& {
					--at-apply: 'grid-rows-1 grid-cols-[auto_minmax(0,1fr)_max-content]';
				}

				> label {
					--at-apply: 'col-start-2 row-start-1 mbs-0 self-center justify-self-center -translate-x-3';
				}

				> button {
					--at-apply: 'col-start-3';
				}
			}

			> form {
				--at-apply: 'me-auto text-neutral-200';

				> label {
					--at-apply: 'me-[0.5ch] leading-normal';
				}

				> select {
					--at-apply: 'bg-white text-black inline-40 px-[--venmbr-input-px] me-[--venmbr-gap-x] block-[--manipulate-btn-size]';
					color-scheme: light;

					&:disabled {
						--at-apply: 'text-neutral-700 bg-neutral-200';
					}
				}

				> button {
					&:nth-of-type(1) {
						--at-apply: 'b-e-0';
					}
				}

				@media (width < 512px) {
					& {
						--at-apply: 'grid grid-cols-[auto_max-content] grid-rows-[min-content_minmax(0,1fr)] grid-flow-col';
					}

					> label {
						--at-apply: 'me-0 leading-[--manipulate-btn-size]';
					}

					> button {
						&:nth-of-type(1) {
							--at-apply: 'b-e';
						}
					}
				}

				@media (width < 360px) {
					& {
						--at-apply: 'grid-cols-[auto_1fr] gap-x-1.5 auto-rows-auto grid-rows-none grid-flow-row';
					}

					> label,
					> select {
						--at-apply: 'col-span-full';
					}

					> select {
						--at-apply: 'mbe-1.5';
					}

					> button {
						--at-apply: 'px-2.5';

						&:nth-of-type(2) {
							--at-apply: 'inline-max';
						}
					}
				}

				@media (width < 512px) and (width > 360px) {
					> button:nth-of-type(1) {
						--at-apply: 'b-be-0 block-[calc(var(--manipulate-btn-size)+1px)]';
					}
				}
			}
		}

		> div {
			--at-apply: 'grid grid-rows-[max-content_1fr] grid-cols-[1fr_auto] gap-x-[--venmbr-gap-x] gap-y-1 relative';

			> label {
				--at-apply: 'flex items-center text-sm col-span-full gap-x-[0.5ch] text-neutral-200';

				> img {
					--at-apply: 'size-4';
				}

				> span {
					--at-apply: 'truncate';
				}
			}

			> input {
				--at-apply: 'h-min w-full px-[--venmbr-input-px] py-[--venmbr-input-py] bg-white text-black me-[--venmbr-gap-x]';
			}

			> button {
				--at-apply: 'px-1.5';
			}
		}

		&[data-imitate] > div[data-imitate-bonus] > label {
			&::after {
				--at-apply: 'text-[--ui-btn-border-clr] font-500';
				content: '+';
			}
		}
	}
}
</style>
