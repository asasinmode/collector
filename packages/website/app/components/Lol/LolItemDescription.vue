<script setup vapor lang="ts">
import type { IComputedItemDescription } from '@lolcalc/core/DamageSource';
import { computeItemDescription } from '@lolcalc/core/DamageSource';
import { calculateDynamicVariables, specificKnownVariables } from '@lolcalc/core/specifics';
import type { IHypotheticalItemSpecifics } from '@lolcalc/core/specifics/item';
import { ITEM_SPECIFICS } from '@lolcalc/core/specifics/item';
import { ICON_GOLD, PATCH_VERSION } from '@lolcalc/data';
import { ITEM_STAT_META } from '@lolcalc/data/meta';
import { UPGRADED_SUPPORT_ITEMS } from '@lolcalc/shared/index';
import type { IItemDescriptionProps } from '~/utils/types';

const props = defineProps<IItemDescriptionProps>();

defineEmits<{
	headerClick: [event: MouseEvent];
	headerRClick: [event: MouseEvent];
	headerDblClick: [event: MouseEvent];
}>();

const { vSemver, vMinor } = PATCH_VERSION;
const { isTooltipPinned, isTooltipExpanded } = useTooltipState();

const computedDescription = computed<IComputedItemDescription | undefined>(
	() =>
		props.precomputedDescription ||
		(props.item && props.damageSource?.computed.items.value.find((item) => props.item!.id === item?.item.id)) ||
		computeItemDescription(props.item, props.damageSource, {
			replaceWithName: props.replaceVariablesWithNames,
			overrideVariables:
				props.item &&
				(props.damageSource
					? calculateDynamicVariables(props.damageSource, undefined, (ITEM_SPECIFICS as IHypotheticalItemSpecifics)[props.item.id as keyof IHypotheticalItemSpecifics]?.variables)
					: specificKnownVariables((ITEM_SPECIFICS as IHypotheticalItemSpecifics)[props.item.id as keyof IHypotheticalItemSpecifics]?.variables)),
		}),
);

const isMidQuestBoots = computed(() => {
	if (computedDescription.value) {
		const { item } = computedDescription.value;
		return item.isBoots && item.epicness === 7;
	}
	return false;
});

const isSupportItem = computed(() => computedDescription.value?.item && UPGRADED_SUPPORT_ITEMS.includes(computedDescription.value.item.id));

const view = useState<IItemHoverTooltipView>(`itemHoverTooltipView${props.source}`, props.source === 'Shop' ? () => 'Shop' : () => 'Inventory');
const otherView = computed(() => (view.value === 'Shop' ? 'Inventory' : 'Shop'));

const isInventoryView = computed(() => props.hoverTooltip && view.value === 'Inventory');

const hasMoreInfo = computed(
	() =>
		computedDescription.value?.extended ||
		computedDescription.value?.keywordDefinitions ||
		computedDescription.value?.[`tooltip${view.value}AnyExtendedVInfo`] ||
		(isInventoryView.value && computedDescription.value?.footerLeftAnyExtendedVInfo),
);
const hasOtherView = computed(() => props.hoverTooltip && (computedDescription.value?.tooltipInventory || computedDescription.value?.stats.some((stat) => stat.increasedBy)));
const showHeaderSubtitles = computed(() => props.headerSubtitles || isInventoryView.value);
const showDynamicValueFooter = computed(() => isInventoryView.value && computedDescription.value?.footerLeft);

const descriptionText = computed(() => {
	const suffix = props.hoverTooltip && isTooltipExpanded.value ? 'Extended' : '';
	return (hasOtherView.value && props.hoverTooltip ? computedDescription.value?.[`tooltip${view.value}${suffix}`] : computedDescription.value?.[`tooltipShop${suffix}`]) ?? computedDescription.value?.[`tooltipShop${suffix}`];
});

const isMasterwork = computed(() => props.showMasterwork && isInventoryView.value && computedDescription.value?.isMasterwork);

const header = useTemplateRef<HTMLButtonElement>('header');

function toggleView() {
	view.value = view.value === 'Shop' ? 'Inventory' : 'Shop';
}

