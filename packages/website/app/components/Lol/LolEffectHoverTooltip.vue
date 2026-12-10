<script setup vapor lang="ts">
import type { IComputedAbilityDescription, IComputedDragonAbilityDescription, IComputedEffectDescription, IComputedItemDescription } from '@lolcalc/core/DamageSource';
import { computeAbilityDescription, computeDragonAbilityDescription, computeEffectDescription, computeItemDescription } from '@lolcalc/core/DamageSource';
import type { IGameImageData } from '@lolcalc/core/misc';
import { gameAbilityImage } from '@lolcalc/core/misc';
import { specificKnownVariables } from '@lolcalc/core/specifics';
import type { IChampionSpecific } from '@lolcalc/core/specifics/champion';
import { useChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import type { IHypotheticalDragonSpecifics } from '@lolcalc/core/specifics/dragon';
import { DRAGON_SPECIFICS } from '@lolcalc/core/specifics/dragon';
import type { IEffectSpecific } from '@lolcalc/core/specifics/effect';
import { EFFECT_SPECIFICS } from '@lolcalc/core/specifics/effect';
import type { IHypotheticalItemSpecifics } from '@lolcalc/core/specifics/item';
import { ITEM_SPECIFICS } from '@lolcalc/core/specifics/item';
import { ITEMS, useChampion } from '@lolcalc/data';
import type { IChampion } from '@lolcalc/data/types';
import { AbilityType } from '@lolcalc/shared';
import { LolChampionAbilityHoverTooltip, LolItemDescription } from '#components';
import { gameImageAttrs } from '~/utils/image';
import type { IEffectHoverTooltipProps } from '~/utils/types';

const props = defineProps<IEffectHoverTooltipProps>();

const { isTooltipPinned, isTooltipExpanded, isTooltipAugmented } = useTooltipState();

const abilityImage = shallowRef<IGameImageData>(['', 0]);
const champion = shallowRef<IChampion>();
const championSpecific = shallowRef<IChampionSpecific<any>>();
const isLoading = ref(false);

const effectSpecific = computed<IEffectSpecific | undefined>(() => props.abilityId && (EFFECT_SPECIFICS[props.abilityId.id] as IEffectSpecific));

const sourceAbilityId = computed(() => effectSpecific.value?.sourceAbility);

watch(
	sourceAbilityId,
	async (abilityId) => {
		if (abilityId?.type === AbilityType.champion) {
			isLoading.value = true;
			Promise.all([useChampion(abilityId.id), useChampionSpecific(abilityId.id)]).then(([usedChampion, usedChampionSpecific]) => {
				if (sourceAbilityId.value?.id === usedChampion.id) {
					champion.value = usedChampion;
					championSpecific.value = usedChampionSpecific;
				}
				isLoading.value = false;
			});
		} else {
			champion.value = undefined;
			championSpecific.value = undefined;
		}
		if (abilityId) {
			gameAbilityImage(abilityId).then((data) => {
				if (sourceAbilityId.value?.id === abilityId.id) {
					abilityImage.value = data;
				}
			});
		}
	},
	{ immediate: true },
);

const computedDescription = computed<IComputedEffectDescription | undefined>(() => props.abilityId && computeEffectDescription(props.abilityId.id, props.damageSource));

const sourceAbilityDescription = computed<IComputedAbilityDescription | IComputedItemDescription | IComputedDragonAbilityDescription | undefined>(() => {
	if (computedDescription.value?.championAbilityLikePrecomputedDescription) {
		return computedDescription.value.championAbilityLikePrecomputedDescription;
	}

	if (!sourceAbilityId.value || sourceAbilityId.value.type === AbilityType.effect) {
		return undefined;
	}

	const { type, id } = sourceAbilityId.value;

	if (type === AbilityType.champion && champion.value && champion.value.id === id) {
		/* might have to resolve champion & ability variant variables too, the same way DamageSource does in computed variables. For now this is enough */
		return computeAbilityDescription(champion.value, sourceAbilityId.value, props.damageSource, {
			overrideVariables: specificKnownVariables(championSpecific.value?.[sourceAbilityId.value.abilityKey]?.variables),
		});
	}

	if (type === AbilityType.dragon) {
		return computeDragonAbilityDescription(id, sourceAbilityId.value.subtype, props.damageSource, false, {
			overrideVariables: specificKnownVariables((DRAGON_SPECIFICS as IHypotheticalDragonSpecifics)[id]?.[sourceAbilityId.value.subtype]?.variables),
		});
	}

	const item = ITEMS[id]!;
	return computeItemDescription(item, props.damageSource, {
		overrideVariables: specificKnownVariables((ITEM_SPECIFICS as IHypotheticalItemSpecifics)[id as keyof IHypotheticalItemSpecifics]?.variables),
	});
});

function toggleAugmentedView() {
	isTooltipAugmented.value = !isTooltipAugmented.value;
}

const el = useTemplateRef('el');

defineExpose({ el });
</script>

<template>
	<div ref="el" popover="hint" class="effect-hover-tooltip-container" :data-expanded="isTooltipAugmented || isTooltipExpanded || undefined">
		<article class="hover-tooltip effect">
			<img v-show="!isLoading" v-bind="gameImageAttrs(abilityImage, 56)" aria-hidden="true" />
			<h5 class="game-description" v-html="effectSpecific?.label ?? '<unknown>UNKNOWN</unknown>'" />
			<div class="game-description" v-html="computedDescription?.description" />
			<footer v-if="sourceAbilityDescription" v-show="!(isTooltipAugmented || isTooltipExpanded) || isTooltipPinned">
				<CalculatorShiftCtlInfo :is-tooltip-expanded="isTooltipAugmented || isTooltipExpanded" :is-tooltip-pinned kbd="Shift,Ctrl" to-show="source ability" :tap-cb="toggleAugmentedView" />
			</footer>
		</article>
		<LolChampionAbilityHoverTooltip
			v-if="sourceAbilityId?.type === AbilityType.champion || computedDescription?.championAbilityLikePrecomputedDescription"
			v-show="isTooltipAugmented || isTooltipExpanded"
			:precomputed-description="sourceAbilityDescription as IComputedAbilityDescription"
		/>
		<LolDragonHoverTooltip v-else-if="sourceAbilityId?.type === AbilityType.dragon" v-show="isTooltipAugmented || isTooltipExpanded" :precomputed-description="sourceAbilityDescription as IComputedDragonAbilityDescription" />
		<article v-else-if="sourceAbilityId?.type === AbilityType.item" v-show="isTooltipAugmented || isTooltipExpanded" class="hover-tooltip champion-item">
			<LolItemDescription :precomputed-description="sourceAbilityDescription as IComputedItemDescription" source="Inventory" hover-tooltip />
		</article>
	</div>
</template>

<style>
@layer components {
	.effect-hover-tooltip-container {
		--at-apply: 'flex-col gap-3 pointer-events-none bg-transparent';

		&:popover-open {
			--at-apply: 'flex';
		}

		&[data-pinned]::backdrop {
			--at-apply: 'bg-black/20';
		}

		> .hover-tooltip {
			margin-inline: 0px;
		}
	}

	.hover-tooltip.effect {
		--at-apply: 'grid grid-cols-[auto_1fr] inline-[min(90vw,30rem)] gap-x-[--gap-x]';

		> img {
			--at-apply: 'size-[--item-img-size]';
		}

		> div {
			--at-apply: 'col-span-full b-b-0 pb-0 mb-0 mt-[--description-mt]';
		}
	}
}

@layer overrides {
	.effect-hover-tooltip-container {
		> .champion-ability,
		> .dragon {
			--at-apply: 'grid relative';
		}

		> .hover-tooltip {
			position-try-fallbacks: unset;
		}

		&[data-pinned] > .hover-tooltip.effect .expanded-ctl {
			--at-apply: 'block';
		}
	}
}
</style>
