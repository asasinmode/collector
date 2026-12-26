<script setup lang="ts">
import { PATCH_VERSION } from '@lolcalc/data';
import { APP_VERSION } from '~/utils/version';

useHashTargetHighlighting();

function formatDisplayPatch(semver: string): string {
	return `26${semver.slice(semver.indexOf('.'))}`;
}

const { vSemver } = PATCH_VERSION;
const displayPatch = formatDisplayPatch(vSemver);

const {
	isOnline,
	isSwSupported,
	isDevMode,
	isStandalone,
	canInstallPrompt,
	updateAvailable,
	isUpdating,
	updateError,
	activePatchVersion,
	offlineManifest,
	offlineOptIn,
	isOfflineDownloaded,
	offlineDownloadedPatch,
	isOfflineRefreshPending,
	isDownloading,
	isBackgroundRefreshing,
	downloadProgress,
	downloadError,
	failedUrls,
	storageEstimate,
	isPersistentStorage,
	applyUpdate,
	loadOfflineManifest,
	refreshStorageEstimate,
	downloadOfflineBundle,
	cancelDownload,
	clearOfflineData,
	promptInstall,
} = usePwa();

const installResultMessage = ref<string>();

function formatBytes(bytes: number | undefined): string {
	if (bytes === undefined || Number.isNaN(bytes)) {
		return 'unknown';
	}
	if (bytes < 1024) {
		return `${bytes} B`;
	}
	const kb = bytes / 1024;
	if (kb < 1024) {
		return `${kb.toFixed(1)} KB`;
	}
	const mb = kb / 1024;
	if (mb < 1024) {
		return `${mb.toFixed(1)} MB`;
	}
	return `${(mb / 1024).toFixed(2)} GB`;
}

const totalManifestLocalBytes = computed(() => {
	const sizes = offlineManifest.value?.estimatedSizes;
	if (!sizes) {
		return undefined;
	}
	return sizes.coreShellBytes + sizes.localAssetsBytes;
});

const totalManifestFileCount = computed(() => {
	const manifest = offlineManifest.value;
	if (!manifest) {
		return undefined;
	}
	return manifest.coreShell.length + manifest.localAssets.length + manifest.cdnImages.length;
});

const offlineStatusLabel = computed(() => {
	if (isDevMode.value) {
		return 'disabled in dev mode';
	}
	if (!isSwSupported.value) {
		return 'not supported in this browser';
	}
	if (isDownloading.value) {
		return isBackgroundRefreshing.value ? 'refreshing in background' : 'downloading';
	}
	if (isOfflineDownloaded.value && !isOfflineRefreshPending.value) {
		const downloadedSemver = offlineDownloadedPatch.value ?? activePatchVersion.value ?? vSemver;
		return `downloaded (patch ${formatDisplayPatch(downloadedSemver)} (${downloadedSemver}))`;
	}
	if (isOfflineRefreshPending.value) {
		return 'update available for offline data';
	}
	if (offlineOptIn.value && downloadError.value) {
		return 'incomplete download';
	}
	return 'core app only (auto-caches as you browse)';
});

const downloadPhaseLabel = computed(() => {
	const phase = downloadProgress.value.phase;
	if (phase === 'local') {
		return 'downloading app assets';
	}
	if (phase === 'cdn') {
		return 'downloading game icons';
	}
	if (phase === 'done') {
		return 'offline download complete';
	}
	if (phase === 'cancelled') {
		return 'download cancelled';
	}
	if (phase === 'error') {
		return 'finished with errors';
	}
	return '';
});

const downloadButtonLabel = computed(() => {
	if (downloadError.value) {
		return 'retry missing files';
	}
	if (isOfflineRefreshPending.value) {
		return 'update offline data';
	}
	if (isOfflineDownloaded.value) {
		return 'verify / re-download offline data';
	}
	return 'download offline version';
});

