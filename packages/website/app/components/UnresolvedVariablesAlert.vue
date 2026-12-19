<script setup vapor lang="ts">
const { reportAnIssue } = useReportIssueDialog();
</script>

<template>
	<p class="alert warning">
		Some variables weren't resolved correctly. Please <button @click="reportAnIssue">report this issue</button>
		<Icon class="i-ph:warning-light" />
	</p>
</template>

<style>
/* general .alert styles */
@layer components {
	.alert {
		--at-apply: 'b relative w-fit rounded-md py-2 ps-2 text-wrap of-hidden';

		button {
			--at-apply: 'font-600';
		}

		&::after {
			--at-apply: 'block absolute top-0 end-0 content-empty z-0 size-4 rounded-es-sm';
		}

		&::before {
			--at-apply: 'block float-end ms-[0.5ch] content-empty z-0 size-4 rounded-es-sm';
		}

		.icon {
			--at-apply: 'size-3.5 z-10 absolute end-0.125 top-0.125';
		}

		&.warning {
			/* static amber-900/10 over --mauve-bg */
			--at-apply: 'b-amber-600 bg-[#170d0b] text-amber-400';

			&::after {
				--at-apply: 'bg-amber-400';
			}

			.icon {
				--at-apply: 'text-amber-950';
			}

			i {
				--at-apply: 'text-amber-600';
			}
		}

		&.error {
			/* static red-900/10 over --mauve-bg */
			--at-apply: 'b-red-600 bg-[#180a0d] text-red-400';

			&::after {
				--at-apply: 'bg-red-400';
			}

			.icon {
				--at-apply: 'text-red-950';
			}

			i {
				--at-apply: 'text-red-500';
			}
		}

		&.info {
			--at-apply: 'b-blue-600 bg-blue-950 text-blue-300';

			&::after {
				--at-apply: 'bg-blue-400';
			}

			.icon {
				--at-apply: 'text-blue-950';
			}

			i {
				--at-apply: 'text-blue-400';
			}
		}

		&.tip {
			--at-apply: 'b-green-600 bg-green-950 text-green-300';

			&::after {
				--at-apply: 'bg-green-400';
			}

			.icon {
				--at-apply: 'text-green-950';
			}

			i {
				--at-apply: 'text-green-400';
			}
		}
	}
}

@layer overrides {
	.alert i.raw {
		--at-apply: 'text-neutral-300';
	}
}
</style>
