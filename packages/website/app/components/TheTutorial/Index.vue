<script setup vapor lang="ts">
import type { ITutorialStepId, ITutorialEvent } from '~/utils/tutorial';
import { TUTORIAL_STEP_IDS, attachTutorialSink, saveTutorialState, tutorialStepKinds, useTutorialState } from '~/utils/tutorial';
import type { ITutorialStepDef } from './steps';
import { tutorialSteps, TUTORIAL_EVENT_TO_STEP_IDS, TUTORIAL_STEP_PRIORITIES } from './steps';

const GLOW_CLASS = 'rotating-glow';
const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const tutorialState = useTutorialState();
const calculatorState = useCalculatorState();
const el = useTemplateRef<HTMLElement>('el');
/* also used in <CalculatorScoreboard>, keep state key in sync. Needed to properly reposition tutorial when scoreboard's layout changes on small screens where only 1 group is visible */
const scoreboardIsDisplayingTargets = useState<boolean>('scoreboardDisplayTargets', () => false);

const currentStepId = shallowRef<ITutorialStepId>();
const step = computed(() => (currentStepId.value ? tutorialSteps[currentStepId.value] : undefined));
const isGreeting = computed(() => currentStepId.value === 'greeting');

const notDoneGuidedStepIds = new Set<ITutorialStepId>();
/** general steps that are ready to be shown when tutorial is freed up */
const pendingGeneralSteps: ITutorialStepId[] = [];
let lastInteractedIds: ITutorialEventSourceIds = {};
/** <main id="index"> */
let originalParent: ParentNode | null = null;
let highlightedEl: Element | undefined;
let currentAnchor: HTMLElement | null | undefined;
let raf = 0;
let focusNext = false;
/** when guided tutorialing and "ok" was explicitly clicked */
let scrollToAnchor = false;

/* whether the scoreboard's layout is separated into 2 groups, one being off-screen. Needed for showing the tutorial where user can see it. Media query needs to be kept in sync with the <CalculatorScoreboard> */
let scoreboardSeparateGroupLayoutMQ: MediaQueryList | undefined;
let touchOnlyMQ: MediaQueryList | undefined;

function isDone(id: ITutorialStepId) {
	return tutorialState.steps[id] === 1;
}

const repositionEvents: Partial<Record<ITutorialStepDef['type'], ITutorialEvent[]>> = {
	damageSource: ['scoreboardItemExpanded', 'scoreboardItemCollapsed', 'scoreboardItemMoved', 'scoreboardLayoutChanged', 'scoreboardItemRemoved'],
	effectsDialog: ['effectsDialogClosed', 'effectsDialogOpened'],
	resultSection: ['resultsSectionAdjusted', 'resultsSectionAdjusted'],
	resultColumn: ['resultsColumnAdded', 'resultsColumnMoved', 'resultsColumnRemoved'],
};
const applyOnTargetEffectRepositionEvents: ITutorialEvent[] = ['damageSourceChampionLoaded', 'itemShopClosed', 'scoreboardItemsInteracted', 'champSelectClosed', 'dragonsUpdated'];