const downloadPercent = computed(() => {
	const { completed, total } = downloadProgress.value;
	if (!total) {
		return 0;
	}
	return Math.round((completed / total) * 100);
});

async function handleInstallClick() {
	const result = await promptInstall();
	if (result === 'accepted') {
		installResultMessage.value = 'Install prompt accepted.';
	} else if (result === 'dismissed') {
		installResultMessage.value = 'Install prompt dismissed. You can install later from the guide below.';
	}
}

onMounted(() => {
	void loadOfflineManifest();
	void refreshStorageEstimate();
});
</script>

<template>
	<main id="app-page">
		<h1>app / offline</h1>

		<p>Install <strong>lolcalc</strong> as a standalone app or download all game data and icons for offline use.</p>

		<TextPageToc>
			<li><NuxtLink to="#status-and-offline">status &amp; offline data</NuxtLink></li>
			<li>
				<NuxtLink to="#install">install guide</NuxtLink>
				<ul>
					<li><NuxtLink to="#install-android">Android</NuxtLink></li>
					<li><NuxtLink to="#install-ios">iOS</NuxtLink></li>
					<li><NuxtLink to="#install-desktop">Desktop</NuxtLink></li>
				</ul>
			</li>
			<li><NuxtLink to="#how-it-works">how offline caching works</NuxtLink></li>
		</TextPageToc>

		<TextPageHeading id="status-and-offline" text="status & offline data" />

		<p v-if="isDevMode" class="alert info">
			Service worker registration is disabled during <span class="code-like">nuxt dev</span> so hot reload stays unaffected. Build and serve the static output to test offline downloads and updates.
			<Icon class="i-ph:info" />
		</p>

		<p v-if="updateAvailable || isUpdating || updateError" class="alert warning">
			<template v-if="updateError">
				{{ updateError }}
			</template>
			<template v-else-if="isUpdating"> Updating to the new version... </template>
			<template v-else>
				A new version of <strong>lolcalc</strong> is ready.
				<button type="button" class="link-like" @click="applyUpdate">update to new version</button>
			</template>
			<Icon class="i-ph:warning" />
		</p>

		<dl class="pwa-status-grid">
			<div>
				<dt>app version</dt>
				<dd>{{ APP_VERSION }}</dd>
			</div>
			<div>
				<dt>LoL patch</dt>
				<dd>
					{{ displayPatch }} <span class="muted">({{ vSemver }})</span>
				</dd>
			</div>
			<div>
				<dt>connection</dt>
				<dd :data-state="isOnline ? 'ok' : 'warn'">{{ isOnline ? 'online' : 'offline' }}</dd>
			</div>
			<div>
				<dt>mode</dt>
				<dd>{{ isStandalone ? 'installed app (standalone)' : 'browser tab' }}</dd>
			</div>
			<div>
				<dt>offline bundle</dt>
				<dd>{{ offlineStatusLabel }}</dd>
			</div>
			<div>
				<dt>storage used</dt>
				<dd>
					<template v-if="storageEstimate.usage !== undefined">
						{{ formatBytes(storageEstimate.usage) }}
						<span v-if="storageEstimate.quota !== undefined" class="muted">/ {{ formatBytes(storageEstimate.quota) }}</span>
					</template>
					<template v-else>unavailable</template>
					<span class="storage-flag">{{ isPersistentStorage ? ' (persistent)' : ' (standard)' }}</span>
				</dd>
			</div>
		</dl>

		<p v-if="offlineManifest" class="manifest-summary">
			Full offline bundle includes <strong>{{ totalManifestFileCount }}</strong> files ({{ offlineManifest.coreShell.length }} core shell, {{ offlineManifest.localAssets.length }} lazy chunks/media at ~{{
				formatBytes(totalManifestLocalBytes)
			}}
			total local, plus {{ offlineManifest.cdnImages.length }} external CDN icons).
		</p>

		<div class="pwa-actions">
			<button v-if="canInstallPrompt" type="button" class="pretend-ui-btn" @click="handleInstallClick">
				install app
				<Icon class="i-ph:download-simple-bold" />
			</button>

			<button v-if="!isDownloading" type="button" class="pretend-ui-btn" :disabled="!isSwSupported || !isOnline" @click="downloadOfflineBundle()">
				{{ downloadButtonLabel }}
				<Icon class="i-ph:cloud-arrow-down-bold" />
			</button>

			<button v-else type="button" class="other-ui-btn" @click="cancelDownload">cancel download</button>

			<button v-if="isOfflineDownloaded || offlineOptIn || downloadError" type="button" class="pretend-ui-btn remove" :disabled="!isSwSupported || isDownloading" @click="clearOfflineData">
				delete offline data
				<Icon class="i-ph:trash-bold" />
			</button>
		</div>

		<p v-if="installResultMessage" class="muted-note">{{ installResultMessage }}</p>
		<p v-else-if="isStandalone" class="muted-note">Already running as an installed app.</p>
		<p v-else-if="!canInstallPrompt" class="muted-note">Automatic install prompt is not available in this browser right now. Follow the <NuxtLink to="#install">install guide below</NuxtLink> to add it manually.</p>

		<div v-if="downloadProgress.phase !== 'idle'" class="pwa-progress" role="status" aria-live="polite">
			<div class="pwa-progress-header">
				<span>{{ downloadPhaseLabel }}</span>
				<span class="progress-stats">{{ downloadProgress.completed }} / {{ downloadProgress.total }} ({{ downloadPercent }}%)</span>
			</div>
			<progress :value="downloadProgress.completed" :max="downloadProgress.total || 1" />
			<p class="progress-meta">
				Downloaded {{ formatBytes(downloadProgress.bytesDownloaded) }} this run
				<template v-if="downloadProgress.skipped > 0"> - {{ downloadProgress.skipped }} already cached</template>
				<template v-if="downloadProgress.failed > 0"> - {{ downloadProgress.failed }} failed</template>
			</p>
		</div>

		<div v-if="downloadError" class="alert warning pwa-error-box">
			<p>
				{{ downloadError }}
				<button type="button" class="link-like" :disabled="!isOnline || isDownloading" @click="downloadOfflineBundle()">retry</button>
			</p>
			<details v-if="failedUrls.length">
				<summary>failed files ({{ failedUrls.length }})</summary>
				<ul>
					<li v-for="url in failedUrls.slice(0, 10)" :key="url" class="code-like">{{ url }}</li>
					<li v-if="failedUrls.length > 10" class="muted">...and {{ failedUrls.length - 10 }} more</li>
				</ul>
			</details>
			<Icon class="i-ph:warning" />
		</div>

		<TextPageHeading id="install" text="install guide" />
		<p><strong>lolcalc</strong> works as a standalone app with no app store required. Follow the steps for your device and browser below.</p>

		<dl>
			<dt id="install-android">Android <TextPageSectionLink target="install-android" text="Android install" /></dt>
			<dd>
				<ul>
					<li><strong>Chrome:</strong> open the three-dot menu in the top right and tap <b>Install app</b> (or <b>Add to Home screen</b>).</li>
					<li><strong>Firefox:</strong> open the three-dot menu and tap <b>Add to Home screen</b>.</li>
				</ul>
				<!-- Screenshot slot: Android Chrome / Firefox install menu -->
			</dd>

			<dt id="install-ios">iOS <TextPageSectionLink target="install-ios" text="iOS install" /></dt>
			<dd>
				<ul>
					<li><strong>Safari:</strong> tap the <b>Share</b> button, scroll down, and tap <b>Add to Home Screen</b>.</li>
					<li>
						<strong>Firefox:</strong> tap the menu or <b>Share</b> button and choose <b>Add to Home Screen</b>. All iOS browsers use Apple's WebKit engine, and the home screen app keeps its own separate storage from regular browser tabs.
					</li>
				</ul>
				<!-- Screenshot slot: iOS Safari Add to Home Screen -->
			</dd>

			<dt id="install-desktop">Desktop <TextPageSectionLink target="install-desktop" text="Desktop install" /></dt>
			<dd>
				<ul>
					<li><strong>Chrome / Edge:</strong> click the install icon in the right side of the address bar, or open the browser menu and select <b>Install lolcalc</b>.</li>
					<li><strong>Safari (macOS):</strong> open the menu bar and click <b>File &gt; Add to Dock</b>.</li>
					<li><strong>Firefox (macOS / Windows):</strong> Firefox desktop does not provide native standalone PWA installation. You can bookmark the page and still use the offline bundle download above.</li>
				</ul>
				<!-- Screenshot slot: Desktop Chrome/Edge address bar install or macOS Safari Add to Dock -->
			</dd>
		</dl>

		<TextPageHeading id="how-it-works" text="how offline caching works" />
		<ul>
			<li>
				<strong>Automatic caching:</strong> the core app shell (calculator, guide, about, and app pages plus core scripts and fonts) is cached automatically in the background, and any champions, items, guide images, or icons you view are
				saved as you browse.
			</li>
			<li>
				<strong>Full offline bundle:</strong> downloads every remaining lazy champion module, guide screenshot, tutorial video, and external CDN icon up front. If you have opted into offline data, future patch or app updates automatically
				refresh missing files in the background after you update.
			</li>
			<li><strong>Safe updates:</strong> new versions never force-reload an open tab. When an update is ready, click <b>update to new version</b> in the header (or mobile menu) to switch cleanly.</li>
		</ul>
	</main>
