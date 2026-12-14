<script setup vapor lang="ts">
import { DamageSource } from '@lolcalc/core/DamageSource';
import { itemBuyability } from '@lolcalc/core/specifics/item';
import { imgUrl, MISC, UI } from '@lolcalc/data';
import type { IItem } from '@lolcalc/data/types';

const globalKeyModifiers = useGlobalKeyModifiers();

const { damageSources, damageTargets, sourcesTargetsRef } = useCalculatorState();

const isSourcesMounted = ref(false);
const isTargetsMounted = ref(false);

const dragDropIndex = ref<number>();
const dragDropTarget = shallowRef<DamageSource[]>();
const dragPreview = useTemplateRef<{ el: ShallowRef<HTMLElement | null> }>('dragPreview');
const dragging = shallowRef<{
	isDuplicate: boolean;
	index: number;
	source: DamageSource[];
}>();

const { updateThumbnail } = useDamageSourceThumbnail();

function onDragstart(event: DragEvent, index: number, source: DamageSource[], isDuplicate: boolean) {
	/* possible improvement - update the source-thumbnail on drag button mousedown so it's always ready when the drag starts? */
	updateThumbnail(toValue(dragPreview.value!.el), source[index]!);

	dragging.value = { index, source, isDuplicate };
	event.stopPropagation();
	event.dataTransfer!.effectAllowed = isDuplicate ? 'copy' : 'move';
	event.dataTransfer!.setDragImage(toValue(dragPreview.value!.el)!, 0, 0);

	event.currentTarget && (event.currentTarget as Node).addEventListener('dragend', () => (dragging.value = undefined), { once: true });
}

function onDragenter(event: DragEvent, index: number, target: DamageSource[], isList = false) {
	if (dragging.value) {
		dragDropTarget.value = target;
		[dragDropIndex.value] = isList ? getListDropTargetIndex(target, dragging.value.index, dragging.value.source) : getDropTargetIndex(event, index, target, dragging.value.index, dragging.value.source);
	}
}

function onDragover(event: DragEvent, index: number, target: DamageSource[], isList = false) {
	if (dragging.value) {
		dragDropTarget.value = target;
		[dragDropIndex.value] = isList ? getListDropTargetIndex(target, dragging.value.index, dragging.value.source) : getDropTargetIndex(event, index, target, dragging.value.index, dragging.value.source);
		if (dragDropIndex.value !== undefined) {
			event.preventDefault();
		}
	}
}

