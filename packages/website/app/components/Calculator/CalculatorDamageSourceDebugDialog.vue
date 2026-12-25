<script setup vapor lang="ts">
import type { DamageSource } from '@lolcalc/core/DamageSource';

const MERGED_STAT_KEYS = new Set(['meta', 'isRanged', 'cdr']);

const damageSource = defineModel<DamageSource>();

const vDialog = useTemplateRef('vDialog');
const hideEmpty = ref(false);

defineExpose({
	open: () => vDialog.value?.open(),
});

const statSections = computed(() => {
	const stats = damageSource.value?.stats.value;
	if (!stats) {
		return [];
	}

	const merged: Record<string, unknown> = {};
	const sections: { key: string; label: string; data: unknown }[] = [];

	for (const [key, value] of Object.entries(stats)) {
		if (MERGED_STAT_KEYS.has(key)) {
			merged[key] = value;
		} else {
			sections.push({ key, label: key, data: value });
		}
	}

	if (Object.keys(merged).length) {
		sections.unshift({ key: '__meta__', label: 'meta, isRanged, cdr', data: merged });
	}

	return sections;
});

const varSections = computed(() => [
	{ key: 'effectsOntoTargetVars', label: 'effectsOntoTargetVars', data: damageSource.value?.effectsOntoTargetVars.value },
	{ key: 'damageIOVars', label: 'damageIOVars', data: damageSource.value?.damageIOVars.value },
	{ key: 'basicAttackVars', label: 'basicAttackVars', data: damageSource.value?.basicAttackVars.value },
]);

function pruneEmpty(value: unknown): unknown {
	if (Array.isArray(value)) {
		return value.map(pruneEmpty);
	}
	if (value && typeof value === 'object') {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(value)) {
			const pruned = pruneEmpty(v);
			if (pruned === 0 || pruned === undefined || pruned === null || pruned === '') {
				continue;
			}
			if (Array.isArray(pruned) && pruned.length === 0) {
				continue;
			}
			if (pruned && typeof pruned === 'object' && !Array.isArray(pruned) && Object.keys(pruned).length === 0) {
				continue;
			}
			out[k] = pruned;
		}
		return out;
	}
	return value;
}

