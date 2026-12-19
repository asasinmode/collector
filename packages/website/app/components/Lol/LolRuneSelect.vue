<script setup vapor lang="ts">
import { runesInvalid, runeShardsInvalid } from '@lolcalc/core/specifics/rune';
import { replaceGameVariables } from '@lolcalc/core/variables/game';
import { replaceStringtableVariables } from '@lolcalc/core/variables/stringtable';
import { PATCH_VERSION, RUNES, TEXT } from '@lolcalc/data';
import type { IChampionRunes, IRune, IRuneShard, IRuneShardSlotName, IRuneSlotName } from '@lolcalc/data/types';
import type { StyleValue, UnwrapRef } from 'vue';

const enableRunePaths = useEnableRunePaths();
const { vMinor } = PATCH_VERSION;

const value = defineModel<IChampionRunes>();
const vDialog = useTemplateRef('vDialog');

onMounted(() => {
	const savedValue = localStorage.getItem('lolcalc-enable-rune-paths');
	if (savedValue === 'false') {
		enableRunePaths.value = false;
	}
});

function setLocalEnableRunePaths(event: Event) {
	localStorage.setItem('lolcalc-enable-rune-paths', (event.target as HTMLInputElement).checked.toString());
}

const pathOptions = Object.values(RUNES.paths).map((path) => {
	const { name, tooltip } = TEXT.runes.paths[path.name]!;
	return {
		name: path.name,
		title: name,
		icon: `https://raw.communitydragon.org/${vMinor}/plugins/rcp-fe-lol-collections/global/default/perks/images/${name.toLowerCase()}/${name.toLowerCase()}_icon.svg`,
		iconColor: path.iconColor,
		tooltip,
		rune: path,
	};
});

const primaryRunePathStyle = computed((): StyleValue => {
	if (!value.value?.paths.primary) {
		return;
	}

	const { icon, iconColor } = pathOptions.find((path) => path.name === value.value?.paths.primary!)!;
	return {
		'--path-icon': `url(${icon})`,
		'--path-icon-clr': iconColor,
		'--path-options-length': pathOptions.length,
	};
});

const primaryRunePathSlots = computed(() => {
	if (value.value?.paths.primary) {
		return RUNES.paths[value.value.paths.primary].slots.map((slots) =>
			Object.values(slots).map((slot) => {
				const texts = TEXT.runes.slots[slot.name]!;
				if (!texts) {
					console.warn(`text for ${slot.name} not found`);
				}
				const { name, tooltipShort, tooltipLong } = texts;
				return {
					name: slot.name,
					icon: slot.icon,
					title: name,
					tooltipShort,
					tooltipLong,
					rune: slot,
				};
			}),
		);
	}
	return undefined;
});

const secondaryPathOptions = computed(() => {
	return value.value?.paths.primary ? pathOptions.filter((path) => path.name !== value.value?.paths.primary) : pathOptions.slice(0, 4);
});

const secondaryRunePathStyle = computed((): StyleValue => {
	if (!value.value?.paths.secondary) {
		return { '--path-options-length': pathOptions.length - 1 };
	}

	const { icon, iconColor } = pathOptions.find((path) => path.name === value.value?.paths.secondary!)!;
	return {
		'--path-icon': `url(${icon})`,
		'--path-icon-clr': iconColor,
		'--path-options-length': secondaryPathOptions.value.length,
	};
});

const secondaryRunePathSlots = computed(() => {
	if (value.value?.paths.secondary) {
		return RUNES.paths[value.value.paths.secondary].slots.slice(1).map((slots) =>
			Object.values(slots).map((slot) => {
				const texts = TEXT.runes.slots[slot.name]!;
				if (!texts) {
					console.warn(`text for ${slot.name} not found`);
				}
				const { name, tooltipShort, tooltipLong } = texts;
				return {
					name: slot.name,
					icon: slot.icon,
					title: name,
					tooltipShort,
					tooltipLong,
					rune: slot,
				};
			}),
		);
	}
	return undefined;
});

function secondarySlotValue(options: NonNullable<UnwrapRef<typeof secondaryRunePathSlots>>[number]) {
	const relevantSecondarySlotIndex = value.value?.paths.secondarySlots.findIndex((slot) => options.some((option) => option.name === slot));
	if (relevantSecondarySlotIndex !== undefined && ~relevantSecondarySlotIndex) {
		return value.value!.paths.secondarySlots[relevantSecondarySlotIndex];
	}
	return undefined;
}