function onEvent(name: ITutorialEvent, eventSourceIds: ITutorialEventSourceIds, data: any) {
	if ('damageSource' in eventSourceIds) lastInteractedIds.damageSource = eventSourceIds.damageSource;
	if ('resultColumn' in eventSourceIds) lastInteractedIds.resultColumn = eventSourceIds.resultColumn;
	if ('resultSection' in eventSourceIds) lastInteractedIds.resultSection = eventSourceIds.resultSection;
	if ('effectId' in eventSourceIds) lastInteractedIds.effectId = eventSourceIds.effectId;

	const completeStepIds = TUTORIAL_EVENT_TO_STEP_IDS.completeOn[name];
	if (completeStepIds?.length) {
		let stepCompleted = false;
		for (const stepId of completeStepIds) {
			if (!isDone(stepId)) {
				const stepDef = tutorialSteps[stepId];
				if (!Array.isArray(stepDef.completeOn) && !stepDef.completeOn![name]?.(data as never)) continue;
				completeStep(stepId);
				stepCompleted = true;
			}
		}
		stepCompleted && saveTutorialState();
	}

	/* special case here for swap scoreboard group - its type is `global` but needs to reposition when scoreboard layout changes */
	if (
		currentStepId.value &&
		(repositionEvents[tutorialSteps[currentStepId.value].type]?.includes(name) ||
			(name === 'scoreboardLayoutChanged' && currentStepId.value === 'swapScoreboardGroup') ||
			(currentStepId.value === 'applyOnTargetEffect' && applyOnTargetEffectRepositionEvents.includes(name)))
	) {
		repositionCurrentStep(name === 'scoreboardLayoutChanged');
	}

	const showableStepIds = TUTORIAL_EVENT_TO_STEP_IDS.showOn[name]?.filter((stepId) => !isDone(stepId) && (tutorialStepKinds[stepId] || tutorialState.guided));
	if (!showableStepIds?.length) {
		if (pendingGeneralSteps.length || (tutorialState.guided && notDoneGuidedStepIds.size)) scheduleUpdate();
		return;
	}

	for (const stepId of showableStepIds) {
		if (tutorialStepKinds[stepId] || tutorialState.guided) {
			const stepDef = tutorialSteps[stepId];
			const pendingIndex = pendingGeneralSteps.indexOf(stepId);
			const showOn = stepDef.showOn![name];
			const show = typeof showOn === 'function' ? showOn(data as never, calculatorState) : showOn;
			if (show) {
				pendingIndex === -1 && pendingGeneralSteps.push(stepId);
			} else if (~pendingIndex && show === false) {
				pendingGeneralSteps.splice(pendingIndex, 1);
			}
		}
	}
	scheduleUpdate();
}

function completeStep(id: ITutorialStepId, focus = false) {
	notDoneGuidedStepIds.delete(id);
	const pendingStepIndex = pendingGeneralSteps.indexOf(id);
	~pendingStepIndex && pendingGeneralSteps.splice(pendingStepIndex, 1);
	tutorialState.steps[id] = 1;
	currentStepId.value === id && hide();
	scheduleUpdate(focus);
}

function ackCurrentStep(fromOk?: boolean) {
	if (fromOk) {
		scrollToAnchor = true;
	}
	if (currentStepId.value) {
		completeStep(currentStepId.value, true);
		saveTutorialState();
	}
}

function selectTutorialMode(event: MouseEvent, isGuided: boolean, forceShift = false) {
	tutorialState.guided = isGuided;
	if (isGuided) {
		for (const id of TUTORIAL_STEP_IDS) {
			!isDone(id) && !tutorialStepKinds[id] && notDoneGuidedStepIds.add(id);
		}
	} else if (forceShift || event.shiftKey) {
		for (const id of TUTORIAL_STEP_IDS) {
			tutorialState.steps[id as ITutorialStepId] = 1;
		}
		notDoneGuidedStepIds.clear();
		pendingGeneralSteps.length = 0;
	}
	ackCurrentStep();
}

let noPressTimer: ReturnType<typeof setTimeout> | undefined;
let longPressTriggered = false;

function startNoLongPress(event: PointerEvent) {
	if (event.pointerType === 'touch') {
		cancelNoLongPress();
		longPressTriggered = false;
		noPressTimer = setTimeout(() => {
			noPressTimer = undefined;
			longPressTriggered = true;
			selectTutorialMode(event, false, true);
		}, 1500);
	}
}

function cancelNoLongPress() {
	if (noPressTimer !== undefined) {
		clearTimeout(noPressTimer);
		noPressTimer = undefined;
	}
}

function handleNoClick(event: MouseEvent) {
	if (longPressTriggered) {
		longPressTriggered = false;
		event.preventDefault();
		event.stopPropagation();
	} else {
		selectTutorialMode(event, false);
	}
}

onBeforeUnmount(cancelNoLongPress);

function scheduleUpdate(focus = false) {
	focusNext ||= focus;
	raf ||= requestAnimationFrame(() => {
		raf = 0;
		updatePopup(focusNext);
		focusNext = false;
	});
}

interface IPickedStep {
	id: ITutorialStepId;
	anchor?: HTMLElement | null;
	targetParent?: HTMLElement | null;
}

