import { APP_SHELL_CACHE_PREFIX, CDN_IMAGES_CACHE_PREFIX, normalizeBaseUrl, OFFLINE_MANIFEST_FILENAME } from '~~/shared/pwa.ts';
import type { IOfflineManifest, ISwInfo, ISwMessageFromWorker, ISwMessageToWorker } from '~~/shared/pwa.ts';

const OFFLINE_STORAGE_KEY = 'lolcalc-pwa-offline';
const UPDATE_CHECK_MIN_INTERVAL_MS = 60_000;
const UPDATE_CHECK_PERIODIC_MS = 30 * 60_000;
const UPDATE_TIMEOUT_MS = 8_000;
const DOWNLOAD_CONCURRENCY = 8;

interface IPersistedOfflineState {
	optIn: boolean;
	buildId?: string;
	patchVersion?: string;
	downloadedAt?: number;
}

export interface IOfflineDownloadProgress {
	completed: number;
	total: number;
	skipped: number;
	failed: number;
	bytesDownloaded: number;
	phase: 'idle' | 'local' | 'cdn' | 'done' | 'cancelled' | 'error';
}

export interface IStorageEstimate {
	usage?: number;
	quota?: number;
}

export interface IBeforeInstallPromptEvent extends Event {
	readonly platforms: string[];
	readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
	prompt(): Promise<void>;
}

const isOnline = ref(true);
const isSwSupported = ref(false);
const isDevMode = ref(import.meta.dev);
const isStandalone = ref(false);
const canInstallPrompt = ref(false);
const updateAvailable = ref(false);
const isUpdating = ref(false);
const updateError = ref<string>();

const activeBuildId = ref<string>();
const activePatchVersion = ref<string>();
const offlineManifest = shallowRef<IOfflineManifest>();

const offlineOptIn = ref(false);
const offlineDownloadedBuildId = ref<string>();
const offlineDownloadedPatch = ref<string>();

const isDownloading = ref(false);
const isBackgroundRefreshing = ref(false);
const downloadProgress = ref<IOfflineDownloadProgress>({
	completed: 0,
	total: 0,
	skipped: 0,
	failed: 0,
	bytesDownloaded: 0,
	phase: 'idle',
});
const downloadError = ref<string>();
const failedUrls = shallowRef<string[]>([]);

const storageEstimate = ref<IStorageEstimate>({});
const isPersistentStorage = ref(false);

const isOfflineDownloaded = computed(() => offlineOptIn.value && Boolean(offlineDownloadedBuildId.value));
const isOfflineRefreshPending = computed(() => offlineOptIn.value && Boolean(activeBuildId.value) && offlineDownloadedBuildId.value !== activeBuildId.value);

let initialized = false;
let baseUrl = '/';
let registration: ServiceWorkerRegistration | undefined;
let deferredInstallPrompt: IBeforeInstallPromptEvent | undefined;
let activeAbortController: AbortController | undefined;
let activeDownloadPromise: Promise<void> | undefined;
let lastUpdateCheckAt = 0;
let userRequestedUpdate = false;
let externalUpdateActivated = false;
let hasReloadedForUpdate = false;
let updateTimeoutId: number | undefined;
let updateIntervalId: number | undefined;

/** Sets the normalized base URL before hydration without mutating reactive state. */
export function setPwaBaseUrl(rawBaseUrl: string): void {
	baseUrl = normalizeBaseUrl(rawBaseUrl);
}

function readPersistedOfflineState(): IPersistedOfflineState {
	try {
		const raw = window.localStorage.getItem(OFFLINE_STORAGE_KEY);
		if (!raw) {
			return { optIn: false };
		}
		const parsed = JSON.parse(raw) as Partial<IPersistedOfflineState>;
		return {
			optIn: parsed.optIn === true,
			buildId: typeof parsed.buildId === 'string' ? parsed.buildId : undefined,
			patchVersion: typeof parsed.patchVersion === 'string' ? parsed.patchVersion : undefined,
			downloadedAt: typeof parsed.downloadedAt === 'number' ? parsed.downloadedAt : undefined,
		};
	} catch {
		return { optIn: false };
	}
}