const shardSlots = computed(
	() =>
		Object.fromEntries(
			Object.entries(RUNES.shards).map(([shardName, shardSlots]) => [
				shardName,
				Object.entries(shardSlots).map(([name, shardValue]) => {
					const { name: title, tooltip } = TEXT.runes.shards.slotValues[name]!;
					return {
						name,
						title,
						tooltip,
						icon: shardValue.icon,
						rune: shardValue,
					};
				}),
			]),
		) as Record<IRuneShardSlotName, { name: string; title: string; tooltip: string; icon: string; rune: IRuneShard }[]>,
);

type PathTuple<T, K extends keyof T = keyof T> = [K] | (K extends any ? (T[K] extends object ? [K, ...PathTuple<T[K]>] : [K]) : never);

let currentSecondarySlotReplaceTargetIndex = 0;

function updateValue<P extends PathTuple<IChampionRunes>>(path: P, newValue?: string) {
	if (newValue && value.value) {
		const lastKey = path.at(-1);
		let reference = value.value[path[0]!];
		for (const key of path.slice(1, -1)) {
			// @ts-expect-error reference navigating should be ok
			reference = reference[key];
		}
		if (path[0] === 'paths' && path[1] === 'secondarySlots') {
			const sameSlotOptionIndex = value.value.paths.secondarySlots.findIndex((slot) => secondaryRunePathSlots.value![lastKey as number]!.some((option) => option.name === slot));
			if (~sameSlotOptionIndex) {
				value.value.paths.secondarySlots[sameSlotOptionIndex] = newValue as IRuneSlotName;
			} else {
				value.value.paths.secondarySlots[currentSecondarySlotReplaceTargetIndex] = newValue as IRuneSlotName;
				currentSecondarySlotReplaceTargetIndex = (currentSecondarySlotReplaceTargetIndex + 1) % 2;
			}
		} else {
			// @ts-expect-error key/value should be fine
			reference[lastKey] = newValue;
		}

		if (path[0] === 'paths') {
			if (path[1] === 'primary') {
				value.value.paths.primarySlots = [];
				if (value.value.paths.secondary === newValue) {
					value.value.paths.secondary = undefined;
					value.value.paths.secondarySlots = [];
				}
			} else if (path[1] === 'secondary') {
				value.value.paths.secondarySlots = [];
				currentSecondarySlotReplaceTargetIndex = 0;
			}
		}
	}
}

const hoveredRune = shallowRef<{
	title: string;
	description: string;
	expandedDescription?: string;
	rune: IRune;
}>();
const hoveredRuneTooltip = computed(() => {
	if (!hoveredRune.value) {
		return undefined;
	}

	const { replaced: shortStringtableVariableReplaced, unknownStringtableVariables: shortUnknownSV } = replaceStringtableVariables(hoveredRune.value.description, TEXT.stringtable);

	const { replaced: shortReplaced, unknownVariables: shortUnknownV } = replaceGameVariables(shortStringtableVariableReplaced, 'rune', { rune: hoveredRune.value.rune });

	const { replaced: longStringtableVariableReplaced, unknownStringtableVariables: longUnknownSV } = replaceStringtableVariables(hoveredRune.value.expandedDescription || '', TEXT.stringtable);

	const { replaced: longReplaced, unknownVariables: longUnknownV } = replaceGameVariables(longStringtableVariableReplaced, 'rune', { rune: hoveredRune.value.rune });

	const anyUnknownVariables = shortUnknownSV.size || shortUnknownV.length || longUnknownSV.size || longUnknownV.length;

	return { shortReplaced, longReplaced, anyUnknownVariables };
});

type IHoveredRuneOption =
	| (typeof pathOptions)[number]
	| NonNullable<UnwrapRef<typeof primaryRunePathSlots>>[number][number]
	| NonNullable<UnwrapRef<typeof secondaryRunePathSlots>>[number][number]
	| UnwrapRef<typeof shardSlots>[IRuneShardSlotName][number];

const { isTooltipExpanded, isTooltipPinned } = useTooltipState();
const runeDescriptionTooltip = useTemplateRef('runeDescriptionTooltip');
let currentTooltipAnchor: HTMLElement | undefined;

const { bind: bindRuneTooltipAttrs } = useHoverTooltip<IHoveredRuneOption>({
	el: runeDescriptionTooltip,
	onShow(rune, event) {
		if (currentTooltipAnchor) {
			currentTooltipAnchor.style = '';
		}
		currentTooltipAnchor = (event.currentTarget ?? event.target) as HTMLElement;
		currentTooltipAnchor.style = 'anchor-name: --rune-dialog-tooltip-anchor';
		hoveredRune.value =
			'tooltipLong' in rune
				? {
						title: rune.title,
						description: rune.tooltipShort,
						expandedDescription: rune.tooltipLong,
						rune: rune.rune,
					}
				: { title: rune.title, description: rune.tooltip, rune: rune.rune };
	},
});