function updatePopup(focus: boolean) {
	const currentPriority = currentStepId.value ? TUTORIAL_STEP_PRIORITIES[currentStepId.value] : Number.POSITIVE_INFINITY;
	const candidateIds = [...notDoneGuidedStepIds.values(), ...pendingGeneralSteps]
		.filter((id) => {
			const stepDef = tutorialSteps[id];
			return !isDone(id) && TUTORIAL_STEP_PRIORITIES[id] < currentPriority && (!stepDef.showableIf || stepDef.showableIf({ touchOnly: touchOnlyMQ?.matches, scoreboardGroupSeparateLayout: scoreboardSeparateGroupLayoutMQ?.matches }));
		})
		.sort((a, b) => TUTORIAL_STEP_PRIORITIES[a] - TUTORIAL_STEP_PRIORITIES[b]);
	if (!candidateIds.length) return;

	const modal = document.querySelector('dialog:modal');
	for (const id of candidateIds) {
		const def = tutorialSteps[id];
		if (modal && (!def.within || def.within !== modal.id)) continue;

		let targetParent: IPickedStep['targetParent'];
		if (def.within) {
			targetParent = document.getElementById(def.within);
			if (!targetParent) {
				console.warn("[TheTutorial resolveStep] failed to find step's wanted parent", id, def);
				continue;
			}
			/* step wants to be opened in a dialog that's currently closed, skip */
			if (!modal && targetParent.closest('dialog')) continue;
		}

		let anchor: IPickedStep['anchor'];
		if (def.anchor) {
			const foundAnchor = findStepAnchor(def);
			if (foundAnchor === false) continue;
			anchor = foundAnchor;
		}
		show({ id, targetParent, anchor }, focus);
		return;
	}
}

let scoreboardEl: HTMLElement | null = null;
let scoreboardSources: HTMLElement | null = null;
let scoreboardTargets: HTMLElement | null = null;
let effectsDialog: HTMLElement | null = null;

/** returned `false` means step wanted an anchor but it wasn't found. Most likely shouldn't be displayed */
function findStepAnchor(stepDef: ITutorialStepDef): IPickedStep['anchor'] | false {
	if (!stepDef.anchor) return;

	let queryTarget: HTMLElement | Document | null | undefined;
	/** only used for damage sources atm. Needed to, after trying the step anchor query in the last interacted with scoreboard item, try the whole scoreboard */
	let fallbackQueryTarget: HTMLElement | null | undefined;
	if (stepDef.type === 'damageSource') {
		if (lastInteractedIds.damageSource) {
			queryTarget = document.getElementById(`si-${lastInteractedIds.damageSource}`);
			fallbackQueryTarget = scoreboardEl;
		} else {
			queryTarget = null;
		}

		if (scoreboardSeparateGroupLayoutMQ?.matches) {
			const visibleGroup = scoreboardIsDisplayingTargets.value ? scoreboardTargets : scoreboardSources;
			if (visibleGroup) {
				if (queryTarget) {
					if (!visibleGroup?.contains(queryTarget)) {
						queryTarget = visibleGroup;
					} else if (!queryTarget) {
						queryTarget = visibleGroup;
					} else {
						fallbackQueryTarget = visibleGroup;
					}
				} else {
					queryTarget = visibleGroup;
				}
			} else {
				console.warn('[TheTutorial findStepAnchor] damage sources group not found', { isDisplayingTargets: scoreboardIsDisplayingTargets, scoreboardSources, scoreboardTargets }, stepDef);
				fallbackQueryTarget = null;
			}
		} else {
			queryTarget ??= scoreboardEl;
		}
	} else if (stepDef.type === 'effectsDialog') {
		if (!lastInteractedIds.effectId) return false;
		queryTarget = effectsDialog?.querySelector(`[data-ability-id="${lastInteractedIds.effectId}"]`)?.parentElement ?? effectsDialog;
	} else if (stepDef.type === 'resultColumn') {
		/*
		 * should be the last interacted column but for now just table is fine - only 1 result columns tooltip and doesn't really matter where it's shown
		 * !IMPORTANT results table is not "cached" in `reset` like other elements. For some reason it seems to be holding invalid element reference when pages are changed if it is
		 */
		queryTarget = document.getElementById('results-table');
	} else if (stepDef.type === 'resultSection') {
		if (lastInteractedIds.resultSection) {
			queryTarget = document.getElementById(`results-header-row-${lastInteractedIds.resultSection}`);
		}
		queryTarget ??= document.getElementById('results-table');
	}

	queryTarget ??= document;
	const rv = findStepAnchorInTarget(stepDef.anchor, queryTarget);
	if (rv === false && fallbackQueryTarget) {
		return findStepAnchorInTarget(stepDef.anchor, fallbackQueryTarget);
	}
	return rv;
}