function writePersistedOfflineState(state: IPersistedOfflineState): void {
	try {
		window.localStorage.setItem(OFFLINE_STORAGE_KEY, JSON.stringify(state));
	} catch {
		/* ignore quota or privacy mode errors */
	}
}

function removePersistedOfflineState(): void {
	try {
		window.localStorage.removeItem(OFFLINE_STORAGE_KEY);
	} catch {
		/* ignore quota or privacy mode errors */
	}
}

function updateStandaloneStatus(): void {
	const mediaMatch = window.matchMedia('(display-mode: standalone)').matches;
	const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
	isStandalone.value = mediaMatch || iosStandalone;
}

function buildCacheResponseFromBlob(response: Response, blob: Blob): Response {
	const headers = new Headers(response.headers);
	headers.delete('content-encoding');
	headers.set('content-length', blob.size.toString());
	return new Response(blob, {
		status: response.status,
		statusText: response.statusText,
		headers,
	});
}

function sendMessageToWorker(worker: ServiceWorker, message: ISwMessageToWorker, timeoutMs = 5_000): Promise<ISwMessageFromWorker | undefined> {
	return new Promise((resolve) => {
		const channel = new MessageChannel();
		let settled = false;

		const timer = window.setTimeout(() => {
			if (!settled) {
				settled = true;
				resolve(undefined);
			}
		}, timeoutMs);

		channel.port1.onmessage = (event) => {
			if (!settled) {
				settled = true;
				window.clearTimeout(timer);
				resolve(event.data as ISwMessageFromWorker);
			}
		};

		try {
			worker.postMessage(message, [channel.port2]);
		} catch {
			if (!settled) {
				settled = true;
				window.clearTimeout(timer);
				resolve(undefined);
			}
		}
	});
}

function watchInstallingWorker(worker: ServiceWorker): void {
	worker.addEventListener('statechange', () => {
		if (worker.state === 'installed' && navigator.serviceWorker.controller) {
			updateAvailable.value = true;
			updateError.value = undefined;
		}
	});
}

async function queryActiveSwInfo(): Promise<ISwInfo | undefined> {
	const controller = navigator.serviceWorker.controller ?? registration?.active;
	if (!controller) {
		return undefined;
	}
	const reply = await sendMessageToWorker(controller, { type: 'GET_INFO' });
	if (reply?.type === 'INFO') {
		activeBuildId.value = reply.info.buildId;
		activePatchVersion.value = reply.info.patchVersion;
		return reply.info;
	}
	return undefined;
}

async function checkForUpdate(force = false): Promise<void> {
	if (!registration || !navigator.onLine) {
		return;
	}
	const now = Date.now();
	if (!force && now - lastUpdateCheckAt < UPDATE_CHECK_MIN_INTERVAL_MS) {
		return;
	}
	lastUpdateCheckAt = now;
	try {
		await registration.update();
		if (registration.waiting) {
			updateAvailable.value = true;
		}
	} catch {
		/* ignore transient network errors during update checks */
	}
}

async function loadOfflineManifest(): Promise<IOfflineManifest | undefined> {
	if (!import.meta.client || import.meta.dev) {
		return undefined;
	}
	try {
		const response = await fetch(`${baseUrl}${OFFLINE_MANIFEST_FILENAME}`);
		if (!response.ok) {
			return undefined;
		}
		const manifest = (await response.json()) as IOfflineManifest;
		offlineManifest.value = manifest;
		if (!activeBuildId.value) {
			activeBuildId.value = manifest.buildId;
		}
		if (!activePatchVersion.value) {
			activePatchVersion.value = manifest.patchVersion;
		}
		return manifest;
	} catch {
		return undefined;
	}
}