</template>

<style>
@layer page {
	#app-page {
		--at-apply: 'grid grid-cols-[1fr_minmax(0,calc(216*var(--spacing)))_1fr] auto-rows-auto text-lg leading-8 mx-auto pbs-[--fluid-12-32] mbe-[--fluid-28-60] text-neutral-200';

		> * {
			--at-apply: 'col-start-2 col-span-1';
		}

		> h1 {
			--at-apply: 'text-[length:--fluid-24-32] font-700 mbe-[0.5em] text-center text-white';
		}

		> h1 + p {
			--at-apply: 'mbe-[1em]';

			@media (width >= 1504px) {
				& {
					--at-apply: 'mbe-0';
				}
			}
		}

		> nav {
			--at-apply: 'b b-neutral-800 inline-80 max-inline-full px-[--px] py-[--py] bg-slate-950 block-max relative';
			--py: calc(2 * var(--spacing));
			--px: calc(3 * var(--spacing));

			> h2 {
				--at-apply: 'font-600 text-neutral-100 tracking-wide text-xl';
			}

			> button {
				--at-apply: 'absolute inset-e-[--px] inset-bs-[calc(var(--py)+0.5*var(--text-xl-lineHeight))] -translate-y-1/2 text-base text-neutral-300 px-2 -me-2 py-1.5';

				> span:last-child {
					--at-apply: 'sr-only';
				}

				&:hover,
				&:focus-visible {
					> span {
						--at-apply: 'text-[--ui-btn-border-clr]';
					}
				}
			}

			> ul {
				--at-apply: 'mbs-1';
			}

			ul {
				--at-apply: 'list-none';
			}

			> ul > li > ul {
				--at-apply: 'ps-3 ms-2 b-s b-neutral-700';
			}

			@media (width >= 1504px) {
				& {
					--at-apply: 'col-start-3 sticky inset-bs-8 self-start max-block-[85vh] of-y-auto';
					grid-row: 1 / span 12;
					translate: var(--fluid-f1504-10-92-t1920) 0px;
				}
			}
		}

		> h2 {
			--at-apply: 'text-[length:--fluid-26-28] font-700 mbs-[1.75em] mbe-[0.5em] text-white relative scroll-m-bs-5 inline-fit';
		}

		> dl > dt {
			--at-apply: 'relative text-[length:--fluid-22-24] font-600 text-white mbs-[1em] mbe-[0.4em]';
		}

		> h2 > a,
		> dl > dt > a {
			--at-apply: 'op-0 inline-block ps-1 pe-2';

			> span:last-child {
				--at-apply: 'sr-only';
			}
		}

		@media (width >= 920px) {
			> h2::before,
			> dl > dt::before {
				--at-apply: 'absolute -inset-y-0.25 -inset-s-0 translate-y-0.5 -translate-x-full op-0 z-0 px-1 block';
				content: '#';
			}

			> h2 > a,
			> dl > dt > a {
				--at-apply: 'absolute -inset-s-0 inset-bs-0.5 -translate-x-full z-1';
			}
		}

		> h2 > a:focus-visible,
		> dl > dt > a:focus-visible,
		> h2:hover > a,
		> dl > dt:hover > a {
			--at-apply: 'op-100';
		}

		.code-like {
			--at-apply: 'font-mono text-sm text-white bg-slate-900 px-1 py-0.5 rounded-sm break-all';
		}

		ul {
			--at-apply: 'list-disc';
		}

		ul:not(nav > ul) {
			> li {
				--at-apply: 'ms-5';
			}

			> li + li {
				--at-apply: 'mbs-[0.5em]';
			}
		}

		p + p,
		.alert + .pwa-status-grid,
		.alert + .alert {
			--at-apply: 'mbs-[1em]';
		}

		a,
		.link-like {
			--at-apply: 'text-blue-400';

			&:hover,
			&:focus-visible {
				--at-apply: 'underline';
			}
		}

		.pwa-status-grid {
			--at-apply: 'grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3 mbs-3';

			> div {
				--at-apply: 'b b-neutral-800 bg-slate-950 px-3 py-2';

				> dt {
					--at-apply: 'text-sm text-neutral-400 font-500 m-0 leading-tight';
				}

				> dd {
					--at-apply: 'text-base text-white font-600 mbs-0.5 leading-snug';

					&[data-state='ok'] {
						--at-apply: 'text-green-400';
					}

					&[data-state='warn'] {
						--at-apply: 'text-amber-400';
					}
				}
			}
		}

		.muted,
		.storage-flag {
			--at-apply: 'text-neutral-400 font-400';
		}

		.manifest-summary {
			--at-apply: 'text-base text-neutral-300 mbs-3';
		}

		.pwa-actions {
			--at-apply: 'flex flex-wrap gap-3 mbs-4';

			> button {
				--at-apply: 'inline-flex items-center gap-2 px-3 py-1.5 text-base font-500';

				> .icon {
					--at-apply: 'size-4.5';
				}
			}
		}

		.muted-note {
			--at-apply: 'text-base text-neutral-400 mbs-3';
		}

		.pwa-progress {
			--at-apply: 'b b-neutral-800 bg-slate-950 px-3 py-2.5 mbs-4';

			.pwa-progress-header {
				--at-apply: 'flex justify-between gap-2 text-base font-500 text-white';
			}

			.progress-stats {
				--at-apply: 'font-mono text-sm text-neutral-300';
			}

			progress {
				--at-apply: 'inline-full block-2.5 mbs-2 accent-amber-400';
			}

			.progress-meta {
				--at-apply: 'text-sm text-neutral-400 mbs-1.5';
			}
		}

		.pwa-error-box {
			--at-apply: 'mbs-4';

			details {
				--at-apply: 'mbs-2 text-sm';

				summary {
					--at-apply: 'cursor-pointer font-500';
				}

				ul {
					--at-apply: 'mbs-1.5 max-block-48 of-y-auto';
				}
			}
		}
	}
}

@layer overrides {
	#app-page {
		.alert {
			--at-apply: 'w-full pe-6';
		}
	}
}
</style>
