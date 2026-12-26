import { APP_SHELL_CACHE_PREFIX, CDN_IMAGES_CACHE_PREFIX, isCacheableCdnUrl, isLegacyOrAppCache, isValidImagePathname } from '../shared/pwa.ts';
import type { ISwInfo, ISwMessageFromWorker, ISwMessageToWorker } from '../shared/pwa.ts';

declare const self: ServiceWorkerGlobalScope;
declare const __PWA_BUILD_ID__: string;
declare const __PWA_APP_VERSION__: string;
declare const __PWA_PATCH_VERSION__: string;
declare const __PWA_BASE_URL__: string;
declare const __PWA_CORE_SHELL_URLS__: readonly string[];

const APP_SHELL_CACHE = `${APP_SHELL_CACHE_PREFIX}${__PWA_BUILD_ID__}`;
const CDN_IMAGES_CACHE = `${CDN_IMAGES_CACHE_PREFIX}${__PWA_PATCH_VERSION__}`;
const CORE_SHELL_SET = new Set<string>(__PWA_CORE_SHELL_URLS__);
const PRECACHE_CONCURRENCY = 8;

/** removes the redirected flag from responses so cached navigations work reliably offline. */
function stripRedirect(response: Response): Response {
	if (!response.redirected) {
		return response;
	}
	return new Response(response.body, {
		status: response.status,
		statusText: response.statusText,
		headers: response.headers,
	});
}

/** resolves an in-scope navigation pathname to its canonical precached HTML key. */
function resolveNavigationCacheUrl(pathname: string): string {
	const baseNoSlash = __PWA_BASE_URL__ === '/' ? '' : __PWA_BASE_URL__.slice(0, -1);
	const withoutBase = pathname === baseNoSlash ? '' : pathname.startsWith(__PWA_BASE_URL__) ? pathname.slice(__PWA_BASE_URL__.length) : pathname.replace(/^\/+/, '');
	const trimmed = withoutBase.replace(/^\/+|\/+$/g, '');
	if (!trimmed || trimmed === 'index.html') {
		return `${__PWA_BASE_URL__}index.html`;
	}
	if (trimmed.endsWith('.html')) {
		return `${__PWA_BASE_URL__}${trimmed}`;
	}
	return `${__PWA_BASE_URL__}${trimmed}/index.html`;
}

/** returns true when a pathname falls inside this app's configured baseURL scope. */
function isInScopePathname(pathname: string): boolean {
	if (__PWA_BASE_URL__ === '/') {
		return true;
	}
	return pathname === __PWA_BASE_URL__.slice(0, -1) || pathname.startsWith(__PWA_BASE_URL__);
}

/** slices a cached 200 response into a 206 Partial Content response for offline video playback. */
async function createRangeResponse(cachedResponse: Response, rangeHeader: string): Promise<Response> {
	const buffer = await cachedResponse.arrayBuffer();
	const total = buffer.byteLength;
	const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
	if (!match) {
		return new Response(null, {
			status: 416,
			headers: { 'Content-Range': `bytes */${total}` },
		});
	}

	const startRaw = match[1];
	const endRaw = match[2];
	if (!startRaw && !endRaw) {
		return new Response(null, {
			status: 416,
			headers: { 'Content-Range': `bytes */${total}` },
		});
	}
	let start: number;
	let end: number;

	if (!startRaw && endRaw) {
		const suffixLength = Number.parseInt(endRaw, 10);
		if (Number.isNaN(suffixLength) || suffixLength <= 0) {
			return new Response(null, {
				status: 416,
				headers: { 'Content-Range': `bytes */${total}` },
			});
		}
		start = Math.max(0, total - suffixLength);
		end = total - 1;
	} else {
		start = startRaw ? Number.parseInt(startRaw, 10) : 0;
		end = endRaw ? Number.parseInt(endRaw, 10) : total - 1;
	}

	if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || start >= total || end < start) {
		return new Response(null, {
			status: 416,
			headers: { 'Content-Range': `bytes */${total}` },
		});
	}

	const clampedEnd = Math.min(end, total - 1);
	const slice = buffer.slice(start, clampedEnd + 1);
	const headers = new Headers(cachedResponse.headers);
	headers.delete('content-encoding');
	headers.set('Accept-Ranges', 'bytes');
	headers.set('Content-Range', `bytes ${start}-${clampedEnd}/${total}`);
	headers.set('Content-Length', slice.byteLength.toString());

	return new Response(slice, {
		status: 206,
		statusText: 'Partial Content',
		headers,
	});
}