async function refreshStorageEstimate(): Promise<void> {
	if (!import.meta.client || !('storage' in navigator)) {
		return;
	}
	try {
		if (typeof navigator.storage.estimate === 'function') {
			const estimate = await navigator.storage.estimate();
			storageEstimate.value = {
				usage: estimate.usage,
				quota: estimate.quota,
			};
		}
		if (typeof navigator.storage.persisted === 'function') {
			isPersistentStorage.value = await navigator.storage.persisted();
		}
	} catch {
		/* ignore storage API errors */
	}
}

async function clearCachesDirectly(coreShellUrls: readonly string[], targetBuildId?: string): Promise<void> {
	if (!('caches' in window)) {
		return;
	}
	const keys = await caches.keys();
	const coreSet = new Set<string>(coreShellUrls);
	const targetAppShellCache = targetBuildId ? `${APP_SHELL_CACHE_PREFIX}${targetBuildId}` : undefined;
	const deletions: Promise<unknown>[] = [];

	for (const key of keys) {
		if (key.startsWith(CDN_IMAGES_CACHE_PREFIX)) {
			deletions.push(caches.delete(key));
		} else if (key.startsWith(APP_SHELL_CACHE_PREFIX) && (!targetAppShellCache || key === targetAppShellCache)) {
			if (coreSet.size === 0) {
				deletions.push(caches.delete(key));
			} else {
				const cache = await caches.open(key);
				const requests = await cache.keys();
				for (const req of requests) {
					if (!coreSet.has(new URL(req.url).pathname)) {
						deletions.push(cache.delete(req));
					}
				}
			}
		}
	}

	await Promise.all(deletions);
}

async function maybeAutoRefreshOfflineBundle(): Promise<void> {
	if (!import.meta.client || import.meta.dev || !navigator.onLine || !offlineOptIn.value || isDownloading.value || updateAvailable.value) {
		return;
	}
	const manifest = offlineManifest.value ?? (await loadOfflineManifest());
	if (!manifest) {
		return;
	}
	if (offlineDownloadedBuildId.value !== manifest.buildId) {
		await downloadOfflineBundle({ background: true });
	}
}

/** Triggers activation of the waiting service worker and reloads once it takes control. */
function applyUpdate(): void {
	if (!import.meta.client || isUpdating.value) {
		return;
	}

	if (!registration?.waiting) {
		if (externalUpdateActivated && !hasReloadedForUpdate) {
			isUpdating.value = true;
			hasReloadedForUpdate = true;
			window.location.reload();
		}
		return;
	}

	isUpdating.value = true;
	updateError.value = undefined;
	userRequestedUpdate = true;

	if (updateTimeoutId !== undefined) {
		window.clearTimeout(updateTimeoutId);
	}
	updateTimeoutId = window.setTimeout(() => {
		if (!hasReloadedForUpdate) {
			isUpdating.value = false;
			userRequestedUpdate = false;
			updateError.value = 'Update did not activate in time. Close other lolcalc tabs or reload the page manually.';
		}
	}, UPDATE_TIMEOUT_MS);

	const message: ISwMessageToWorker = { type: 'SKIP_WAITING' };
	registration.waiting.postMessage(message);
}