const configurationInvalid = computed(() => value.value && (enableRunePaths.value ? runesInvalid(value.value) : runeShardsInvalid(value.value.shards)));

const { bind: bindUnimplementedTriggerAttrs, bindPopover: bindUnimplementedPopoverAttrs } = useInfoTooltip();

defineExpose({
	open: () => vDialog.value?.open(),
});
</script>

<template>
	<VDialog id="dialog-rune-select" ref="vDialog" :data-invalid="configurationInvalid ? '' : undefined">
		<header>
			<h1>runes</h1>
			<p aria-live="polite">
				{{ configurationInvalid ? 'configuration invalid' : '' }}
			</p>
			<form method="dialog">
				<button autofocus value="cancel" class="other-ui-btn">save</button>
				<button value="cancel" title="close" class="other-ui-btn">
					<span> close </span>
					<Icon class="i-ph:x-bold" />
				</button>
			</form>
			<label for="scoreboard-enable-unimplemented-ui" aria-describedby="unimplemented-ui-tooltip">
				<input id="scoreboard-enable-unimplemented-ui" v-model="enableRunePaths" type="checkbox" @change="setLocalEnableRunePaths" />
				enable rune paths UI
				<Icon class="i-ph:question-fill" tabindex="0" v-bind="bindUnimplementedTriggerAttrs(undefined, true)" />
				<p id="unimplemented-ui-tooltip" popover="hint" class="hover-tooltip custom game-description" v-bind="bindUnimplementedPopoverAttrs()">
					this will make rune paths interactable. They still won't be calculated and most likely have some <span class="unknown">unknown</span> text.<br />
					Check the <NuxtLink to="/about#roadmap" target="_blank">roadmap</NuxtLink> for when they will be implemented
				</p>
			</label>
		</header>
		<ComingSoonCover style="grid-area: primary" feature="Primary path" />
		<section id="rune-select-primary" :style="primaryRunePathStyle" :inert="!enableRunePaths">
			<h2>Primary</h2>
			<VButtonRadiogroup
				id="rune-select-primary-path"
				:model-value="value?.paths.primary"
				label="Primary path"
				:options="pathOptions"
				value-key="name"
				title-key=""
				data-path=""
				:option-bind-tooltip-trigger-attrs="bindRuneTooltipAttrs"
				@update:model-value="updateValue(['paths', 'primary'], $event)"
			>
				<template #default="{ option: { title, icon, iconColor } }">
					<span :style="`background-color: ${iconColor}; mask: url(${icon}) no-repeat center;`" aria-hidden="true" width="32" height="32" />
					<span class="sr-only">{{ title }}</span>
				</template>
			</VButtonRadiogroup>
			<VButtonRadiogroup
				v-for="(slots, slotIndex) in primaryRunePathSlots"
				:id="`rune-select-primary-slot-${slotIndex}`"
				:key="slotIndex"
				:model-value="value?.paths.primarySlots[slotIndex]"
				:label="slotIndex === 0 ? 'Keystones' : `Slot ${slotIndex + 1}`"
				:options="Object.values(slots)"
				:data-keystone="slotIndex === 0 ? '' : undefined"
				value-key="name"
				title-key=""
				:option-bind-tooltip-trigger-attrs="bindRuneTooltipAttrs"
				@update:model-value="updateValue(['paths', 'primarySlots', slotIndex], $event)"
			>
				<template #default="{ option: { title, icon } }">
					<img :src="`https://raw.communitydragon.org/${vMinor}/game/${icon}`" aria-hidden="true" :width="slotIndex === 0 ? 256 : 64" :height="slotIndex === 0 ? 256 : 64" />
					<span class="sr-only">{{ title }}</span>
				</template>
			</VButtonRadiogroup>
		</section>
		<ComingSoonCover style="grid-area: secondary" feature="Secondary path" />
		<section id="rune-select-secondary" :style="secondaryRunePathStyle" :data-slots-filled="value?.paths.secondarySlots.length" :inert="!enableRunePaths">
			<h2>Secondary</h2>
			<VButtonRadiogroup
				id="rune-select-secondary-path"
				:model-value="value?.paths.secondary"
				label="Secondary path"
				:options="secondaryPathOptions"
				value-key="name"
				title-key=""
				data-path=""
				:option-bind-tooltip-trigger-attrs="bindRuneTooltipAttrs"
				@update:model-value="updateValue(['paths', 'secondary'], $event)"
			>
				<template #default="{ option: { title, icon, iconColor } }">
					<span :style="`background-color: ${iconColor}; mask: url(${icon}) no-repeat center;`" aria-hidden="true" width="32" height="32" />
					<span class="sr-only">{{ title }}</span>
				</template>
			</VButtonRadiogroup>
			<template v-if="!secondaryRunePathSlots?.length">
				<div v-for="i in 2" :key="i" data-placeholder-secondary-slot-row="">
					<h3>Secondary</h3>
					<p>Select your secondary rune path above to choose runes</p>
				</div>
			</template>
			<VButtonRadiogroup
				v-for="(slots, slotIndex) in secondaryRunePathSlots"
				:id="`rune-select-secondary-slot-${slotIndex}`"
				:key="slotIndex"
				:model-value="secondarySlotValue(slots)"
				:label="`Slot ${slotIndex + 1}`"
				:options="Object.values(slots)"
				value-key="name"
				title-key=""
				:option-bind-tooltip-trigger-attrs="bindRuneTooltipAttrs"
				@update:model-value="updateValue(['paths', 'secondarySlots', slotIndex], $event)"
			>
				<template #default="{ option: { title, icon } }">
					<img :src="`https://raw.communitydragon.org/${vMinor}/game/${icon}`" aria-hidden="true" width="64" height="64" />
					<span class="sr-only">{{ title }}</span>
				</template>
			</VButtonRadiogroup>
		</section>
		<section id="rune-select-shards" :style="`--path-icon-clr: hsl(from ${RUNES.paths.Precision.iconColor} h calc(s * 1.3) l); --path-options-length: ${secondaryPathOptions.length}`">
			<h2>Shards</h2>
			<VButtonRadiogroup
				v-for="(slots, slotName) in shardSlots"
				:id="`rune-select-shards-slot-${slotName}`"
				:key="slotName"
				:model-value="value?.shards[slotName]"
				:label="`Slot ${slotName}`"
				:options="slots"
				value-key="name"
				title-key=""
				:option-bind-tooltip-trigger-attrs="bindRuneTooltipAttrs"
				@update:model-value="updateValue(['shards', slotName], $event)"
			>
				<template #default="{ option: { title, icon } }">
					<img :src="`https://raw.communitydragon.org/${vMinor}/game/${icon}`" aria-hidden="true" width="64" height="64" />
					<span class="sr-only">{{ title }}</span>
				</template>
			</VButtonRadiogroup>
		</section>
		<article id="rune-select-dialog-hover-tooltip" ref="runeDescriptionTooltip" popover="hint" class="hover-tooltip game-description" :data-expanded="isTooltipExpanded || undefined">
			<h4>{{ hoveredRune?.title }}</h4>
			<div v-html="(isTooltipExpanded && hoveredRuneTooltip?.longReplaced) || hoveredRuneTooltip?.shortReplaced" />
			<UnresolvedVariablesAlert v-if="hoveredRuneTooltip?.anyUnknownVariables" />
			<footer v-show="hoveredRuneTooltip?.longReplaced" :data-show="isTooltipPinned || !isTooltipExpanded">
				<CalculatorShiftCtlInfo :is-tooltip-expanded :is-tooltip-pinned />
			</footer>
		</article>
	</VDialog>
