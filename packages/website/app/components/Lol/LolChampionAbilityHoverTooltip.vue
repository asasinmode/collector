<script setup vapor lang="ts">
import type { IComputedAbilityDescription } from '@lolcalc/core/DamageSource';
import { computeAbilityDescription } from '@lolcalc/core/DamageSource';
import { CHAMPION_IMAGES, imgUrl, PATCH_VERSION, useChampion } from '@lolcalc/data';
import type { IChampion } from '@lolcalc/data/types';
import type { IChampionAbilityHoverTooltipProps } from '~/utils/types';

const props = withDefaults(defineProps<IChampionAbilityHoverTooltipProps>(), { group: 'sources' });

const { vMinor } = PATCH_VERSION;
const { abilityImage, abilityImageSize } = CHAMPION_IMAGES;
const { isTooltipPinned, isTooltipExpanded } = useTooltipState();

const champion = shallowRef<IChampion>();
const isLoading = ref(false);

watch(
	() => props.gameAbilityId,
	async (abilityId) => {
		if (abilityId) {
			isLoading.value = true;
			useChampion(abilityId.id).then((usedChampion) => {
				if (props.gameAbilityId?.id === usedChampion.id) {
					champion.value = usedChampion;
				}
				isLoading.value = false;
			});
		} else {
			champion.value = undefined;
		}
	},
	{ immediate: true },
);

const computedDescription = computed<IComputedAbilityDescription | undefined>(
	() =>
		props.precomputedDescription ?? (champion.value && props.gameAbilityId ? computeAbilityDescription(champion.value!, props.gameAbilityId, undefined, { replaceWithName: props.replaceVariablesWithNames }, props.abilityLevel) : undefined),
);

const abilityKey = computed(() => computedDescription.value?.gameAbilityId.abilityKey);
const abilitySize = computed(() => (props.gameAbilityId ? abilityImageSize(props.gameAbilityId.id) : 64));

const el = useTemplateRef('el');

const anyExtendedInfo = computed(
	() => computedDescription.value?.tooltipExtended || computedDescription.value?.tooltipExtendedBelowLine || computedDescription.value?.abilityLevelVars?.length || computedDescription.value?.anyExtendedVariableInfo,
);

const computedIsLoading = computed(() => isLoading.value || !computedDescription.value);

const isPassiveNonPassiveAbility = computed(() => !computedDescription.value?.cooldown && computedDescription.value?.variant.isPassive);

const hasCD = computed(() => !isPassiveNonPassiveAbility.value && computedDescription.value?.cooldown !== null);

const hasCost = computed(() => computedDescription.value?.cost !== null);
const costText = computed((): string | undefined => {
	if (abilityKey.value === 'passive') {
		return;
	} else if (isPassiveNonPassiveAbility.value) {
		/* check `IChampionAbilityVariant.isPassive`. Some abilities are passive, like Kled W, but when they have CD, default 'No Cost' is shown */
		return 'Passive';
	} else if (computedDescription.value?.cost) {
		return `${computedDescription.value.cost} ${computedDescription.value.partype}`;
	} else {
		return 'No Cost';
	}
});

const cdImg = `<img src="${imgUrl('plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/gameplay/cooldown.png')}" width="20" height="20" alt="icon representing cooldown" />`;

const cdHtml = computed<string | undefined>(() => {
	if (computedDescription.value && abilityKey.value !== 'passive') {
		const { ammoRecharge, cooldown } = computedDescription.value;
		const cdText = `${Number.isNaN(cooldown) ? '<span class="unknown">unknown</span>' : `${cooldown}s`} ${cdImg}`;
		return ammoRecharge === undefined ? cdText : `${Number.isNaN(ammoRecharge) ? '<span class="unknown">unknown</span>' : `${ammoRecharge}s`} Ammo Recharge (${cdText})`;
	}
});

defineExpose({ el });
</script>

