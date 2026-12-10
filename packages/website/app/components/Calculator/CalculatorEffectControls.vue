<script setup vapor lang="ts">
import type { IExtraComponentProps } from '~/utils/types';

defineProps<Pick<IExtraComponentProps, 'idSuffix'> & { noApply?: boolean; snapshotText?: string }>();

const emit = defineEmits<{
	refresh: [];
}>();

const value = defineModel<boolean | number>({ required: false });
const clicks = ref(0);

let popoverEl: HTMLElement | undefined;

const { bind: bindTooltipAttrs, show: showPopover } = useHoverTooltip({
	el: () => popoverEl,
	beforeShow(_, trigger) {
		popoverEl = trigger.closest('.effect-ctl')?.lastElementChild as HTMLElement | undefined;
	},
	onHide() {
		popoverEl = undefined;
	},
});

function refresh(event: MouseEvent) {
	clicks.value += 1;
	emit('refresh');
	showPopover(event);
}
</script>

<template>
	<div class="effect-ctl" :class="{ 'no-apply': noApply }">
		<button class="pretend-ui-btn" @click="refresh" v-bind="bindTooltipAttrs()">
			<span>refresh</span>
			<Icon class="i-ph:arrow-clockwise-bold" :style="`--clicks: ${clicks}`" />
		</button>
		<slot>
			<label v-if="!noApply" :for="`effect-ctl-tgl-${idSuffix}`" class="pretend-ui-btn" @click="showPopover" v-bind="bindTooltipAttrs()">
				<input :id="`effect-ctl-tgl-${idSuffix}`" v-model="value" type="checkbox" />
				<span>apply</span>
			</label>
		</slot>
		<div popover="hint" class="hover-tooltip">
			<p class="snapshot game-description" v-html="snapshotText" />
			<p>
				applying this effect uses the stats at the moment of application<br />
				to recalculate the effect (like applying it again with the stats gained from it), use the
				<button tabindex="-1" class="pretend-ui-btn" @click="refresh" :style="`--clicks: ${clicks}`"><span>refresh</span><Icon class="i-ph:arrow-clockwise-bold" /></button>
				button
			</p>
		</div>
	</div>
</template>

<style>
@layer components {
	.effect-ctl {
		/* translate by half the size buttons go between mobile and 600px w */
		--at-apply: 'flex -translate-y-[--fluid-3-0-t600]';

		> button:first-of-type {
			&:has(+ button, + label) {
				--at-apply: '-me-px';
			}
		}

		> button:first-of-type,
		.hover-tooltip button {
			.icon {
				--at-apply: 'duration-250 transition-[rotate] duration-[--transition-duration]';
				rotate: z calc(360deg * var(--clicks));
			}
		}

		> label {
			--at-apply: 'cursor-pointer';

			&::before {
				--at-apply: 'content-empty size-4 bg-[--ui-pretend-button-icon-clr]';
				mask: icon('i-ph:check-fat') center / 100% 100% no-repeat;
			}

			&:has(> input:checked)::before {
				mask: icon('i-ph:check-fat-fill') center / 100% 100% no-repeat;
			}

			> * {
				--at-apply: 'sr-only';
			}

			&:has(> input:focus-visible) {
				--at-apply: 'outline-auto';
			}
		}

		[popover] {
			--at-apply: 'p-[--default-hover-tooltip-p]';
			position-anchor: --config-els-container;
			justify-self: anchor-center;
			inset-block-start: calc(anchor(end) - 1px);

			.pretend-ui-btn {
				--at-apply: 'size-5 inline-grid align-middle place-items-center';

				.icon {
					--at-apply: 'size-3.5';
				}
			}

			p:first-child {
				--at-apply: 'b-b b-[--ui-btn-border-clr] pbe-1.25 mbe-1';
			}

			.snapshot {
				img {
					--at-apply: 'inline-block size-4 align-[-3.5px]';
				}
			}
		}
	}
}
</style>