defineExpose({ header });
</script>

<template>
	<component
		:is="headerTag || 'div'"
		ref="header"
		class="item-description-header"
		:class="{
			masterwork: isMasterwork,
		}"
		:data-show-subtitles="showHeaderSubtitles || undefined"
		:data-inventory-view="isInventoryView || undefined"
		@click="$emit('headerClick', $event)"
		@click.right="$emit('headerRClick', $event)"
		@dblclick="$emit('headerDblClick', $event)"
	>
		<img
			v-show="computedDescription?.item"
			:src="computedDescription?.item.image ? `https://ddragon.leagueoflegends.com/cdn/${vSemver}/img/item/${computedDescription.item.image}` : ''"
			width="64"
			height="64"
			aria-hidden="true"
			loading="lazy"
		/>
		<span>{{ computedDescription?.item.name }}{{ isMasterwork ? ` (Masterwork)` : '' }}</span>
		<span>
			<span>Sells for:</span>
			<img v-show="computedDescription?.item" v-bind="ICON_GOLD" alt="gold coins" loading="lazy" />
			{{ isInventoryView ? computedDescription?.item.gold.sell : (gold ?? computedDescription?.item.gold.total) }}
			<span>({{ Math.round((computedDescription?.item.gold.sellBackModifier ?? 0.7) * 100) }}%)</span>
		</span>
		<span>{{ computedDescription?.subtitleLeft }}</span>
		<span>{{ computedDescription?.subtitleRight }}</span>
		<NuxtLink v-if="!hoverTooltip" v-show="computedDescription?.item" class="wiki-link" :to="`https://wiki.leagueoflegends.com/en-us/${computedDescription?.item.name.replaceAll(' ', '_')}`" target="_blank" @click.stop="">wiki</NuxtLink>
	</component>
	<div class="item-description">
		<p v-if="damageSource && (isMidQuestBoots ? damageSource.roleQuest.value !== 'mid' : isSupportItem ? damageSource.roleQuest.value !== 'support' : false)">
			{{ isMidQuestBoots ? '(Only Mid Lane)' : '(Only Support Role)' }} Locked until Quest is Completed
		</p>
		<ul>
			<li v-for="{ icon, statName, baseValue, totalValue, increasedBy } in computedDescription?.stats" :key="statName">
				<img
					:src="typeof icon === 'string' ? `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${icon}.png` : icon[0]"
					:width="typeof icon === 'string' ? 20 : icon[1]"
					:height="typeof icon === 'string' ? 20 : (icon[2] ?? icon[1])"
					aria-hidden="true"
					loading="lazy"
				/>
				<span :data-increased="hoverTooltip && isInventoryView && increasedBy ? '' : undefined"> {{ hoverTooltip && isInventoryView ? totalValue : baseValue }} </span>{{ ITEM_STAT_META[statName].isPercentage ? '%' : '' }}
				<span>{{ ITEM_STAT_META[statName].name }}</span>
			</li>
		</ul>
		<template v-for="([heading, ...paragraphs], i) in descriptionText" :key="i">
			<h4 v-html="heading" />
			<div v-for="(paragraph, paragraphIndex) in paragraphs" :key="`${i}-${paragraphIndex}`" v-html="paragraph" />
		</template>
		<p v-if="computedDescription?.extended" v-show="!hoverTooltip || isTooltipExpanded" v-html="computedDescription.extended" />
		<UnresolvedVariablesAlert v-if="computedDescription?.unknownVariables.length" />
		<footer v-show="hoverTooltip" :data-show="computedDescription?.footerLeft || computedDescription?.keywordDefinitions || hasOtherView || (hasMoreInfo && (!isTooltipExpanded || isTooltipPinned))">
			<p v-if="showDynamicValueFooter" class="dynamic-value" v-html="isInventoryView && isTooltipExpanded ? computedDescription!.footerLeftExtended : computedDescription!.footerLeft" />
			<p v-if="computedDescription?.keywordDefinitions" v-show="isTooltipExpanded" class="keyword-definitions" v-html="computedDescription.keywordDefinitions" />
			<div>
				<CalculatorShiftCtlInfo v-if="hasMoreInfo" :is-tooltip-expanded :is-tooltip-pinned />
				<p class="view-ctl" :data-show="hasOtherView || computedDescription?.footerLeft" @touchstart.stop.prevent="toggleView">
					<span class="mouse-only">Press [<kbd>Ctrl</kbd>]</span>
					<span class="touch-only">Tap here</span>
					to switch to <b>{{ otherView }}</b> view
				</p>
			</div>
		</footer>
	</div>