function escapeHtml(str: string): string {
	return str.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

const JSON_TOKEN_RE = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false)\b|\b(null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;

function highlightJson(value: unknown): string {
	const data = hideEmpty.value ? pruneEmpty(value) : value;
	const escaped = escapeHtml(JSON.stringify(data, null, 2) ?? 'undefined');
	return escaped.replace(JSON_TOKEN_RE, (match, str: string | undefined, colon: string | undefined, bool: string | undefined, nil: string | undefined, num: string | undefined) => {
		if (str) {
			return colon ? `<span class="tok-key">${str}</span>${colon}` : `<span class="tok-str">${str}</span>`;
		}
		if (bool) {
			return `<span class="tok-bool">${bool}</span>`;
		}
		if (nil) {
			return `<span class="tok-null">${nil}</span>`;
		}
		if (num) {
			return `<span class="${num === '0' ? 'tok-zero' : 'tok-num'}">${num}</span>`;
		}
		return match;
	});
}
</script>

<template>
	<VDialog id="dialog-damage-source-debug" ref="vDialog">
		<header>
			<div class="title-group">
				<h1>
					debug
					<span>{{ damageSource?.champion.value?.name ?? 'no champion' }}</span>
				</h1>
				<span v-if="damageSource" class="meta-pill">lv {{ damageSource.level.value }}</span>
				<span v-if="damageSource" class="meta-pill mono">#{{ damageSource.id }}</span>
			</div>
			<div class="header-actions">
				<button type="button" class="other-ui-btn action-btn" :aria-pressed="hideEmpty" @click="hideEmpty = !hideEmpty">
					<span>hide 0s</span>
				</button>
				<form method="dialog">
					<button value="cancel" title="close" class="other-ui-btn close-btn" autofocus>
						<span>close</span>
						<Icon class="i-ph:x-bold" />
					</button>
				</form>
			</div>
		</header>

		<div class="debug-body">
			<section>
				<h2>stats</h2>
				<div class="cards-grid stats-grid">
					<details v-for="section in statSections" :key="section.key" open>
						<summary>
							<Icon class="i-ph:caret-down" />
							<span class="card-title">{{ section.label }}</span>
						</summary>
						<pre><code v-html="highlightJson(section.data)" /></pre>
					</details>
				</div>
			</section>

			<section>
				<h2>vars</h2>
				<div class="cards-grid vars-grid">
					<details v-for="section in varSections" :key="section.key" open>
						<summary>
							<Icon class="i-ph:caret-down" />
							<span class="card-title">{{ section.label }}</span>
						</summary>
						<pre><code v-html="highlightJson(section.data)" /></pre>
					</details>
				</div>
			</section>
		</div>
	</VDialog>
</template>

<style>
@layer components {
	#dialog-damage-source-debug {
		--at-apply: 'bg-[--mauve-bg] b b-[--ui-btn-border-clr] shadow-lg flex-col inline-[min(92vw,84rem)] max-block-[88vh] p-0 of-hidden';

		&[open] {
			--at-apply: 'flex';
		}

		> header {
			--at-apply: 'flex flex-wrap items-center gap-3 px-4 py-2.5 bg-black/35 b-b b-[--ui-btn-border-clr] shrink-0';

			> .title-group {
				--at-apply: 'flex items-center gap-2 flex-wrap';

				> h1 {
					--at-apply: 'text-sm font-700 uppercase tracking-wider text-neutral-400 flex items-baseline gap-2';

					> span {
						--at-apply: 'text-lg normal-case tracking-normal font-600 text-neutral-100';
					}
				}

				> .meta-pill {
					--at-apply: 'text-xs px-1.5 py-0.5 rounded bg-white/8 b b-white/12 text-neutral-300 leading-none';

					&.mono {
						--at-apply: 'font-mono text-neutral-400';
					}
				}
			}

			> .header-actions {
				--at-apply: 'ms-auto flex items-center gap-2';

				> .action-btn {
					--at-apply: 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-500 text-neutral-200 rounded-sm transition-colors';

					&[aria-pressed='true'] {
						--at-apply: 'bg-cyan-950 text-amber-200';
					}
				}

				> form > .close-btn {
					--at-apply: 'grid place-items-center size-7 rounded-1/2';

					> span:first-child {
						--at-apply: 'sr-only';
					}

					> .icon {
						--at-apply: 'size-4';
					}
				}
			}
		}

		> .debug-body {
			--at-apply: 'p-4 of-y-auto flex flex-col gap-5';

			> section {
				--at-apply: 'flex flex-col gap-2';

				> h2 {
					--at-apply: 'text-xs font-700 uppercase tracking-widest text-neutral-400 flex items-center gap-2.5';

					&::after {
						--at-apply: 'content-empty flex-1 h-px bg-white/10';
					}
				}
			}
		}

		.cards-grid {
			--at-apply: 'grid gap-3 items-start';
		}

		.stats-grid {
			--at-apply: 'grid-cols-[repeat(auto-fit,minmax(19rem,1fr))]';
		}

		.vars-grid {
			--at-apply: 'grid-cols-[repeat(auto-fit,minmax(22rem,1fr))]';
		}

		details {
			--at-apply: 'bg-black/55 b b-white/10 rounded-md of-hidden transition-colors';

			&:hover {
				--at-apply: 'b-white/20';
			}

			> summary {
				--at-apply: 'flex items-center gap-2 px-3 py-1.5 bg-white/4 cursor-pointer select-none list-none text-sm font-500 text-neutral-200 hoverable:bg-white/7';

				&::-webkit-details-marker {
					display: none;
				}

				> .icon {
					--at-apply: 'size-3.5 text-neutral-400 shrink-0 transition-transform -rotate-90';
				}

				> .card-title {
					--at-apply: 'font-mono text-sm text-neutral-100';
				}
			}

			&[open] > summary {
				--at-apply: 'b-b b-white/8';

				> .icon {
					--at-apply: 'rotate-0';
				}
			}

			> pre {
				--at-apply: 'm-0 px-3 py-2.5 text-sm leading-relaxed font-mono of-auto max-block-112 text-neutral-400';
				font-variant-numeric: tabular-nums;

				.tok-key {
					--at-apply: 'text-sky-300';
				}

				.tok-str {
					--at-apply: 'text-emerald-300';
				}

				.tok-num {
					--at-apply: 'text-amber-300';
				}

				.tok-zero {
					--at-apply: 'text-neutral-600';
				}

				.tok-bool {
					--at-apply: 'text-violet-300';
				}

				.tok-null {
					--at-apply: 'text-rose-400/80';
				}
			}
		}
	}
}
</style>