/** Downloads all local app assets and external CDN icons into the current versioned caches. */
async function downloadOfflineBundle(options?: { background?: boolean }): Promise<void> {
	if (!import.meta.client || import.meta.dev || isDownloading.value) {
		return;
	}
	if (!('caches' in window)) {
		downloadError.value = 'Cache storage is not available in this browser context.';
		return;
	}

	const isBackground = options?.background === true;
	isDownloading.value = true;
	isBackgroundRefreshing.value = isBackground;
	downloadError.value = undefined;
	failedUrls.value = [];

	const abortController = new AbortController();
	activeAbortController = abortController;

	offlineOptIn.value = true;
	writePersistedOfflineState({
		optIn: true,
		buildId: offlineDownloadedBuildId.value,
		patchVersion: offlineDownloadedPatch.value,
	});

	if (!isBackground && navigator.storage?.persist) {
		navigator.storage
			.persist()
			.then((persisted) => {
				isPersistentStorage.value = persisted;
			})
			.catch(() => {
				/* ignore persist denial */
			});
	}

	const run = (async () => {
		try {
			const manifest = await loadOfflineManifest();
			if (!manifest) {
				throw new Error('Could not load offline-manifest.json.');
			}

			const appShellCache = await caches.open(`${APP_SHELL_CACHE_PREFIX}${manifest.buildId}`);
			const cdnCache = await caches.open(`${CDN_IMAGES_CACHE_PREFIX}${manifest.patchVersion}`);

			const [existingLocalReqs, existingCdnReqs] = await Promise.all([appShellCache.keys(), cdnCache.keys()]);
			const existingLocalPaths = new Set<string>(existingLocalReqs.map((req) => new URL(req.url).pathname));
			const existingCdnUrls = new Set<string>(existingCdnReqs.map((req) => req.url));

			const allLocal = [...manifest.coreShell, ...manifest.localAssets];
			const missingLocal = allLocal.filter((url) => !existingLocalPaths.has(url));
			const missingCdn = manifest.cdnImages.filter((url) => !existingCdnUrls.has(url));

			const skipped = allLocal.length - missingLocal.length + (manifest.cdnImages.length - missingCdn.length);
			const total = allLocal.length + manifest.cdnImages.length;

			let completed = skipped;
			let failed = 0;
			let bytesDownloaded = 0;
			const failures: string[] = [];

			downloadProgress.value = {
				completed,
				total,
				skipped,
				failed,
				bytesDownloaded,
				phase: missingLocal.length > 0 ? 'local' : missingCdn.length > 0 ? 'cdn' : 'done',
			};

			async function runPool(queue: string[], phase: 'local' | 'cdn'): Promise<void> {
				if (!queue.length || abortController.signal.aborted) {
					return;
				}
				downloadProgress.value = { ...downloadProgress.value, phase };
				let nextIndex = 0;

				async function worker(): Promise<void> {
					while (nextIndex < queue.length && !abortController.signal.aborted) {
						const url = queue[nextIndex]!;
						nextIndex += 1;

						try {
							const response =
								phase === 'cdn'
									? await fetch(new Request(url, { mode: 'cors', credentials: 'omit', signal: abortController.signal }))
									: await fetch(url, {
											cache: url.includes('/_nuxt/') ? 'default' : 'reload',
											credentials: 'same-origin',
											signal: abortController.signal,
										});

							if (!response.ok || response.status !== 200 || (phase === 'cdn' && response.type === 'opaque')) {
								throw new Error(`HTTP ${response.status}`);
							}

							const blob = await response.blob();
							if (abortController.signal.aborted) {
								return;
							}

							const cacheResponse = buildCacheResponseFromBlob(response, blob);
							if (phase === 'cdn') {
								await cdnCache.put(url, cacheResponse);
							} else {
								await appShellCache.put(url, cacheResponse);
							}
							bytesDownloaded += blob.size;
						} catch (error) {
							if (abortController.signal.aborted) {
								return;
							}
							failed += 1;
							failures.push(url);
							void error;
						}

						completed += 1;
						downloadProgress.value = {
							completed,
							total,
							skipped,
							failed,
							bytesDownloaded,
							phase,
						};
					}
				}

				const workerCount = Math.min(DOWNLOAD_CONCURRENCY, queue.length);
				await Promise.all(Array.from({ length: workerCount }, () => worker()));
			}

			await runPool(missingLocal, 'local');
			await runPool(missingCdn, 'cdn');

			if (abortController.signal.aborted) {
				if (!offlineDownloadedBuildId.value) {
					offlineOptIn.value = false;
					removePersistedOfflineState();
				}
				downloadProgress.value = {
					completed,
					total,
					skipped,
					failed,
					bytesDownloaded,
					phase: 'cancelled',
				};
				return;
			}

			failedUrls.value = failures;
			if (failed === 0) {
				offlineDownloadedBuildId.value = manifest.buildId;
				offlineDownloadedPatch.value = manifest.patchVersion;
				writePersistedOfflineState({
					optIn: true,
					buildId: manifest.buildId,
					patchVersion: manifest.patchVersion,
					downloadedAt: Date.now(),
				});
				downloadProgress.value = {
					completed,
					total,
					skipped,
					failed: 0,
					bytesDownloaded,
					phase: 'done',
				};
			} else {
				downloadError.value = `${failed} ${failed === 1 ? 'file' : 'files'} failed to download. Retry to download the remaining files.`;
				downloadProgress.value = {
					completed,
					total,
					skipped,
					failed,
					bytesDownloaded,
					phase: 'error',
				};
			}
		} catch (error) {
			if (!abortController.signal.aborted) {
				downloadError.value = error instanceof Error ? error.message : 'Offline download failed.';
				downloadProgress.value = {
					...downloadProgress.value,
					phase: 'error',
				};
			} else if (!offlineDownloadedBuildId.value) {
				offlineOptIn.value = false;
				removePersistedOfflineState();
			}
		} finally {
			activeAbortController = undefined;
			activeDownloadPromise = undefined;
			isDownloading.value = false;
			isBackgroundRefreshing.value = false;
			await refreshStorageEstimate();
		}
	})();

	activeDownloadPromise = run;
	await run;
}