function findStepAnchorInTarget(anchorQuery: NonNullable<ITutorialStepDef['anchor']>, target: HTMLElement | Document): HTMLElement | false {
	if (typeof anchorQuery === 'string') {
		const targets = target.querySelectorAll<HTMLElement>(anchorQuery);
		for (const target of targets) {
			if (target.checkVisibility()) {
				return target;
			}
		}
	} else {
		const targets = target.querySelectorAll<HTMLElement>(anchorQuery[0]);
		for (const target of targets) {
			const refinedTarget = anchorQuery[1](target);
			if (refinedTarget?.checkVisibility()) {
				return refinedTarget;
			}
		}
	}
	return false;
}

function show(pick: IPickedStep, focus: boolean) {
	hide();
	currentStepId.value = pick.id;
	if (!el.value) return;

	const parent = pick.targetParent ?? originalParent;
	if (parent && el.value.parentNode !== parent) parent.appendChild(el.value);

	el.value.toggleAttribute('data-anchored', !!pick.anchor);
	if (pick.anchor) {
		highlightedEl = pick.anchor;
		highlightedEl.classList.add(GLOW_CLASS);
		/* if is guided */
		if (scrollToAnchor && !tutorialStepKinds[currentStepId.value]) {
			pick.anchor.scrollIntoView({ behavior: 'smooth', block: 'center' });
		}
	} else {
		el.value.classList.add(GLOW_CLASS);
	}
	scrollToAnchor = false;
	el.value.showPopover((pick.anchor ? { source: pick.anchor } : pick.targetParent ? { source: pick.targetParent } : undefined) as ShowPopoverOptions | undefined);
	currentAnchor = pick.anchor;

	if (focus || pick.id === 'greeting' || pick.id === 'beforeYouStart') {
		el.value.querySelector<HTMLElement>(FOCUSABLE)?.focus({ preventScroll: true });
	}
}

function hide() {
	el.value?.classList.remove(GLOW_CLASS);
	if (el.value?.matches(':popover-open')) el.value.hidePopover();
	if (el.value && el.value?.parentNode !== originalParent) originalParent?.prepend(el.value);
	highlightedEl?.classList.remove(GLOW_CLASS);
	highlightedEl = undefined;
	currentStepId.value = undefined;
}

function repositionCurrentStep(force?: boolean) {
	if (!currentStepId.value) return;

	const stepDef = tutorialSteps[currentStepId.value];
	if (stepDef.showableIf && !stepDef.showableIf({ touchOnly: touchOnlyMQ?.matches, scoreboardGroupSeparateLayout: scoreboardSeparateGroupLayoutMQ?.matches })) {
		hide();
		return;
	}

	if (!force && currentAnchor?.checkVisibility()) return;

	const viableAnchor = findStepAnchor(stepDef);
	if (viableAnchor === false) {
		hide();
		return;
	}

	/* preferrably would be done using position-anchor manipulation on current/viable anchors but I couldn't get it to work. Will have to be revisited, especially if it causes keyboard nav/screen reader issues */
	if (viableAnchor && viableAnchor !== currentAnchor) {
		currentAnchor = viableAnchor;
		el.value?.hidePopover();
		el.value?.showPopover({ source: viableAnchor });
		if (highlightedEl && highlightedEl !== viableAnchor) {
			highlightedEl.classList.remove(GLOW_CLASS);
			highlightedEl = viableAnchor;
			highlightedEl.classList.add(GLOW_CLASS);
		}
	}
}

function reset() {
	originalParent = document.getElementById('index');
	scoreboardEl = document.getElementById('scoreboard');
	scoreboardSources = document.getElementById('scoreboard-sources');
	scoreboardTargets = document.getElementById('scoreboard-targets');
	effectsDialog = document.getElementById('dialog-effects');

	hide();
	notDoneGuidedStepIds.clear();
	pendingGeneralSteps.length = 0;
	for (const id of TUTORIAL_STEP_IDS) {
		if (isDone(id)) continue;

		if (tutorialStepKinds[id]) {
			tutorialSteps[id].pendingIf?.(calculatorState) && pendingGeneralSteps.push(id);
		} else if (tutorialState.guided) {
			notDoneGuidedStepIds.add(id);
		}
	}

	scheduleUpdate();
}

/** calls `scheduleUpdate` without caring about args */
function reevaluateTooltip() {
	repositionCurrentStep();
	updatePopup(false);
}

let detach: (() => void) | undefined;