function onDragleave(event: DragEvent) {
	if (dragging.value) {
		if (!event.currentTarget || !event.relatedTarget || !(event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
			dragDropTarget.value = undefined;
			dragDropIndex.value = undefined;
		}
	}
}

function onDrop(event: DragEvent, index: number, target: DamageSource[], isList = false) {
	dragDropIndex.value = undefined;
	dragDropTarget.value = undefined;
	if (!dragging.value) {
		return;
	}

	let [toIndex, fromIndex] = isList ? getListDropTargetIndex(target, dragging.value.index, dragging.value.source) : getDropTargetIndex(event, index, target, dragging.value.index, dragging.value.source);
	if (toIndex === undefined || fromIndex === undefined) {
		return;
	}

	let newItem: DamageSource;
	if (dragging.value.isDuplicate) {
		newItem = dragging.value.source[fromIndex]!.clone();
	} else {
		newItem = dragging.value.source.splice(fromIndex, 1)[0]!;
		toIndex = target === dragging.value.source && fromIndex < toIndex ? toIndex - 1 : toIndex;
	}

	if (target.length === 1 && !target[0]!.anythingFilled.value) {
		target[0] = newItem;
	} else {
		target.splice(toIndex, 0, newItem);
	}

	if (!dragging.value.source.length) {
		add(dragging.value.source);
	}

	dragging.value = undefined;
	nextTick(() => tutorialEvent('scoreboardItemMoved', { damageSource: newItem.id }));
}

function getDropTargetIndex(event: DragEvent, index: number, target: DamageSource[], fromIndex: number, source: DamageSource[]): [toIndex: number | undefined, fromIndex: number | undefined] {
	if (fromIndex === index && source === target) {
		return [undefined, undefined];
	}

	let toIndex;
	if (source === target) {
		if (index === fromIndex - 1) {
			toIndex = index;
		} else if (index === fromIndex + 1) {
			toIndex = index + 1;
		}
	}
	if (toIndex === undefined) {
		const el = event.currentTarget as HTMLElement;
		const rect = el.getBoundingClientRect();
		const rectSize = rect.height;
		const posInEl = event.clientY - rect.top;
		const midpoint = rectSize / 2;

		toIndex = posInEl < midpoint ? index : index + 1;
	}

	return [toIndex, fromIndex];
}

function getListDropTargetIndex(target: DamageSource[], fromIndex: number, source: DamageSource[]) {
	return source === target ? [undefined, undefined] : [target.length, fromIndex];
}

function remove(index: number, target: DamageSource[]) {
	const [damageSource] = target.splice(index, 1);
	for (const source of damageSources) {
		for (const effect of source.appliedEffects.value) {
			if (effect.source.value === damageSource) {
				effect.source.value = undefined;
			}
		}
	}
	for (const source of damageTargets) {
		for (const effect of source.appliedEffects.value) {
			if (effect.source.value === damageSource) {
				effect.source.value = undefined;
			}
		}
	}
	for (const unwatch of damageSource!.watchHandles) {
		unwatch();
	}
	for (const unwatch of damageSource!.internalData.value._watchHandles || []) {
		unwatch();
	}
	nextTick(() => tutorialEvent('scoreboardItemRemoved', {}));
}

function add(target: DamageSource[]) {
	target.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
}

function duplicate(index: number, target: DamageSource[], shift: boolean) {
	tutorialEvent('scoreboardItemDuplicated', { damageSource: target[index]!.id });
	const newItem = target[index]!.clone();
	if (shift) {
		const into = target === damageSources ? damageTargets : damageSources;
		if (into.length > 1 || into[0]?.anythingFilled.value) {
			into.push(newItem);
		} else {
			into[0] = newItem;
		}
	} else {
		target.splice(index + 1, 0, newItem);
	}
}

function changeGroup(index: number, target: DamageSource[], alt: boolean) {
	const into = target === damageSources ? damageTargets : damageSources;
	let newItem: DamageSource;
	if (alt) {
		newItem = target[index]!.clone();
	} else {
		newItem = target.splice(index, 1)[0]!;
		!target.length && target.push(new DamageSource(undefined, undefined, undefined, sourcesTargetsRef));
	}
	if (into.length > 1 || into[0]?.anythingFilled.value) {
		into.push(newItem);
	} else {
		into[0] = newItem;
	}
	nextTick(() => tutorialEvent('scoreboardItemMoved', { damageSource: newItem.id }));
}

function move(index: number, target: DamageSource[], toIndex: number, alt: boolean) {
	const targetId = target[index]!.id;
	const newItem = alt ? target[index]!.clone() : target.splice(index, 1)[0]!;
	target.splice(toIndex, 0, newItem);
	nextTick(() => (alt ? tutorialEvent('scoreboardItemDuplicated', { damageSource: targetId }) : tutorialEvent('scoreboardItemMoved', { damageSource: newItem.id })));
}

function clearSource(source: DamageSource) {
	source.clear();
	nextTick(() => tutorialEvent('scoreboardItemRemoved', { damageSource: source.id }));
}

let itemDragData:
	| {
			source: DamageSource;
			slotIndex: number;
			item: IItem;
	  }
	| undefined;

function onItemDragstart(event: DragEvent, source: DamageSource, slotIndex: number) {
	event.dataTransfer!.effectAllowed = globalKeyModifiers.value.alt ? 'copy' : 'move';
	itemDragData = {
		source,
		slotIndex,
		item: source.items.value[slotIndex]!,
	};
	event.currentTarget && (event.currentTarget as Node).addEventListener('dragend', () => (itemDragData = undefined), { once: true });
}

function onItemDragEnter(event: DragEvent, target: DamageSource) {
	if (itemDragData && itemDragData.source !== target) {
		(event.currentTarget as HTMLElement).dataset.dropBuyability = itemBuyability(itemDragData.item, target, false, true, !globalKeyModifiers.value.alt).toString();
	}
}

function onItemDragover(event: DragEvent, target: DamageSource) {
	if (itemDragData && (itemDragData.source === target || itemBuyability(itemDragData.item, target, false, true, !globalKeyModifiers.value.alt) === 1)) {
		event.preventDefault();
	}
}

function onItemDragLeave(event: DragEvent) {
	if (!event.currentTarget || !event.relatedTarget || !(event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
		(event.currentTarget as HTMLElement).removeAttribute('data-drop-buyability');
	}
}

function onItemDrop(event: DragEvent, target: DamageSource, slotIndex?: number) {
	if (event.target) {
		let el = event.currentTarget as HTMLElement;
		if (slotIndex !== undefined) {
			el = el.parentElement!;
		}
		el.removeAttribute('data-drop-buyability');
	}

	if (itemDragData && ((target === itemDragData.source && !globalKeyModifiers.value.alt) || itemBuyability(itemDragData.item, target, false, true, !globalKeyModifiers.value.alt) === 1)) {
		const item = globalKeyModifiers.value.alt ? itemDragData.source.items.value[itemDragData.slotIndex]! : itemDragData.source.removeItem(itemDragData.slotIndex)!;
		/* if no target slot or copying and there's already an item at the index */
		if (slotIndex === undefined || (globalKeyModifiers.value.alt && target.items.value[slotIndex])) {
			target.addItem(item, false);
		} else {
			target.moveItem(item, slotIndex, itemDragData.source, itemDragData.slotIndex);
		}
	}
	itemDragData = undefined;
	nextTick(() => tutorialEvent('scoreboardItemsInteracted', { damageSource: target.id }));
}

const expandOnMounted = computed(() => damageSources.length === 1 && damageTargets.length === 1);

const mirrorLayout = ref(false);

onMounted(() => {
	mirrorLayout.value = localStorage.getItem('lolcalc-mirror-scoreboard-layout') === 'true';
});

function setLocalMirrorLayout(event: Event) {
	localStorage.setItem('lolcalc-mirror-scoreboard-layout', (event.target as HTMLInputElement).checked.toString());
}

/* also used in <TheTutorial>, keep state key in sync */
const isDisplayingTargets = useState<boolean>('scoreboardDisplayTargets', () => false);
const listContainer = useTemplateRef('listContainer');

/* media query needs to be kept in sync with the <TheTutorial>'s `scoreboardSeparateGroupLayoutMQ` */
let separateGroupLayoutMQ: MediaQueryList | undefined;

function updateSmallScreenScrollX() {
	if (listContainer.value && separateGroupLayoutMQ?.matches) {
		const gap = parseFloat(getComputedStyle(listContainer.value).columnGap) ?? 0;
		listContainer.value.style.setProperty('--children-offset-x', `${(0.5 * (gap + listContainer.value.clientWidth)).toFixed(4)}px`);
	}
}

function swapToOtherGroup() {
	isDisplayingTargets.value = !isDisplayingTargets.value;
	updateSmallScreenScrollX();
	nextTick(() => tutorialEvent('scoreboardLayoutChanged', {}, true));
}

function notifyTutorialLayoutChanged() {
	tutorialEvent('scoreboardLayoutChanged', {}, false);
}

onMounted(() => {
	window.addEventListener('resize', updateSmallScreenScrollX, { passive: true });
	separateGroupLayoutMQ = window.matchMedia('(width < 1079px)');
	separateGroupLayoutMQ.addEventListener('change', notifyTutorialLayoutChanged);
	updateSmallScreenScrollX();
});

onBeforeUnmount(() => {
	window.removeEventListener('resize', updateSmallScreenScrollX);
	separateGroupLayoutMQ?.removeEventListener('change', notifyTutorialLayoutChanged);
});

let roleQuestImagesLoaded = false;
let dragonImagesLoaded = false;

function loadRoleQuestImages() {
	if (!roleQuestImagesLoaded) {
		roleQuestImagesLoaded = true;
		useLoadImages(Object.keys(MISC.roleQuests).flatMap((quest) => [imgUrl(`game/assets/ux/lol/rolequest_icon${quest}_complete.png`), imgUrl(`game/assets/ux/lol/rolequest_icon${quest}32.png`)]));
	}
}

function loadDragonImages() {
	if (!dragonImagesLoaded) {
		dragonImagesLoaded = true;
		useLoadImages([imgUrl(`game/${UI.dragons.Chemtech.stack.spriteSheet}`)]);
	}
}
</script>

<template>
	<section id="scoreboard" :class="{ mirrored: mirrorLayout }">
		<h2>configuration scoreboard</h2>
		<button id="swap-scoreboard-group" class="switch-group pretend-ui-btn" @click="swapToOtherGroup">swap to {{ isDisplayingTargets ? 'sources' : 'targets' }}</button>
		<label for="scoreboard-mirror-layout">
			<input id="scoreboard-mirror-layout" v-model="mirrorLayout" type="checkbox" @change="setLocalMirrorLayout" />
			mirror layout
		</label>
		<div ref="listContainer" :class="{ 'displaying-targets': isDisplayingTargets }">
			<h3>damage sources</h3>
			<ul
				id="scoreboard-sources"
				@dragenter="onDragenter($event, damageSources.length - 1, damageSources, true)"
				@dragover="onDragover($event, damageSources.length - 1, damageSources, true)"
				@dragleave="onDragleave"
				@drop="onDrop($event, damageSources.length - 1, damageSources, true)"
			>
				<CalculatorScoreboardItem
					v-for="(value, index) in damageSources"
					:key="value.id"
					:value
					:index
					:expand-on-mounted="expandOnMounted && !isSourcesMounted"
					:can-remove="damageSources.length > 1"
					:can-move-down="index !== damageSources.length - 1"
					:data-drop-direction="dragDropTarget === damageSources ? (dragDropIndex === index ? 'before' : dragDropIndex === index + 1 ? 'after' : undefined) : undefined"
					data-group="sources"
					@mounted="isSourcesMounted = true"
					@clear="clearSource(value)"
					@remove="remove(index, damageSources)"
					@duplicate="duplicate(index, damageSources, $event)"
					@change-group="changeGroup(index, damageSources, $event)"
					@move="(toIndex, alt) => move(index, damageSources, toIndex, alt)"
					@dragstart="(event, isDuplicate) => onDragstart(event, index, damageSources, isDuplicate)"
					@dragenter.stop="onDragenter($event, index, damageSources)"
					@dragover.stop="onDragover($event, index, damageSources)"
					@dragleave.stop="onDragleave"
					@drop.stop="onDrop($event, index, damageSources)"
					@item-dragstart="(event, slotIndex) => onItemDragstart(event, value, slotIndex)"
					@item-list-dragenter="onItemDragEnter($event, value)"
					@item-list-dragover="onItemDragover($event, value)"
					@item-list-dragleave="onItemDragLeave"
					@item-list-drop="(event, slotIndex) => onItemDrop(event, value, slotIndex)"
					@role-quest-focused="loadRoleQuestImages"
					@dragons-focused="loadDragonImages"
				/>
				<li>
					<button class="pretend-ui-btn" :disabled="damageSources.length === 1 && !damageSources[0]?.anythingFilled.value" @click="add(damageSources)">add damage source</button>
				</li>
			</ul>
			<h3>damage targets</h3>
			<ul
				id="scoreboard-targets"
				@dragenter="onDragenter($event, damageTargets.length - 1, damageTargets, true)"
				@dragover="onDragover($event, damageTargets.length - 1, damageTargets, true)"
				@dragleave="onDragleave"
				@drop="onDrop($event, damageTargets.length - 1, damageTargets, true)"
			>
				<CalculatorScoreboardItem
					v-for="(value, index) in damageTargets"
					:key="value.id"
					:value
					:index
					:expand-on-mounted="expandOnMounted && !isTargetsMounted"
					:can-remove="damageTargets.length > 1"
					:can-move-down="index !== damageTargets.length - 1"
					:data-drop-direction="dragDropTarget === damageTargets ? (dragDropIndex === index ? 'before' : dragDropIndex === index + 1 ? 'after' : undefined) : undefined"
					data-group="targets"
					is-right
					@mounted="isTargetsMounted = true"
					@clear="clearSource(value)"
					@remove="remove(index, damageTargets)"
					@duplicate="duplicate(index, damageTargets, $event)"
					@change-group="changeGroup(index, damageTargets, $event)"
					@move="(toIndex, alt) => move(index, damageTargets, toIndex, alt)"
					@dragstart="(event, isDuplicate) => onDragstart(event, index, damageTargets, isDuplicate)"
					@dragenter.stop="onDragenter($event, index, damageTargets)"
					@dragover.stop="onDragover($event, index, damageTargets)"
					@dragleave.stop="onDragleave"
					@drop.stop="onDrop($event, index, damageTargets)"
					@item-dragstart="(event, slotIndex) => onItemDragstart(event, value, slotIndex)"
					@item-list-dragenter="onItemDragEnter($event, value)"
					@item-list-dragover="onItemDragover($event, value)"
					@item-list-dragleave="onItemDragLeave"
					@item-list-drop="(event, slotIndex) => onItemDrop(event, value, slotIndex)"
					@role-quest-focused="loadRoleQuestImages"
					@dragons-focused="loadDragonImages"
				/>
				<li>
					<button class="pretend-ui-btn" :disabled="damageTargets.length === 1 && !damageTargets[0]?.anythingFilled.value" @click="add(damageTargets)">add damage target</button>
				</li>
			</ul>
			<CalculatorDamageSourceThumbnail ref="dragPreview" />
		</div>
	</section>
</template>

<style>
@layer components {
	#scoreboard {
		--at-apply: 'b-b b-neutral-700 mbs-[--fluid-8-20-t768] relative mx-auto inline-max';
		--config-els-gap: calc(2 * var(--spacing));
		--config-els-cols: 3;
		--scoreboard-gap-x: var(--fluid-f1092-18-40-t1114);
		--scoreboard-item-base-px: var(--fluid-f540-10-16-t600);
		--scoreboard-item-ps: var(--fluid-f1126-10-16-t1194);
		--scoreboard-item-pe: var(--fluid-f1126-10-16-t1194);
		--scoreboard-item-b-w: 0.25rem;
		/* 3 config el columns starting from `1680px` that go up to 256px */
		/* --scoreboard-item-max-w: calc(var(--scoreboard-item-ps) + var(--scoreboard-item-pe) + 3 * var(--config-el-max-w) + 2 * var(--config-els-gap) + var(--scoreboard-item-b-w)); */
		--scoreboard-item-max-w: max-content;
		--runes-stats-img-w: calc(5 * var(--spacing));
		--runes-stats-text-w: calc(20 * var(--spacing));
		--runes-stats-px: calc(0.5 * var(--spacing));
		--runes-stats-section-w: calc(2 * var(--runes-stats-px) + 2 * (var(--runes-stats-img-w) + var(--runes-stats-text-w)) + 1px /* 1px is border */);

		> label {
			--at-apply: 'whitespace-nowrap absolute end-0 top-3.5 -translate-y-1/2 leading-none';
		}

		.switch-group {
			--at-apply: 'hidden absolute -translate-y-1/2 top-3.5 start-0 px-2 pbe-0.75 pbs-0.25 inline-max';

			/* @media (width < 1079px) { */
			/* 	& { */
			/* 		--at-apply: 'block'; */
			/* 	} */
			/* } */
		}

		> div {
			--at-apply: 'mbs-3 mx-auto gap-x-[--scoreboard-gap-x] max-inline-full of-x-auto inline-full grid grid-flow-col grid-rows-[min-content_1fr] grid-cols-[repeat(2,minmax(0,var(--scoreboard-item-max-w)))] relative pb-2 justify-center';

			&::after {
				--at-apply: 'bg-neutral-700 w-px content-empty start-1/2 top-2 bottom-0 absolute -translate-x-1/2';
			}

			> h3 {
				--at-apply: 'text-center text-lg font-500 text-neutral-200 text-start';

				&:nth-of-type(2) {
					--at-apply: 'text-end';
				}
			}

			> ul {
				--at-apply: 'inline-full';

				&:first-of-type {
					--at-apply: 'justify-self-end';
				}

				&:last-of-type {
					--at-apply: 'justify-self-start';
				}

				> li:last-child {
					--at-apply: 'grid-center h-18';

					> button {
						--at-apply: 'py-1 px-2';
					}
				}
			}

			> .damage-source-thumbnail {
				--at-apply: 'absolute -z-1 -start-[9999px] -top-[9999px]';
			}

			[data-drop-direction] {
				--at-apply: 'relative';
				--drop-indicator-bg-direction: 180deg;

				&::before,
				&::after {
					--at-apply: 'content-empty absolute z-10';
				}

				&::before {
					--at-apply: 'inset-0';
					--b-w: 0.5px;
					background-image: linear-gradient(var(--drop-indicator-bg-direction), hsl(0 100% 100%) 0px, hsl(0 100% 100%) var(--b-w), hsl(0 100% 100% / 0.2) var(--b-w), transparent 1.5rem);
				}

				&::after {
					--at-apply: 'top-0.5 start-1/2 -translate-x-1/2 size-4 bg-neutral-300';
					mask: icon('i-ph:caret-up-bold') center / 100% 100% no-repeat;
				}
			}

			[data-drop-direction='before']:first-child::before {
				--b-w: 1px;
			}

			[data-drop-direction='after'] {
				--drop-indicator-bg-direction: 0deg;

				&::after {
					--at-apply: 'bottom-0.5 top-auto rotate-180';
				}

				&:nth-last-child(2)::before {
					--b-w: 1px;
				}
			}

			/* @media (width < 1680px) { */
			/* 	& { */
			/* 		--config-els-cols: 2; */
			/* 		grid-template-columns: repeat(2, minmax(calc(var(--config-els-cols) * var(--config-el-min-w) + var(--config-els-gap) + var(--scoreboard-item-pe) + var(--scoreboard-item-ps) + var(--scoreboard-item-b-w)), auto)); */
			/* 	} */
			/* } */

			/* @media (width < 1079px) { */
			/* 	& { */
			/* 		--at-apply: 'of-clip inline-[200%] max-inline-full grid-cols-[repeat(2,100%)]'; */
			/* 		--scoreboard-item-ps: var(--scoreboard-item-base-px); */
			/* 		--scoreboard-item-pe: var(--scoreboard-item-base-px); */

			/* 		> ul:first-of-type, */
			/* 		> h3:first-of-type { */
			/* 			--at-apply: '-me-[--children-offset-x,0px]'; */
			/* 		} */

			/* 		> ul:last-of-type, */
			/* 		> h3:last-of-type { */
			/* 			--at-apply: 'ms-[--children-offset-x,0px]'; */
			/* 		} */

			/* 		> h3:first-of-type { */
			/* 			--at-apply: 'ps-[--children-offset-x,0px]'; */
			/* 		} */

			/* 		&.displaying-targets { */
			/* 			> ul:first-of-type, */
			/* 			> h3:first-of-type { */
			/* 				--at-apply: 'me-[--children-offset-x,0px]'; */
			/* 			} */

			/* 			> ul:last-of-type, */
			/* 			> h3:last-of-type { */
			/* 				--at-apply: '-ms-[--children-offset-x,0px]'; */
			/* 			} */

			/* 			> h3:first-of-type { */
			/* 				--at-apply: 'ps-0'; */
			/* 			} */

			/* 			> h3:last-of-type { */
			/* 				--at-apply: 'pe-[--children-offset-x,0px]'; */
			/* 			} */
			/* 		} */

			/* 		> ul:first-of-type { */
			/* 			--scoreboard-item-ps: calc(var(--scoreboard-item-base-px) - var(--scoreboard-item-b-w)); */
			/* 		} */

			/* 		> ul:last-of-type { */
			/* 			--scoreboard-item-pe: calc(var(--scoreboard-item-base-px) - var(--scoreboard-item-b-w)); */
			/* 		} */
			/* 	} */

			/* 	&::after { */
			/* 		--at-apply: 'hidden'; */
			/* 	} */
			/* } */

			/* @media (width < 400px) and (width >= 375px) { */
			/* 	& { */
			/* 		--scoreboard-item-ps: var(--fluid-f375-4-10-t400); */
			/* 		--scoreboard-item-pe: var(--fluid-f375-4-10-t400); */

			/* 		> ul:first-of-type { */
			/* 			--scoreboard-item-pe: calc(var(--fluid-f375-5-11-t400) + var(--scoreboard-item-b-w)); */
			/* 		} */

			/* 		> ul:last-of-type { */
			/* 			--scoreboard-item-ps: calc(var(--fluid-f375-5-11-t400) + var(--scoreboard-item-b-w)); */
			/* 		} */
			/* 	} */
			/* } */
		}

		/* @media (width < 539px) { */
		/* 	& { */
		/* 		--at-apply: 'grid grid-cols-2'; */
		/* 	} */

		/* 	> h2 { */
		/* 		--at-apply: 'col-span-full mbe-[--fluid-8-12-t540]'; */
		/* 	} */

		/* 	> label, */
		/* 	.switch-group { */
		/* 		--at-apply: 'static translate-0'; */
		/* 	} */

		/* 	> label { */
		/* 		--at-apply: 'justify-self-end self-center'; */
		/* 	} */

		/* 	> div { */
		/* 		--at-apply: 'col-span-full mbs-2'; */
		/* 	} */
		/* } */
	}

	.damage-source-thumbnail {
		--at-apply: 'pointer-events-none bg-[--cyan-bg] items-center p-1 b b-[--ui-btn-border-clr] gap-1 flex inline-max relative';

		> :nth-child(1) {
			--at-apply: 'size-12 of-hidden rounded-full relative b b-[--ui-btn-border-clr]';

			> img {
				--at-apply: 'size-14 -ms-1 -mt-1 max-w-none';
			}
		}

		> :nth-child(2) {
			--at-apply: 'absolute bg-black rounded-full top-11 start-11.5 translate-center text-xs/3 size-5 text-center grid-center b b-[--ui-btn-border-clr]';
		}

		> :nth-child(3) {
			--at-apply: 'flex flex-col items-center self-center gap-1';

			> :first-child {
				--at-apply: 'size-5';
			}

			> :last-child {
				--at-apply: 'size-4';
			}
		}

		> :nth-child(4) {
			--at-apply: 'grid grid-cols-3 grid-rows-2 gap-0.5 relative';

			> li {
				--at-apply: 'size-5.5 bg-black';

				&:nth-of-type(7) {
					--at-apply: 'rounded-full of-clip absolute end-0 top-1/2 -translate-y-1/2';
				}
			}
		}
	}
}
</style>