/** Aborts an in-progress offline bundle download. */
function cancelDownload(): void {
	activeAbortController?.abort();
}

/** Removes cached offline bundle assets and CDN images while keeping the core app shell available. */
async function clearOfflineData(): Promise<void> {
	if (!import.meta.client) {
		return;
	}
	cancelDownload();
	if (activeDownloadPromise) {
		await activeDownloadPromise.catch(() => undefined);
	}
	offlineOptIn.value = false;
	offlineDownloadedBuildId.value = undefined;
	offlineDownloadedPatch.value = undefined;
	downloadError.value = undefined;
	failedUrls.value = [];
	downloadProgress.value = {
		completed: 0,
		total: 0,
		skipped: 0,
		failed: 0,
		bytesDownloaded: 0,
		phase: 'idle',
	};
	removePersistedOfflineState();

	const activeWorker = navigator.serviceWorker?.controller ?? registration?.active;
	if (activeWorker) {
		const reply = await sendMessageToWorker(activeWorker, { type: 'CLEAR_CACHES', scope: 'offline-bundle' });
		if (reply?.type !== 'CACHES_CLEARED') {
			await clearCachesDirectly(offlineManifest.value?.coreShell ?? [], activeBuildId.value);
		}
	} else {
		await clearCachesDirectly(offlineManifest.value?.coreShell ?? [], activeBuildId.value);
	}

	await refreshStorageEstimate();
}

/** Opens the Chromium install prompt when available. */
async function promptInstall(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
	if (!deferredInstallPrompt) {
		return 'unavailable';
	}
	const promptEvent = deferredInstallPrompt;
	deferredInstallPrompt = undefined;
	canInstallPrompt.value = false;
	await promptEvent.prompt();
	const choice = await promptEvent.userChoice;
	return choice.outcome;
}

/** Uses native Web Share on touch devices when supported, falling back to clipboard copy. */
async function shareOrCopy(url: string, title: string): Promise<'shared' | 'copied' | 'failed'> {
	const isTouchDevice = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
	if (isTouchDevice && typeof navigator.share === 'function') {
		try {
			await navigator.share({ url, title });
			return 'shared';
		} catch {
			/* fall back to clipboard if share is unsupported or aborted */
		}
	}
	try {
		if (typeof navigator.clipboard?.writeText !== 'function') {
			return 'failed';
		}
		await navigator.clipboard.writeText(url);
		return 'copied';
	} catch {
		return 'failed';
	}
}