onMounted(() => {
	/* theoretically scoreboardSeparateGroupLayoutMQ should also have a change event listener that updates the tooltip but it's handled in the scoreboard. It sends `scoreboardLayoutChanged` event */
	scoreboardSeparateGroupLayoutMQ = window.matchMedia('(width < 1079px)');
	touchOnlyMQ = window.matchMedia('not ((hover: hover) and (pointer: fine))');
	touchOnlyMQ?.addEventListener('change', reevaluateTooltip);
	reset();
	detach = attachTutorialSink({ onEvent, reload: reset });
});

onBeforeUnmount(() => {
	touchOnlyMQ?.removeEventListener('change', reevaluateTooltip);
	detach?.();
	cancelAnimationFrame(raf);
	hide();
	if (el.value && originalParent && el.value.parentNode !== originalParent) originalParent.appendChild(el.value);
});
</script>

<template>
	<article id="tutorial-popover" ref="el" popover="manual" class="hover-tooltip custom" :class="{ 'rotating-glow': isGreeting }" :data-current-step="currentStepId">
		<h1>{{ step?.title }}</h1>
		<template v-if="isGreeting">
			<p><strong>lolcalc</strong> can be daunting at first. want an interactive tutorial?</p>
			<div>
				<button class="pretend-ui-btn" @click="selectTutorialMode($event, true)">yes <i>(recommended)</i></button>
				<button class="pretend-ui-btn remove" @click="handleNoClick" @pointerdown="startNoLongPress" @pointerup="cancelNoLongPress" @pointerleave="cancelNoLongPress" @pointercancel="cancelNoLongPress" @contextmenu.prevent>no</button>
			</div>
			<footer>If you feel lost or something's unclear, visit the <NuxtLink to="/guide">guide page</NuxtLink></footer>
		</template>
		<template v-else>
			<div v-html="step?.text" class="game-description" />
			<button id="tutorial-ok" class="pretend-ui-btn" @click="ackCurrentStep(true)">ok</button>
		</template>
	</article>
</template>

<style>
@layer components {
	#tutorial-popover {
		--at-apply: 'auto-rows-min z-99 shadow-lg';
		--tooltip-max-w: calc(124 * var(--spacing));
		--glow-duration: 3s;

		&:popover-open {
			--at-apply: 'grid';
		}

		> h1 {
			--at-apply: 'text-white font-600';
		}

		&[data-current-step='greeting'] {
			> h1 {
				--at-apply: 'mbe-1 text-xl text-center';
			}

			> div {
				--at-apply: 'flex justify-center gap-x-3';

				> .pretend-ui-btn {
					--at-apply: 'min-inline-12 inline-fit px-3 text-center text-lg block-8';

					&:first-of-type {
						--at-apply: 'hoverable:bg-green-500';
					}
				}
			}

			> footer {
				--at-apply: 'mbs-3 b-0 pbs-0 text-center';
			}
		}

		&:not([data-current-step='greeting']) {
			--at-apply: 'grid-cols-[minmax(0,1fr)_max-content] gap-x-6';

			> h1 {
				--at-apply: 'text-lg leading-none self-center text-start';
			}
		}

		> p {
			--at-apply: 'mbe-3 text-neutral-200 text-center text-lg';
		}

		> .game-description {
			--at-apply: 'col-span-full b-0 pbs-1 text-neutral-200';

			> li {
				--at-apply: 'mbs-0';
			}

			> b {
				--at-apply: 'font-500 text-white';
			}

			> .alert {
				--at-apply: 'my-3';
			}
		}

		#tutorial-ok {
			--at-apply: 'inline-max block-[--manipulate-btn-size] px-2.5 text-base row-start-1 col-start-2';
		}
	}
}

@layer overrides {
	#tutorial-popover {
		--at-apply: 'pointer-events-auto of-visible';
		position-anchor: auto;
		inset-block-start: auto;
		inset-block-end: calc(anchor(start) + var(--spacing));
		position-try-fallbacks: flip-block;

		&[data-current-step='greeting'],
		&[data-current-step='beforeYouStart'] {
			--at-apply: 'inset-be-auto inset-bs-18 inset-x-0 fixed m-auto pbs-3 pbe-4 px-4 shadow-black';
			--tooltip-max-w: calc(128 * var(--spacing));
		}

		&[data-current-step='itemShopFunctionality'] {
			--at-apply: 'inset-0 fixed m-auto shadow-black';
		}
	}
}
</style>
