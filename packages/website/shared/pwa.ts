export const APP_SHELL_CACHE_PREFIX = 'app-shell-';
export const CDN_IMAGES_CACHE_PREFIX = 'cdn-images-';
export const OFFLINE_MANIFEST_FILENAME = 'offline-manifest.json';
export const WEB_MANIFEST_FILENAME = 'manifest.webmanifest';
/** tailwind `mauve-950` */
export const PWA_THEME_COLOR = '#0c090c';
export const CDN_HOSTS = ['ddragon.leagueoflegends.com', 'raw.communitydragon.org', 'wiki.leagueoflegends.com'] as const;

export interface IOfflineManifest {
	buildId: string;
	appVersion: string;
	patchVersion: string;
	baseUrl: string;
	coreShell: string[];
	localAssets: string[];
	cdnImages: string[];
	estimatedSizes: {
		coreShellBytes: number;
		localAssetsBytes: number;
	};
}

export interface ISwInfo {
	buildId: string;
	appVersion: string;
	patchVersion: string;
	baseUrl: string;
	appShellCache: string;
	cdnImagesCache: string;
}

export type ISwMessageToWorker =
	| { type: 'SKIP_WAITING' }
	| { type: 'GET_INFO' }
	| {
			type: 'CLEAR_CACHES';
			scope: 'offline-bundle' | 'all';
	  };

export type ISwMessageFromWorker = { type: 'INFO'; info: ISwInfo } | { type: 'CACHES_CLEARED' };

const IMAGE_EXTENSION_RE = /\.(?:png|webp|svg|jpe?g|gif|avif)$/i;

/** ensures baseUrl always starts and ends with a single forward slash. */
export function normalizeBaseUrl(baseUrl: string): string {
	let normalized = baseUrl.trim();
	if (!normalized || normalized === '/') {
		return '/';
	}
	if (!normalized.startsWith('/')) {
		normalized = `/${normalized}`;
	}
	if (!normalized.endsWith('/')) {
		normalized = `${normalized}/`;
	}
	return normalized;
}

/** returns true only for cacheable external League CDN asset URLs (excluding wiki articles). */
export function isCacheableCdnUrl(url: URL): boolean {
	if (url.protocol !== 'https:') {
		return false;
	}
	if (url.hostname === 'ddragon.leagueoflegends.com') {
		return url.pathname.startsWith('/cdn/');
	}
	if (url.hostname === 'raw.communitydragon.org') {
		return true;
	}
	if (url.hostname === 'wiki.leagueoflegends.com') {
		return url.pathname.startsWith('/en-us/images/');
	}
	return false;
}

/** returns true if a URL pathname ends with a supported raster or vector image extension. */
export function isValidImagePathname(pathname: string): boolean {
	return IMAGE_EXTENSION_RE.test(pathname);
}

/** returns true for versioned caches owned by this service worker or the legacy monthly CDN cache. */
export function isLegacyOrAppCache(cacheName: string): boolean {
	return cacheName.startsWith(APP_SHELL_CACHE_PREFIX) || cacheName.startsWith(CDN_IMAGES_CACHE_PREFIX);
}