</template>

<style>
@layer components {
	.item-description-header {
		--at-apply: 'grid text-start gap-x-2 text-xl grid-rows-[auto_min-content] items-center font-500 grid-cols-[max-content_1fr] w-full mb-2 pbs-(--pbs,0rem)';

		> img {
			--at-apply: 'row-span-full size-(--item-img-size) self-start';
		}

		> span:first-of-type {
			--at-apply: 'text-[length:--fluid-18-20-t420] leading-none self-start text-white min-block-[--text-xl-lineHeight] flex items-center';
		}

		> span:nth-of-type(2) {
			--at-apply: 'text-amber-200 text-start flex items-center justify-start self-start text-lg gap-[0.5ch]';

			img {
				--at-apply: 'block-[--fluid-14-16-t420] w-auto';
			}

			> span:first-child {
				--at-apply: 'hidden text-yellow-100';
			}

			> span:last-child {
				--at-apply: 'hidden italic text-neutral-400';
			}
		}

		&[data-inventory-view] {
			> span:nth-of-type(2) {
				> span:first-child,
				> span:last-child {
					--at-apply: 'inline';
				}
			}
		}

		> span:nth-of-type(3),
		> span:nth-of-type(4) {
			--at-apply: 'hidden text-[length:--fluid-14-18-t420] leading-[--fluid-16-28-t420]';
		}

		> span:nth-of-type(4) {
			--at-apply: 'text-end text-neutral-[--hover-tooltip-text-clr]';
		}

		&[data-show-subtitles] > span:nth-of-type(2) {
			--at-apply: 'text-[length:--fluid-16-20-t420] leading-[--fluid-24-28-t420] text-end justify-end';
		}

		&[data-show-subtitles],
		&:has(> a) {
			--at-apply: 'grid-cols-[max-content_1fr_auto]';

			@media (width <= 460px) {
				& {
					--at-apply: 'grid-rows-[auto_min-content_min-content]';
				}

				> span:first-of-type {
					--at-apply: 'col-span-2';
				}

				> span:nth-of-type(2) {
					--at-apply: 'col-span-2 justify-start';
				}
			}
		}

		&[data-show-subtitles] > span:nth-of-type(3),
		&[data-show-subtitles] > span:nth-of-type(4) {
			--at-apply: 'inline';
		}

		> a {
			--at-apply: 'row-start-1 col-start-3';
		}

		&.masterwork {
			> span:nth-of-type(1) {
				--at-apply: 'text-orange-500';
			}

			&::after {
				--at-apply: 'inset-e-0 inset-be-0 inset-bs-(--pbs,0rem) size-(--item-img-size)';
			}
		}
	}

	.item-description {
		> ul {
			> li {
				--at-apply: 'flex items-center text-neutral-50';

				> img {
					--at-apply: 'size-4.5 me-[0.5ch]';
				}

				> span:last-of-type {
					--at-apply: 'text-[--hover-tooltip-text-clr]';
				}

				> span[data-increased] {
					--at-apply: 'text-orange-400';
				}

				> span:last-child {
					--at-apply: 'capitalize ms-[0.5ch]';
				}
			}
		}

		> :first-child:not(:empty) {
			--at-apply: 'b-t b-[--ui-btn-border-clr] pt-2';
		}

		> p:first-child {
			--at-apply: 'text-red-600 mb-3 italic';
		}

		> * + h4 {
			--at-apply: 'mt-4';
		}

		> ul + h4 {
			--at-apply: 'mt-4';
		}

		> h4 {
			&:has(img) {
				--at-apply: 'flex items-center gap-[0.5ch]';
			}

			> img {
				--at-apply: 'size-4';
			}

			> span {
				> span {
					--at-apply: 'sr-only';
				}
			}
		}

		> div {
			> img {
				--at-apply: 'inline-block size-4 align-middle';
			}
		}

		> div,
		> p {
			> li {
				--at-apply: 'ms-5 list-item list-disc';
			}
		}

		> p.alert {
			--at-apply: 'mt-[--unknown-alert-mt]';
		}

		> p:not(.alert):not(:first-child) {
			--at-apply: 'mt-3.25';
		}

		> footer {
			--at-apply: 'b-t b-[--ui-btn-border-clr] pt-[--footer-pt] mt-[--footer-mt] grid grid-cols-[1fr_min-content] grid-rows-[min-content_min-content] grid-flow-col gap-x-1';

			> div {
				--at-apply: 'row-span-2 col-start-2';

				> p {
					--at-apply: 'whitespace-nowrap';
				}
			}

			p {
				--at-apply: 'text-end';

				&.dynamic-value,
				&.keyword-definitions {
					--at-apply: 'text-start';

					@media (width <= 420px) {
						& {
							--at-apply: 'col-span-full';
						}
					}
				}
			}
		}

		@media (hover: hover) and (pointer: fine) {
			> footer,
			> footer .view-ctl {
				&:not([data-show]),
				&[data-show='false'] {
					--at-apply: 'hidden';
				}
			}
		}
	}

	.item-description,
	.game-description {
		--at-apply: 'text-[--hover-tooltip-text-clr]';

		img {
			--at-apply: 'inline-block align-middle size-4 z-1 relative';
		}

		li {
			--at-apply: 'list-item list-disc';
		}

		> li:first-of-type {
			--at-apply: 'mbs-3';
		}

		/* trouble makers to check when changing this and other br rules: kayle/kassadin/jhin/nidalee/irelia/viktor passive. Also per champion ability overrides are possible and added at the end of `LolcalcChampionAbilityHoverTooltip` in `@layer overrides` */
		> li + br {
			--at-apply: 'hidden';
		}

		/* add spacing after last <li> if there's a single <br> additional content afterwards. Check nami W (should have space), aphelios passive (should not have space) */
		> li:not(:has(+ br + br)):has(+ br:not(:last-child)) {
			--at-apply: 'mbe-2';
		}

		> br:nth-last-child(2):not(br + br) {
			&:has(+ rules) {
				--at-apply: 'hidden';
			}

			& + rules {
				--at-apply: 'mbs-[1em] block';
			}
		}

		/* Jhin's passive has a dedicated override for this at the end of `./LolChampionAbilityHoverTooltip.vue`'s style block */
		> rules > br + br {
			--at-apply: 'hidden';
		}

		font[size] {
			--at-apply: 'text-[length:inherit]';
		}

		var {
			--at-apply: 'font-500 rounded bg-neutral-800 px-0.75 py-0.25 -mx-0.75 -my-0.25';
			font-style: normal;
		}

		unknown {
			color: var(--unknown-clr);
			font-weight: 700;
		}

		passive {
			--at-apply: 'font-700 text-white';
		}

		scalelevel {
			--at-apply: 'text-white';
		}

		scaleap {
			--at-apply: 'text-indigo-400';
		}

		scalead {
			--at-apply: 'text-orange';
		}

		scalehealth {
			--at-apply: 'text-emerald-600';
		}

		scalemana {
			--at-apply: 'text-blue';
		}

		scaleenergy {
			--at-apply: 'text-yellow-200';
		}

		scalearmor {
			--at-apply: 'text-orange-300';
		}

		scalemr {
			--at-apply: 'text-cyan-300';
		}

		scalelethality,
		armorpen {
			/* maybe should be a custom one that's slightly more saturated but still pinkish, not fully text-red-500 */
			--at-apply: 'text-red';
		}

		/* not actually in game data but jhin's and ashe's passive seem to have it white */
		scalecrit {
			--at-apply: 'text-white';
		}

		attackspeed {
			--at-apply: 'text-yellow-200';
		}

		onhit {
			--at-apply: 'text-white';
		}

		/* color duplicated in #results-body-a-cV, both should be updated if changes */
		physicaldamage {
			--at-apply: 'text-orange-600';
		}

		/* color duplicated in #results-body-a-cV, both should be updated if changes */
		magicdamage {
			--at-apply: 'text-cyan';
		}

		/* color duplicated in #results-body-a-cV, both should be updated if changes */
		truedamage {
			--at-apply: 'text-cyan-50';
		}

		/* color duplicated in #results-body-a-cV, both should be updated if changes */
		healing {
			--at-apply: 'text-green-300';
		}

		/* color duplicated in #results-body-a-cV, both should be updated if changes */
		shield {
			--at-apply: 'text-sky-400';
		}

		lifesteal,
		omnivamp {
			--at-apply: 'text-red-600';
		}

		speed {
			--at-apply: 'text-yellow-50';
		}

		gold {
			--at-apply: 'text-amber';
		}

		status {
			--at-apply: 'text-purple';
		}

		attention {
			--at-apply: 'text-neutral-50';
		}

		raritygeneric {
			--at-apply: 'text-neutral-100';
		}

		raritylegendary {
			--at-apply: 'text-white';
		}

		rules {
			--at-apply: 'text-neutral-400';
		}

		const {
			--at-apply: 'text-white';
		}

		keyword {
			--at-apply: 'text-pink-300';
		}

		keywordmajor {
			--at-apply: 'text-yellow-100';
		}

		keywordstealth {
			--at-apply: 'text-pink-300';
		}

		active {
			--at-apply: 'font-500 text-orange-200';
		}

		stattracking {
			--at-apply: 'text-orange-400';
		}

		magicpen {
			--at-apply: 'text-fuchsia-400';
		}

		tap,
		hold,
		spellname,
		spellpassive,
		spellactive,
		unique,
		specialrules {
			--at-apply: 'text-white';
		}

		danger {
			--at-apply: 'text-[#f00]';
		}

		recast {
			/* kind of like a dirty salmon? Based on from Rammus W */
			--at-apply: 'text-[oklch(0.6814_0.1413_36.07)]';
		}

		evolve {
			/* taken from wiki */
			--at-apply: 'text-[#d929d9]';
		}

		activerank {
			--at-apply: 'text-white';
		}

		onlyshowingame {
			--at-apply: 'block';
		}
	}

	.game-description {
		li {
			--at-apply: 'ms-5';
		}

		> ul {
			--at-apply: 'list-disc';

			> li {
				--at-apply: 'list-item ms-5 text-base';

				&:not(:last-child) {
					--at-apply: 'mbe-[1em]';
				}
			}
		}
	}

	.hover-tooltip.champion-ability {
		> footer {
			.game-description {
				> rules {
					--at-apply: 'mbs-0';
				}
			}
		}
	}

	.hover-tooltip.champion-item {
		--at-apply: 'inline-160';
	}

	.hover-tooltip.role-quest {
		--at-apply: 'inline-fit';
		--tooltip-max-w: calc(158 * var(--spacing));

		> .game-description {
			--at-apply: 'leading-normal';

			br {
				--at-apply: 'block my-0.5';
			}
		}
	}

	.hover-tooltip.dragon,
	.hover-tooltip.effect {
		> footer {
			--at-apply: 'col-span-full text-end leading-5';
		}
	}

	*[data-type='physical'] {
		--type-clr: theme('colors.orange.600');
	}

	*[data-type='magic'] {
		--type-clr: theme('colors.cyan.400');
	}

	*[data-type='adaptive'] {
		/* 26.21 taken from infernal soul tooltip, it has <font color="..."> */
		--type-clr: #48c4b7;
	}

	*[data-type='true'] {
		--type-clr: theme('colors.cyan.50');
	}

	*[data-type='shield'] {
		--type-clr: theme('colors.sky.400');
	}

	*[data-type='heal'] {
		--type-clr: theme('colors.green.300');
	}
}
</style>