/** precaches all core app-shell URLs with bounded concurrency, failing install if any file fails. */
async function precacheCoreShell(): Promise<void> {
	const cache = await caches.open(APP_SHELL_CACHE);
	const queue = [...__PWA_CORE_SHELL_URLS__];
	let nextIndex = 0;

	async function worker(): Promise<void> {
		while (nextIndex < queue.length) {
			const url = queue[nextIndex]!;
			nextIndex += 1;

			const existing = await cache.match(url);
			if (existing) {
				continue;
			}

			const response = await fetch(url, {
				cache: url.includes('/_nuxt/') ? 'default' : 'reload',
			});
			if (!response.ok) {
				throw new Error(`Failed to precache ${url}: HTTP ${response.status}`);
			}
			await cache.put(url, stripRedirect(response));
		}
	}

	const workerCount = Math.min(PRECACHE_CONCURRENCY, queue.length);
	await Promise.all(Array.from({ length: workerCount }, () => worker()));
}

/** serves external CDN images cache-first using CORS mode to avoid opaque responses. */
async function handleCdnImage(url: URL, signal?: AbortSignal): Promise<Response> {
	const normalizedUrl = new URL(url.href);
	normalizedUrl.pathname = normalizedUrl.pathname.replace(/\/{2,}/g, '/');
	const href = normalizedUrl.href;

	const cache = await caches.open(CDN_IMAGES_CACHE);
	const cached = await cache.match(href);
	if (cached) {
		return cached;
	}

	const response = await fetch(new Request(href, { mode: 'cors', credentials: 'omit', signal }));
	if (response.ok && response.type !== 'opaque') {
		await cache.put(href, response.clone());
	}
	return response;
}

/** serves cached HTML navigations ignoring calculator query parameters, falling back cleanly offline. */
async function handleNavigation(request: Request, url: URL): Promise<Response> {
	const cache = await caches.open(APP_SHELL_CACHE);
	const canonicalUrl = resolveNavigationCacheUrl(url.pathname);
	const cached = await cache.match(canonicalUrl);
	if (cached) {
		return cached;
	}

	try {
		const response = await fetch(request);
		if (response.type === 'opaqueredirect') {
			return response;
		}
		const contentType = response.headers.get('content-type') ?? '';
		if (response.ok && contentType.includes('text/html')) {
			await cache.put(canonicalUrl, stripRedirect(response.clone()));
		}
		if (response.ok) {
			return response;
		}
	} catch {
		/* fall through to offline shell fallback */
	}

	const fallback200 = await cache.match(`${__PWA_BASE_URL__}200.html`);
	if (fallback200) {
		return fallback200;
	}
	const fallbackIndex = await cache.match(`${__PWA_BASE_URL__}index.html`);
	if (fallbackIndex) {
		return fallbackIndex;
	}
	return Response.error();
}

/** serves same-origin static assets cache-first, caching lazy chunks and guide media on demand. */
async function handleSameOriginAsset(request: Request, url: URL): Promise<Response> {
	const cache = await caches.open(APP_SHELL_CACHE);
	const cacheKey = url.pathname;
	const rangeHeader = request.headers.get('range');
	const cached = await cache.match(cacheKey);

	if (cached) {
		if (rangeHeader) {
			return createRangeResponse(cached, rangeHeader);
		}
		return cached;
	}

	if (rangeHeader) {
		return fetch(request);
	}

	const response = await fetch(request);
	if (response.ok && response.status === 200) {
		await cache.put(cacheKey, stripRedirect(response.clone()));
	}
	return response;
}