</template>

<style>
@layer components {
	#dialog-rune-select {
		--at-apply: 'px-[--fluid-8-20-t810] pbe-3 bg-[--cyan-bg] grid-cols-[auto_minmax(calc(3*var(--spacing)),calc(12*var(--spacing)))_auto] grid-rows-[min-content_min-content_max-content] shadow-lg b b-[--ui-btn-border-clr]';
		grid-template-areas:
			'header header header'
			'primary gap secondary'
			'primary gap shards';

		&[open] {
			--at-apply: 'grid';
		}

		@media (width < 760px) {
			& {
				--at-apply: 'grid-cols-1 grid-rows-none auto-rows-auto';
				grid-template-areas:
					'header'
					'primary'
					'secondary'
					'shards';
			}
		}

		> header {
			/* z-index higher than comingsooncover of 50 */
			--at-apply: 'pbe-[--fluid-f420-12-8-t760] pbs-[--fluid-8-20-t810] pb-2 bg-inherit flex col-span-full col-span-full items-center top-0 sticky z-51 inline-full flex-wrap';
			grid-area: header;

			> h1 {
				--at-apply: 'leading-7 text-neutral-200 font-700 uppercase text-lg me-auto';

				@media (width >= 760px) {
					& {
						--at-apply: 'order-1';
					}
				}
			}

			> p[aria-live] {
				--at-apply: 'sr-only';
			}

			> form {
				--at-apply: 'flex gap-2';

				@media (width >= 760px) {
					& {
						--at-apply: 'order-3';
					}
				}

				> button {
					--at-apply: 'grid place-items-center h-7';

					&:first-child {
						--at-apply: 'px-2 relative pbe-0.25';

						&::before,
						&::after {
							--at-apply: 'absolute block z-1 -end-0.5 -top-0.5 -translate-y-0.5 translate-x-0.5';
						}

						&::before {
							--at-apply: 'outline-2 outline-red-600 outline-offset-1 rounded-1/2 bg-red-600 size-3.5';
						}

						&::after {
							--at-apply: 'bg-white size-3.5';
							mask: icon('i-ph:exclamation-mark-bold') center / 100% 100% no-repeat;
						}
					}

					&:last-child {
						--at-apply: 'w-7 rounded-1/2';

						> span:first-child {
							--at-apply: 'sr-only';
						}

						> .icon {
							--at-apply: 'size-4';
						}
					}
				}
			}

			> label[for='scoreboard-enable-unimplemented-ui'] {
				--at-apply: 'basis-full';

				> span {
					--at-apply: 'inline-block align-[-5px] size-5 text-blue-400';
					anchor-name: --unimplemented-ui-input;
				}

				@media (width >= 760px) {
					& {
						--at-apply: 'basis-auto order-2 me-4';
					}
				}
			}

			#unimplemented-ui-tooltip {
				position-anchor: --unimplemented-ui-input;
				--tooltip-max-w: calc(80 * var(--spacing));
				--tooltip-offset-y: calc(1 * var(--spacing));
			}
		}

		&[data-invalid] {
			> header > form > button:first-child {
				&::before,
				&::after {
					--at-apply: 'content-empty';
				}
			}
		}

		h2 {
			--at-apply: 'sr-only';
		}

		#rune-select-primary {
			grid-area: primary;
		}

		#rune-select-secondary {
			grid-area: secondary;
		}

		#rune-select-primary,
		#rune-select-secondary {
			&[inert] {
				--at-apply: 'op-50';
			}
		}

		#rune-select-shards {
			grid-area: shards;
		}

		#rune-select-primary,
		#rune-select-secondary,
		#rune-select-shards {
			--selected-indicator-width: var(--selected-slot-width);
			--selected-slot-checked-width: calc(var(--spacing) * 2);

			:where([role='radiogroup']),
			:where([data-placeholder-secondary-slot-row]) {
				--at-apply: 'flex items-center relative';

				&[data-path] {
					--at-apply: 'py-[--path-row-py] mb-[--path-row-mb] gap-x-[--path-options-gap-x]';
				}

				> button {
					--at-apply: 'mx-auto';
				}

				&:before {
					--at-apply: 'content-empty z-10 bg-[--slot-bg] block size-[--selected-slot-width] b b-2 rounded-full ms-[calc((var(--selected-path-width)_-_var(--selected-indicator-width))_/_2)] me-[calc((var(--selected-path-width)_-_var(--selected-indicator-width))_/_2_+_var(--selected-path-to-options-gap))]';
					border-color: var(--path-icon-clr, var(--slot-border-clr));
				}

				&:after {
					--at-apply: 'absolute z-10 block size-[--selected-slot-checked-width] rounded-full top-1/2 -translate-y-1/2 start-[calc((var(--selected-path-width)_-_var(--selected-slot-checked-width))_/_2)] bg-[--path-icon-clr]';
					box-shadow:
						0 0 6px 1px hsl(0 100% 100% / 0.8),
						inset 2px 3px 5px hsl(0 100% 100% / 0.6),
						inset -2px 3px 5px hsl(0 100% 100% / 0.6);
				}

				&:not([data-path]):not([data-keystone]) > button > img,
				&[data-keystone] > button {
					--at-apply: 'b b-[--path-icon-clr] b-2 rounded-full';
				}

				&:not([data-path]) {
					--at-apply: 'py-[--slot-row-py]';

					> button {
						--at-apply: 'bg-[--slot-bg] rounded-full outline-3 outline-offset-8';
						--outline-op: 0;
						outline-color: hsl(from var(--path-icon-clr) h s l / var(--outline-op));
						transition-property: outline-offset, outline-color, border-color;
						transition-duration: var(--transition-duration);
						transition-timing-function: var(--transition-timing-function);

						&:hover,
						&:focus-visible {
							--at-apply: 'outline-offset-5';
							--outline-op: 0.5;
						}

						> img {
							--at-apply: 'block size-[--slot-row-button-size] max-w-unset';
							transition: filter var(--transition-duration) var(--transition-timing-function);
						}
					}

					&:has(button[aria-checked='true']) {
						&[data-keystone] > button[aria-checked='false']:not(:hover) {
							--at-apply: 'b-[--slot-border-clr]';
						}

						> button[aria-checked='false']:not(:hover) > img {
							--at-apply: 'grayscale';
						}

						&:after {
							--at-apply: 'content-empty';
						}
					}
				}

				&[data-keystone] > button {
					--at-apply: 'relative';

					> img {
						--at-apply: 'absolute translate-center start-1/2 top-1/2';
					}
				}

				&:nth-last-of-type(-n + 2) {
					> button:last-child:after {
						/* static yellow-800/60 over --cyan-bg */
						--at-apply: 'absolute pointer-events-none content-empty h-px start-[calc(var(--selected-path-width)_+_var(--selected-path-to-options-gap))] end-0 top-0 -translate-y-1/2 bg-[#513c17]';
					}
				}

				&[data-keystone] {
					--selected-indicator-width: var(--selected-keystone-width);
					--selected-slot-checked-width: calc(var(--spacing) * 2.5);

					> button {
						--at-apply: 'size-[--keystone-row-button-size]';

						> img {
							--at-apply: 'size-[var(--fluid-64-84-t420)] pointer-events-none';
						}
					}

					&:before {
						--at-apply: 'size-[--selected-keystone-width]';
					}
				}
			}
		}

		#rune-select-primary-path,
		#rune-select-secondary-path {
			--selected-slot-width: var(--selected-path-width);

			&:before {
				--at-apply: 'me-[calc(var(--selected-path-to-options-gap)_-_var(--path-options-gap-x))] ms-0 bg-transparent';
			}

			&:after {
				--at-apply: 'content-empty -translate-x-[calc(50%-var(--spacing))] -translate-y-1/2 size-[--fluid-32-36-t420] shadow-none';
				background-color: var(--path-icon-clr);
				mask: var(--path-icon, linear-gradient(transparent 0 0)) no-repeat center;
			}

			button {
				--at-apply: 'rounded-full b-2 b-transparent grid-center size-[--path-button-size] relative';

				&:before {
					--at-apply: 'absolute content-empty rounded-full inset-0 outline-2 outline-offset-1 op-0';
					outline-color: theme('colors.yellow.600');
					transition-property: outline-offset, opacity;
					transition-duration: var(--transition-duration);
					transition-timing-function: var(--transition-timing-function);
				}

				span {
					--at-apply: 'brightness-80 block size-[--fluid-24-28-t420]';
				}

				&:hover,
				&:focus-visible {
					span {
						--at-apply: 'brightness-100';
					}
				}
			}

			button[aria-checked='true'] {
				&:before {
					--at-apply: 'op-60 -outline-offset-2';
				}

				span {
					--at-apply: 'brightness-100';
				}
			}
		}

		#rune-select-primary,
		#rune-select-secondary,
		#rune-select-shards {
			--transition-timing-function: ease-in-out;
			--path-button-size: var(--fluid-40-52-t420);
			--path-options-width: calc(var(--path-button-size) * var(--path-options-length));
			--path-row-py: var(--fluid-f420-0-8-t760);
			--path-options-gap-x: var(--fluid-f400-0-4-t420);
			--selected-path-width: var(--fluid-56-64-t420);
			--selected-path-to-options-gap: var(--fluid-f760-16-24-t768);
			--selected-keystone-width: calc(var(--spacing) * 5.5);
			--selected-slot-width: calc(var(--spacing) * 4.5);
			--keystone-row-py: var(--fluid-20-33-t760);
			--keystone-row-button-size: calc(var(--spacing) * 12);
			--keystone-row-height: calc(var(--keystone-row-button-size) + 2 * var(--keystone-row-py));
			--slot-bg: theme('colors.neutral.900');
			--slot-border-clr: theme('colors.neutral.500');
			--slot-row-button-size: calc(var(--spacing) * 11);
			--slot-row-height: calc(var(--slot-row-button-size) + 2 * var(--slot-row-py));

			--primary-slot-row-button-size: calc(var(--spacing) * 11);
			--primary-path-row-mb: calc(7 * var(--spacing));
			--primary-slot-row-py: var(--fluid-14-30-t760);
			--primary-slot-row-height: calc(var(--primary-slot-row-button-size) + 2 * var(--primary-slot-row-py));

			--secondary-slot-row-button-size: calc(var(--spacing) * 11);
			--secondary-path-row-mb: calc(var(--spacing) * 5);
			/* possibly has to be 4 smaller than `--primary-slot-row-py` not sure */
			--secondary-slot-row-py: var(--fluid-10-19-t760);
			--secondary-middle-row-py-diff: calc(1 * var(--spacing));
			--secondary-slot-row-height: calc(var(--secondary-slot-row-button-size) + 2 * var(--secondary-slot-row-py));

			--selected-dots-column-clr: var(--path-icon-clr, var(--slot-border-clr));
			--selected-dots-column-lining-clr: hsl(0 100% 100% / 0.6);
			--selected-dots-column-lining-clr: hsl(from var(--path-icon-clr, var(--slot-border-clr)) h calc(s * 1.4) calc(l * 1.2));

			--at-apply: 'relative h-max';

			@media (width < 760px) {
				--primary-path-row-mb: var(--fluid-20-32-t760);
				--secondary-path-row-mb: var(--spacing);
				--selected-path-to-options-gap: var(--fluid-0-16-t420);
			}

			&::before {
				--at-apply: 'absolute content-empty start-[calc(var(--selected-path-width)_/_2)] top-[calc(var(--selected-path-width)_+_var(--path-row-py))] bottom-[calc(var(--slot-row-height)_/_2)] bg-[--selected-dots-column-clr] w-1 -translate-x-1/2 op-60';
				box-shadow:
					0 0 6px 0 var(--path-icon-clr),
					inset 1px 0 0 var(--selected-dots-column-lining-clr),
					inset -1px 0 0 var(--selected-dots-column-lining-clr);
			}

			:where([role='radiogroup']),
			:where([data-placeholder-secondary-slot-row]) {
				&[data-keystone] {
					--at-apply: 'py-[--keystone-row-py] b-y b-[--path-icon-clr]';
					border-image: linear-gradient(90deg, transparent 0%, var(--path-icon-clr) 20%, var(--path-icon-clr) 80%, transparent 100%) 1;

					> span {
						--at-apply: 'absolute size-auto m-unset text-xs tracking-widest font-300 uppercase text-[--path-icon-clr] start-[calc(var(--selected-path-width)_+_var(--selected-path-to-options-gap))] -top-1 -translate-y-full';
						clip: unset;
					}
				}
			}
		}

		#rune-select-primary {
			--path-row-mb: var(--primary-path-row-mb);
			--slot-row-py: var(--primary-slot-row-py);
		}

		#rune-select-secondary {
			--path-row-mb: var(--secondary-path-row-mb);
			--slot-row-py: var(--secondary-slot-row-py);
			--selected-dot-mt-translate: calc(var(--primary-path-row-mb) - var(--secondary-path-row-mb) + 1px);
			--path-icon-clr: var(--slot-border-clr);

			&:before {
				inset-block-end: calc(0.5 * (var(--secondary-slot-row-button-size) + 2 * var(--slot-row-py)));
			}

			[role='radiogroup'],
			[data-placeholder-secondary-slot-row] {
				&:nth-of-type(4) {
					&:before,
					&:after {
						--at-apply: 'op-0';
					}
				}
				--secondary-slot-first-dot-translate-y: calc((var(--keystone-row-height) - var(--slot-row-height)) / 2 + var(--selected-dot-mt-translate));
				--secondary-slot-second-dot-translate-y: calc(var(--keystone-row-height) - var(--secondary-slot-row-height) + (var(--primary-slot-row-height) - var(--secondary-slot-row-height)) / 2 + var(--selected-dot-mt-translate) + 1px);

				@media (width < 760px) {
					& {
						--secondary-slot-first-dot-translate-y: calc(var(--slot-row-height) / 2);
						--secondary-slot-second-dot-translate-y: calc(var(--slot-row-height) / 2);
					}
				}

				&:nth-of-type(n + 2) {
					--selected-dot-translate-y: var(--secondary-slot-first-dot-translate-y);

					&:before {
						--at-apply: 'translate-y-[--selected-dot-translate-y]';
					}

					&:after {
						--at-apply: 'translate-y-[calc(-50%_+_var(--selected-dot-translate-y))]';
					}
				}

				&:nth-of-type(3) {
					--selected-dot-translate-y: var(--secondary-slot-second-dot-translate-y);

					&:before {
						--at-apply: 'translate-y-[--selected-dot-translate-y]';
					}

					&:after {
						--at-apply: 'translate-y-[calc(-50%_+_var(--selected-dot-translate-y))]';
					}
				}

				&:nth-of-type(n + 2):after {
					--at-apply: 'hidden';
				}
			}

			&[data-slots-filled='1'],
			&[data-slots-filled='2'] {
				[role='radiogroup']:nth-of-type(2):after {
					--at-apply: 'content-empty block';
				}
			}

			&[data-slots-filled='2'] {
				[role='radiogroup'] {
					&:nth-of-type(3):after {
						--at-apply: 'content-empty block';
					}

					&:nth-of-type(n + 2):not(:has(button[aria-checked='true'])) {
						> button:not(:hover):not(:focus-visible) {
							--at-apply: 'b-[--slot-border-clr]';

							img {
								--at-apply: 'grayscale';
							}
						}
					}
				}
			}

			[data-placeholder-secondary-slot-row] {
				--at-apply: 'box-content h-[calc(var(--secondary-slot-row-button-size)_+_2_*_var(--slot-row-py))] py-0 grid grid-cols-[auto_1fr] grid-rows-[auto_auto]';

				&:nth-of-type(2) {
					--at-apply: 'pt-[--selected-dot-translate-y]';
				}

				&:nth-of-type(3) {
					--at-apply: 'pt-[calc(var(--secondary-slot-second-dot-translate-y)_-_var(--secondary-slot-first-dot-translate-y))]';
				}

				&:before {
					--at-apply: 'row-span-full';
					--selected-dot-translate-y: 0px;
				}

				h3 {
					--at-apply: 'uppercase tracking-wider self-end text-sm';
				}

				p {
					--at-apply: 'text-neutral-400 text-xs max-w-[--path-options-width] leading-4.25 self-start';
				}
			}
		}

		@media (width < 760px) {
			#rune-select-primary {
				--at-apply: 'mbe-[--fluid-12-8-t420]';
			}
			#rune-select-secondary {
				--at-apply: 'mbe-[--fluid-16-12-t420]';
			}
		}

		#rune-select-shards {
			--at-apply: 'mbs-[calc(0.5*var(--selected-indicator-width)-1px)]';
			--button-size-share: 0.6;
			--padding-size-share: 0.4;
			--slot-row-button-size: calc(var(--primary-slot-row-height) * var(--button-size-share) / 2);
			--slot-row-py: calc(var(--primary-slot-row-height) * var(--padding-size-share) / 4);
			--vertical-pbe: calc(5 * var(--spacing));

			&:before {
				--at-apply: 'top-[calc(var(--slot-row-height)_/_2)]';
			}

			@media (width < 760px) {
				& {
					--at-apply: 'my-0 pbe-[--vertical-pbe]';
					--slot-row-button-size: calc(7.5 * var(--spacing));
				}

				&::before {
					--at-apply: 'inset-be-[calc(0.5*var(--slot-row-height)+var(--vertical-pbe))]';
				}
			}
		}

		#rune-select-dialog-hover-tooltip {
			--at-apply: 'b-2 inline-(--width) fixed -translate-x-1/2 -translate-y-[calc(var(--height)_+_1rem)] p-[--fluid-8-28-t810] leading-5.5';
			--width: 21.5rem;
			--tooltip-max-w: var(--width);
			--tooltip-offset-y: calc(3 * var(--spacing));
			position-anchor: --rune-dialog-tooltip-anchor;
			inset-block-start: auto;
			inset-block-end: calc(anchor(start) + var(--tooltip-offset-y));

			@media (width < 760px) {
				& {
					--at-apply: 'b-1';
				}
			}

			h4 {
				--at-apply: 'font-600 text-white uppercase mb-1 tracking-wide';
			}

			> div {
				--at-apply: 'text-neutral-300';

				lol-uikit-tooltipped-keyword,
				lol-uikit-tooltipped-keyword font {
					--at-apply: 'text-white';
				}

				rules {
					color: inherit;
				}

				li {
					--at-apply: 'ms-5';

					/* WORKAROUND for grasp of undying that has nested <rules>, maybe need to parse it properly if more things do it. Might not be necessary if when implementing runes, they get `transformAbilityText` in updateData and it inserts missing </li> */
					rules {
						--at-apply: '-ms-5 block';
					}
				}
			}

			> p.alert {
				--at-apply: 'mbs-[--unknown-alert-mt]';
			}

			> footer {
				--at-apply: 'b-bs b-[--ui-btn-border-clr] mbs-2 pbs-1 text-end';

				@media (hover: hover) and (pointer: fine) {
					&:not([data-shown]),
					&[data-shown='false'] {
						--at-apply: 'hidden';
					}
				}
			}
		}
	}
}
</style>