<template>
	<article
		ref="el"
		popover="hint"
		class="hover-tooltip champion-ability"
		:class="{ disabled: computedDescription?.isDisabled }"
		:data-expanded="isTooltipExpanded || undefined"
		:data-tooltip-ability="computedDescription?.gameAbilityId ? `${computedDescription.gameAbilityId.id}-${computedDescription.gameAbilityId.abilityKey}` : undefined"
	>
		<img
			v-show="!computedIsLoading"
			:src="!computedIsLoading && computedDescription ? abilityImage(computedDescription.image, computedDescription.gameAbilityId.id, group) : undefined"
			:width="abilitySize"
			:height="abilitySize"
			aria-hidden="true"
			loading="lazy"
		/>
		<h5
			class="game-description"
			v-html="
				computedIsLoading
					? 'loading...'
					: `${abilityKey === 'passive' || (computedDescription!.gameAbilityId.id === 'Aphelios' && abilityKey !== 'q' && abilityKey !== 'r') ? '' : `[${abilityKey?.toUpperCase()}] `} ${computedDescription?.name}`
			"
		/>
		<span v-if="hasCD" v-show="!computedIsLoading" v-html="cdHtml" />
		<span v-if="hasCost" v-show="!computedIsLoading" :class="{ passive: costText === 'Passive' }">
			{{ costText }}
		</span>
		<div v-show="!computedIsLoading" class="game-description" v-html="(isTooltipExpanded && computedDescription?.tooltipExtended) || computedDescription?.tooltip" />
		<UnresolvedVariablesAlert v-if="computedDescription?.anyUnknownVariables" />
		<footer
			v-if="(computedDescription?.tooltipExtended && computedDescription.tooltipExtended !== computedDescription.tooltip) || anyExtendedInfo"
			v-show="isTooltipPinned || (isTooltipExpanded ? computedDescription?.tooltipExtendedBelowLine || computedDescription?.abilityLevelVars?.length : anyExtendedInfo)"
		>
			<div v-if="computedDescription?.tooltipExtendedBelowLine" v-show="isTooltipExpanded" class="game-description" v-html="computedDescription.tooltipExtendedBelowLine" />
			<dl v-show="isTooltipExpanded && computedDescription?.abilityLevelVars" class="game-description">
				<template v-for="({ name, values, isNameUnknown }, i) in computedDescription?.abilityLevelVars" :key="`${i}-${name}`">
					<dt :class="{ unknown: isNameUnknown }" v-html="name" />
					<dd :class="{ unknown: !values?.length }">
						[
						{{ !values?.length ? 'unknown' : '' }}
						<template v-for="(variable, variableIndex) in values" :key="`${name}-${variableIndex}`">
							<span :data-current="abilityKey ? (variableIndex + 1 === (abilityKey === 'passive' ? 1 : precomputedDescription?.abilityLevel || 1) ? '' : undefined) : undefined">
								{{ variable }}
							</span>
							{{ !values || variableIndex === values.length - 1 ? '' : ' / ' }}
						</template>
						]
					</dd>
				</template>
			</dl>
			<CalculatorShiftCtlInfo :is-tooltip-expanded :is-tooltip-pinned />
		</footer>
	</article>
</template>

<style>
@layer components {
	.hover-tooltip.champion-stat,
	.hover-tooltip.champion-rune,
	.hover-tooltip.champion-ability,
	.hover-tooltip.dragon,
	.hover-tooltip.role-quest,
	.hover-tooltip.custom,
	.hover-tooltip.effect {
		--at-apply: 'p-[--default-hover-tooltip-p]';
		--description-pt: calc(2 * var(--spacing));
		--description-mt: calc(2 * var(--spacing));
		--footer-mt: calc(2 * var(--spacing));
		--footer-pt: calc(1.25 * var(--spacing));

		> h5 {
			--at-apply: 'text-lg/6 font-500 text-white';
		}

		> :where(:is(div, p).game-description) {
			--at-apply: 'mbs-0.5 b-t b-[--ui-btn-border-clr] pt-[--description-pt] leading-tight';
		}

		> p.alert {
			--at-apply: 'mbs-[--unknown-alert-mt]';
		}

		> footer {
			--at-apply: 'b-t b-[--ui-btn-border-clr] mbs-[--footer-mt] pt-[--footer-pt]';
		}
	}

	.hover-tooltip.champion-item {
		--at-apply: 'p-[--default-hover-tooltip-p]';
	}

	.hover-tooltip.champion-ability,
	.hover-tooltip.effect {
		--gap-x: calc(2 * var(--spacing));
	}

	.hover-tooltip > .game-description:last-child {
		--at-apply: 'b-b-0 pb-0 mb-0';
	}

	.hover-tooltip.champion-ability {
		--tooltip-max-w: calc(164 * var(--spacing));
		--footer-mt: calc(2.5 * var(--spacing));
		--at-apply: 'grid-cols-[auto_1fr_auto] auto-rows-min gap-x-[--gap-x]';

		&:popover-open {
			--at-apply: 'grid';
		}

		> img {
			--at-apply: 'row-span-2 size-[--item-img-size]';
		}

		&.disabled > img {
			--at-apply: 'grayscale-100';
		}

		> h5 {
			--at-apply: 'row-span-2 leading-7';
		}

		> span {
			--at-apply: 'text-end text-lg';

			&:first-of-type:not(.passive) {
				--at-apply: 'flex gap-[0.5ch] justify-end items-center text-yellow-100';
			}

			&:first-of-type.passive {
				--at-apply: 'row-span-2 pbs-[--text-lg-lineHeight]';
			}

			&:nth-of-type(2) {
				--at-apply: 'self-start';
			}

			&.passive {
				--at-apply: 'text-white';
			}
		}

		> div {
			--at-apply: 'col-span-full mbs-[--description-mt]';

			rules {
				--at-apply: 'italic';
			}
		}

		> p.alert {
			--at-apply: 'col-span-full';
		}

		> span.unknown,
		> footer > dl > :where(dt, dd).unknown {
			font-weight: 700;
		}

		> footer {
			--at-apply: 'col-span-full';

			> p {
				--at-apply: 'text-end leading-5';
			}

			> div {
				--at-apply: 'italic';
			}

			> dl {
				--at-apply: 'grid grid-cols-[1fr_auto] leading-5';

				&:not(:first-child) {
					--at-apply: 'mbs-1.5';
				}

				> dd {
					--at-apply: 'text-end';

					> span {
						--at-apply: 'text-neutral-400';
					}

					[data-current] {
						--at-apply: 'text-white font-500';
					}
				}
			}
		}
	}
}

@layer overrides {
	.hover-tooltip.champion-ability {
		&[data-tooltip-ability='Jhin-passive'] {
			> rules > br {
				--at-apply: 'block';
			}
		}
	}
}
</style>