/** clears cached CDN images and either non-core offline bundle assets or all app-shell caches. */
async function clearCaches(scope: 'offline-bundle' | 'all'): Promise<void> {
	const keys = await caches.keys();
	const deletions: Promise<boolean>[] = [];

	for (const key of keys) {
		if (key.startsWith(CDN_IMAGES_CACHE_PREFIX)) {
			deletions.push(caches.delete(key));
		} else if (scope === 'all' && key.startsWith(APP_SHELL_CACHE_PREFIX)) {
			deletions.push(caches.delete(key));
		}
	}

	if (scope === 'offline-bundle') {
		const appShellCache = await caches.open(APP_SHELL_CACHE);
		const requests = await appShellCache.keys();
		for (const req of requests) {
			const pathname = new URL(req.url).pathname;
			if (!CORE_SHELL_SET.has(pathname)) {
				deletions.push(appShellCache.delete(req));
			}
		}
	}

	await Promise.all(deletions);
}

function getSwInfo(): ISwInfo {
	return {
		buildId: __PWA_BUILD_ID__,
		appVersion: __PWA_APP_VERSION__,
		patchVersion: __PWA_PATCH_VERSION__,
		baseUrl: __PWA_BASE_URL__,
		appShellCache: APP_SHELL_CACHE,
		cdnImagesCache: CDN_IMAGES_CACHE,
	};
}

self.addEventListener('install', (event) => {
	/* do not call skipWaiting() here so open tabs never mix mismatched hashed chunks. */
	event.waitUntil(precacheCoreShell());
});

self.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(keys.filter((key) => isLegacyOrAppCache(key) && key !== APP_SHELL_CACHE && key !== CDN_IMAGES_CACHE).map((key) => caches.delete(key)));
			await self.clients.claim();
		})(),
	);
});

self.addEventListener('message', (event) => {
	const data = event.data as ISwMessageToWorker | undefined;
	if (!data || typeof data !== 'object' || !('type' in data)) {
		return;
	}

	const replyPort = event.ports[0];

	if (data.type === 'SKIP_WAITING') {
		void self.skipWaiting();
		return;
	}

	if (data.type === 'GET_INFO') {
		const message: ISwMessageFromWorker = { type: 'INFO', info: getSwInfo() };
		replyPort?.postMessage(message);
		return;
	}

	if (data.type === 'CLEAR_CACHES') {
		event.waitUntil(
			(async () => {
				await clearCaches(data.scope);
				const message: ISwMessageFromWorker = { type: 'CACHES_CLEARED' };
				replyPort?.postMessage(message);
			})(),
		);
	}
});

self.addEventListener('fetch', (event) => {
	if (event.request.method !== 'GET') {
		return;
	}

	let url: URL;
	try {
		url = new URL(event.request.url);
	} catch {
		return;
	}

	if (url.protocol !== 'https:' && url.protocol !== 'http:') {
		return;
	}

	if (isCacheableCdnUrl(url) && isValidImagePathname(url.pathname)) {
		event.respondWith(handleCdnImage(url, event.request.signal));
		return;
	}

	if (url.origin !== self.location.origin || !isInScopePathname(url.pathname)) {
		return;
	}

	if (url.pathname === `${__PWA_BASE_URL__}report-issue`) {
		return;
	}

	if (event.request.mode === 'navigate') {
		event.respondWith(handleNavigation(event.request, url));
		return;
	}

	if (url.pathname === `${__PWA_BASE_URL__}sw.js`) {
		return;
	}

	event.respondWith(handleSameOriginAsset(event.request, url));
});