/** Initializes browser listeners, service worker registration, update checks, and offline auto-refresh. */
export function initPwa(): void {
	if (!import.meta.client || initialized) {
		return;
	}
	initialized = true;

	baseUrl = normalizeBaseUrl(useRuntimeConfig().app.baseURL);
	isOnline.value = navigator.onLine;
	isSwSupported.value = !import.meta.dev && 'serviceWorker' in navigator;

	const persisted = readPersistedOfflineState();
	offlineOptIn.value = persisted.optIn;
	offlineDownloadedBuildId.value = persisted.buildId;
	offlineDownloadedPatch.value = persisted.patchVersion;

	updateStandaloneStatus();
	const standaloneMedia = window.matchMedia('(display-mode: standalone)');
	standaloneMedia.addEventListener('change', updateStandaloneStatus);

	window.addEventListener('online', () => {
		isOnline.value = true;
		void checkForUpdate();
		void maybeAutoRefreshOfflineBundle();
	});
	window.addEventListener('offline', () => {
		isOnline.value = false;
	});

	window.addEventListener('beforeinstallprompt', (event) => {
		event.preventDefault();
		deferredInstallPrompt = event as IBeforeInstallPromptEvent;
		canInstallPrompt.value = true;
	});
	window.addEventListener('appinstalled', () => {
		deferredInstallPrompt = undefined;
		canInstallPrompt.value = false;
		isStandalone.value = true;
	});

	void refreshStorageEstimate();

	if (import.meta.dev || !('serviceWorker' in navigator)) {
		return;
	}

	navigator.serviceWorker.addEventListener('controllerchange', () => {
		if (userRequestedUpdate && !hasReloadedForUpdate) {
			hasReloadedForUpdate = true;
			if (updateTimeoutId !== undefined) {
				window.clearTimeout(updateTimeoutId);
			}
			window.location.reload();
			return;
		}
		if (updateAvailable.value) {
			externalUpdateActivated = true;
		}
	});

	window.addEventListener('focus', () => {
		void checkForUpdate();
	});
	document.addEventListener('visibilitychange', () => {
		if (!document.hidden) {
			void checkForUpdate();
		}
	});
	if (updateIntervalId === undefined) {
		updateIntervalId = window.setInterval(() => {
			void checkForUpdate();
		}, UPDATE_CHECK_PERIODIC_MS);
	}

	navigator.serviceWorker
		.register(`${baseUrl}sw.js`, { scope: baseUrl, updateViaCache: 'none' })
		.then(async (reg) => {
			registration = reg;
			if (reg.waiting) {
				updateAvailable.value = true;
			}
			if (reg.installing) {
				watchInstallingWorker(reg.installing);
			}
			reg.addEventListener('updatefound', () => {
				if (reg.installing) {
					watchInstallingWorker(reg.installing);
				}
			});

			await Promise.all([queryActiveSwInfo(), loadOfflineManifest()]);
			await maybeAutoRefreshOfflineBundle();
		})
		.catch((error) => {
			isSwSupported.value = false;
			console.warn('[pwa] service worker registration failed', error);
		});
}

export function usePwa() {
	return {
		isOnline,
		isSwSupported,
		isDevMode,
		isStandalone,
		canInstallPrompt,
		updateAvailable,
		isUpdating,
		updateError,
		activeBuildId,
		activePatchVersion,
		offlineManifest,
		offlineOptIn,
		isOfflineDownloaded,
		offlineDownloadedPatch,
		offlineDownloadedBuildId,
		isOfflineRefreshPending,
		isDownloading,
		isBackgroundRefreshing,
		downloadProgress,
		downloadError,
		failedUrls,
		storageEstimate,
		isPersistentStorage,
		checkForUpdate,
		applyUpdate,
		loadOfflineManifest,
		refreshStorageEstimate,
		downloadOfflineBundle,
		cancelDownload,
		clearOfflineData,
		promptInstall,
		shareOrCopy,
	};
}
