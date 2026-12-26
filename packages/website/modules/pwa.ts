import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { CUSTOM_EFFECT_IMAGES } from '@lolcalc/shared/effect.ts';
import { addDevServerHandler, defineNuxtModule } from '@nuxt/kit';
import { build as esbuild } from 'esbuild';
import { defineEventHandler, setHeader } from 'h3';
import { isCacheableCdnUrl, isValidImagePathname, normalizeBaseUrl, OFFLINE_MANIFEST_FILENAME, PWA_THEME_COLOR, WEB_MANIFEST_FILENAME } from '../shared/pwa.ts';
import type { IOfflineManifest } from '../shared/pwa.ts';

const EXCLUDED_PUBLIC_FILES = new Set(['sw.js', '.nojekyll', 'robots.txt', 'riot.txt', 'og_image.jpg', 'fonts/OFL.txt']);

const CORE_PUBLIC_ASSETS = new Set(['favicon.png', 'favicon_dark.png', 'logo_dark.webp', 'logo_light.webp', 'asasinmode.webp', 'pwa-192.png', 'pwa-512.png', 'pwa-maskable-512.png', 'apple-touch-icon.png']);

/* Kept in sync with STAT_ICON in packages/data/src/index.ts. */
const STAT_ICON_NAMES = [
	'onhit',
	'scalead',
	'scaleah',
	'scalecooldown',
	'scaleap',
	'scaleapen',
	'scalearmor',
	'scaleas',
	'scalecrit',
	'scalecritmult',
	'scalehealshield',
	'scalehealth',
	'scalehpregen',
	'scalelevel',
	'scalels',
	'scalemana',
	'scalemanaregen',
	'scalempen',
	'scalemr',
	'scalems',
	'scalerange',
	'scalesv',
	'scaletenacity',
] as const;

const STAT_ICON_NAME_SET = new Set<string>(STAT_ICON_NAMES);

/* Kept in sync with replaceGameIcons(replaced, 'challenges') in CalculatorScoreboardItem.vue. */
const CHALLENGES_GAME_ICON_SET = new Set<string>(['tokengold']);

/* Kept in sync with championGameIcons in packages/core/src/misc.ts. */
const CHAMPION_GAME_ICON_MAP = new Map<string, string>([
	['asolstackicon', 'asolstackicon'],
	['kindredpassiveicon', 'kindredpassiveicon'],
	['nasusstackicon', 'nasusstackicon'],
	['sennascalingicon', 'sennascalingicon'],
	['shyvana', 'shyvana'],
	['smolder', 'smolder'],
	['threshscalingicon', 'threshscalingicon'],
	['lockestackicon', 'lockescalingicon'],
]);

const NUXT_PREFETCH_TEMPLATE_RE = /<template\b[^>]*\bdata-nuxt-prefetch\b[^>]*>[\s\S]*?<\/template>/gi;
const HTML_ASSET_ATTR_RE = /(?:href|src)="([^"]*?_nuxt\/[^"?#]+\.(?:js|css))"/gi;
const IMPORTMAP_URL_RE = /"([^"]*?_nuxt\/[^"?#]+\.js)"/gi;
const BUILT_CDN_URL_RE = /https:\/\/(?:ddragon\.leagueoflegends\.com|raw\.communitydragon\.org|wiki\.leagueoflegends\.com)(?:\$\{[^}]+\}|[^"'`\s)<>\\])+/g;
const BUILT_REL_ASSET_RE = /['"`]((?:game|plugins)\/[a-zA-Z0-9_./-]+\.(?:png|webp|svg|jpe?g|gif|avif))['"`]/g;
const GAME_ICON_TOKEN_RE = /%i:(\w+)%/g;
const DISALLOWED_URL_CHARS_RE = /[$%{}()'"`\\\s]/;

interface IChampionListJson {
	version: string;
	data: Record<string, { image: string }>;
}

interface IChampionAbilityVariantJson {
	image?: string | string[];
}

interface IChampionDetailJson {
	abilities: Record<string, { variants: IChampionAbilityVariantJson[] }>;
}

interface IItemListJson {
	data: Record<string, { image: string }>;
}

interface IRuneListJson {
	data: {
		paths: Record<string, { name: string; icon: string; slots: Record<string, { icon: string }>[] }>;
		shards: Record<string, Record<string, { icon: string }>>;
	};
}

interface IEffectListJson {
	data: Record<string, { image?: string }>;
}

interface IMiscJson {
	data: {
		roleQuests: Record<string, unknown>;
	};
}

function toPosix(filePath: string): string {
	return filePath.split(path.sep).join('/');
}

async function listFilesRecursive(dir: string, rootDir = dir): Promise<string[]> {
	const entries = await fs.readdir(dir, { withFileTypes: true });
	const results: string[] = [];

	for (const entry of entries) {
		const fullPath = path.join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...(await listFilesRecursive(fullPath, rootDir)));
		} else if (entry.isFile()) {
			results.push(toPosix(path.relative(rootDir, fullPath)));
		}
	}

	return results;
}

function stripBaseUrl(rawUrl: string, baseUrl: string): string {
	if (rawUrl.startsWith(baseUrl)) {
		return rawUrl.slice(baseUrl.length);
	}
	return rawUrl.replace(/^\/+/, '');
}

function isExcludedPublicFile(relPath: string): boolean {
	return EXCLUDED_PUBLIC_FILES.has(relPath) || relPath === OFFLINE_MANIFEST_FILENAME || relPath.endsWith('.gz') || relPath.endsWith('.br');
}

function addValidCdnUrl(target: Set<string>, rawUrl: string): void {
	if (!rawUrl || DISALLOWED_URL_CHARS_RE.test(rawUrl)) {
		return;
	}
	let parsed: URL;
	try {
		parsed = new URL(rawUrl);
	} catch {
		return;
	}
	if (!isCacheableCdnUrl(parsed) || !isValidImagePathname(parsed.pathname)) {
		return;
	}
	target.add(parsed.href);
}

function collectSpriteSheets(value: unknown, vMinor: string, target: Set<string>): void {
	if (!value || typeof value !== 'object') {
		return;
	}
	if (Array.isArray(value)) {
		for (const item of value) {
			collectSpriteSheets(item, vMinor, target);
		}
		return;
	}
	for (const [key, entry] of Object.entries(value)) {
		if (key === 'spriteSheet' && typeof entry === 'string') {
			addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${entry}`);
		} else {
			collectSpriteSheets(entry, vMinor, target);
		}
	}
}

async function readJsonFile<T>(filePath: string): Promise<T> {
	const raw = await fs.readFile(filePath, 'utf8');
	return JSON.parse(raw) as T;
}

async function collectDeterministicCdnUrls(dataFilesDir: string, vSemver: string, vMinor: string, target: Set<string>): Promise<void> {
	const [championList, itemList, runeList, effectList, uiData, miscData] = await Promise.all([
		readJsonFile<IChampionListJson>(path.join(dataFilesDir, 'champion.json')),
		readJsonFile<IItemListJson>(path.join(dataFilesDir, 'item.json')),
		readJsonFile<IRuneListJson>(path.join(dataFilesDir, 'rune.json')),
		readJsonFile<IEffectListJson>(path.join(dataFilesDir, 'effect.json')),
		readJsonFile<unknown>(path.join(dataFilesDir, 'ui.json')),
		readJsonFile<IMiscJson>(path.join(dataFilesDir, 'misc.json')),
	]);

	for (const [championId, champion] of Object.entries(championList.data)) {
		const url = championId === 'TargetDummy' ? `https://raw.communitydragon.org/${vMinor}/game/${champion.image}` : `https://ddragon.leagueoflegends.com/cdn/${vSemver}/img/champion/${champion.image}`;
		addValidCdnUrl(target, url);
	}

	const championDetailDir = path.join(dataFilesDir, 'champion');
	const championFiles = (await fs.readdir(championDetailDir)).filter((name) => name.endsWith('.json'));
	for (const fileName of championFiles) {
		const championId = fileName.slice(0, -'.json'.length);
		const detail = await readJsonFile<IChampionDetailJson>(path.join(championDetailDir, fileName));
		for (const ability of Object.values(detail.abilities)) {
			for (const variant of ability.variants) {
				if (!variant.image) {
					continue;
				}
				const images = Array.isArray(variant.image) ? variant.image : [variant.image];
				for (const rawImage of images) {
					if (championId === 'TargetDummy') {
						addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${rawImage.replace('%s1', 'order').replace('%s2', 'blue')}`);
						addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${rawImage.replace('%s1', 'chaos').replace('%s2', 'red')}`);
					} else {
						addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${rawImage}`);
					}
				}
			}
		}
	}

	for (const item of Object.values(itemList.data)) {
		addValidCdnUrl(target, `https://ddragon.leagueoflegends.com/cdn/${vSemver}/img/item/${item.image}`);
	}

	for (const runePath of Object.values(runeList.data.paths)) {
		const lowerName = runePath.name.toLowerCase();
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${runePath.icon}`);
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-fe-lol-collections/global/default/perks/images/${lowerName}/${lowerName}_icon.svg`);
		for (const slot of runePath.slots) {
			for (const rune of Object.values(slot)) {
				addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${rune.icon}`);
			}
		}
	}

	for (const shardGroup of Object.values(runeList.data.shards)) {
		for (const shard of Object.values(shardGroup)) {
			addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${shard.icon}`);
		}
	}

	for (const effect of Object.values(effectList.data)) {
		if (effect.image) {
			addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/${effect.image}`);
		}
	}

	for (const entry of Object.values(CUSTOM_EFFECT_IMAGES)) {
		if (!entry) {
			continue;
		}
		const [imgPath] = entry;
		const resolved = imgPath.startsWith('http') ? imgPath : `https://raw.communitydragon.org/${vMinor}/${imgPath}`;
		addValidCdnUrl(target, resolved);
	}

	collectSpriteSheets(uiData, vMinor, target);

	for (const role of Object.keys(miscData.data.roleQuests)) {
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/assets/ux/lol/rolequest_icon${role}_complete.png`);
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/game/assets/ux/lol/rolequest_icon${role}32.png`);
	}

	/* Role filter SVGs rendered dynamically in LolChampSelect.vue. */
	for (const roleIcon of ['top', 'jungle', 'middle', 'bottom', 'utility']) {
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-fe-lol-static-assets/global/default/svg/position-${roleIcon}-light.svg`);
	}

	for (const iconName of STAT_ICON_NAMES) {
		addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/statsicon/${iconName}.png`);
	}

	addValidCdnUrl(target, 'https://wiki.leagueoflegends.com/en-us/images/Slow_immune_icon.png');
	addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/tft/goldcoinslarge.png`);
	addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/gameplay/cooldown.png`);
	addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-fe-lol-champ-select/global/default/images/perks/rune-recommender-icon.png`);

	const jsonFiles = (await listFilesRecursive(dataFilesDir)).filter((relPath) => relPath.endsWith('.json'));
	for (const relPath of jsonFiles) {
		const raw = await fs.readFile(path.join(dataFilesDir, relPath), 'utf8');
		if (!raw.includes('%i:')) {
			continue;
		}
		for (const match of raw.matchAll(GAME_ICON_TOKEN_RE)) {
			const token = match[1]?.toLowerCase();
			if (!token) {
				continue;
			}
			const championIconName = CHAMPION_GAME_ICON_MAP.get(token);
			const folder = STAT_ICON_NAME_SET.has(token) ? 'statsicon' : CHALLENGES_GAME_ICON_SET.has(token) ? 'challenges' : championIconName !== undefined ? 'champion' : 'gameplay';
			addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/plugins/rcp-be-lol-game-data/global/default/assets/ux/fonts/texticons/lol/${folder}/${championIconName ?? token}.png`);
		}
	}
}

async function scanBuiltFilesForCdnUrls(publicDir: string, allFiles: string[], vSemver: string, vMinor: string, target: Set<string>): Promise<void> {
	const scannableFiles = allFiles.filter((relPath) => /\.(?:js|css|html)$/i.test(relPath) && relPath !== 'sw.js');

	for (const relPath of scannableFiles) {
		const content = await fs.readFile(path.join(publicDir, relPath), 'utf8');

		for (const match of content.matchAll(BUILT_CDN_URL_RE)) {
			let candidate = match[0];
			candidate = candidate.replace(/^https:\/\/raw\.communitydragon\.org\/\$\{[^}]+\}\//, `https://raw.communitydragon.org/${vMinor}/`);
			candidate = candidate.replace(/^https:\/\/ddragon\.leagueoflegends\.com\/cdn\/\$\{[^}]+\}\//, `https://ddragon.leagueoflegends.com/cdn/${vSemver}/`);
			addValidCdnUrl(target, candidate);
		}

		for (const match of content.matchAll(BUILT_REL_ASSET_RE)) {
			if (match[1]) {
				addValidCdnUrl(target, `https://raw.communitydragon.org/${vMinor}/${match[1]}`);
			}
		}
	}
}

async function computeBuildId(publicDir: string, allFiles: string[], swEntryPath: string, sharedPwaPath: string, appVersion: string, patchVersion: string, baseUrl: string): Promise<string> {
	const hash = createHash('sha256');
	hash.update(`appVersion=${appVersion}\npatchVersion=${patchVersion}\nbaseUrl=${baseUrl}\n`);
	hash.update(await fs.readFile(swEntryPath));
	hash.update(await fs.readFile(sharedPwaPath));

	const hashedFiles = allFiles.filter((relPath) => relPath !== 'sw.js' && relPath !== OFFLINE_MANIFEST_FILENAME && !relPath.endsWith('.gz') && !relPath.endsWith('.br')).sort();

	for (const relPath of hashedFiles) {
		const content = await fs.readFile(path.join(publicDir, relPath));
		const fileDigest = createHash('sha256').update(content).digest('hex');
		hash.update(`${relPath}:${fileDigest}\n`);
	}

	return `${appVersion}-${patchVersion}-${hash.digest('hex').slice(0, 10)}`;
}

function buildWebManifest(baseUrl: string) {
	return {
		id: baseUrl,
		name: 'lolcalc - League of Legends Damage Calculator',
		short_name: 'lolcalc',
		description: 'Accurate champion stats calculation, damage and build comparison and game data browsing for League of Legends.',
		start_url: baseUrl,
		scope: baseUrl,
		display: 'standalone',
		background_color: PWA_THEME_COLOR,
		theme_color: PWA_THEME_COLOR,
		launch_handler: {
			client_mode: 'focus-existing',
		},
		icons: [
			{
				src: `${baseUrl}pwa-192.png`,
				sizes: '192x192',
				type: 'image/png',
				purpose: 'any',
			},
			{
				src: `${baseUrl}pwa-512.png`,
				sizes: '512x512',
				type: 'image/png',
				purpose: 'any',
			},
			{
				src: `${baseUrl}pwa-maskable-512.png`,
				sizes: '512x512',
				type: 'image/png',
				purpose: 'maskable',
			},
		],
	};
}

export default defineNuxtModule({
	meta: {
		name: 'lolcalc-pwa',
	},
	async setup(_options, nuxt) {
		const rootDir = path.resolve(nuxt.options.rootDir);
		const dataFilesDir = path.resolve(rootDir, '../data/files');
		const swEntryPath = path.resolve(rootDir, 'pwa/sw.ts');
		const sharedPwaPath = path.resolve(rootDir, 'shared/pwa.ts');

		const websitePkg = await readJsonFile<{ version: string }>(path.resolve(rootDir, 'package.json'));
		const championMeta = await readJsonFile<IChampionListJson>(path.join(dataFilesDir, 'champion.json'));
		const appVersion = `v${websitePkg.version}`;
		const patchVersion = championMeta.version;
		const vMinor = patchVersion.slice(0, patchVersion.lastIndexOf('.'));
		const baseUrl = normalizeBaseUrl(nuxt.options.app.baseURL);
		const webManifestJson = JSON.stringify(buildWebManifest(baseUrl), null, '\t');

		if (nuxt.options.dev) {
			addDevServerHandler({
				route: `${baseUrl}${WEB_MANIFEST_FILENAME}`,
				handler: defineEventHandler((event) => {
					setHeader(event, 'content-type', 'application/manifest+json; charset=utf-8');
					return webManifestJson;
				}),
			});
			return;
		}

		nuxt.hook('nitro:init', (nitro) => {
			nitro.hooks.hook('prerender:routes', (routes) => {
				routes.add('/pwa');
			});
		});

		nuxt.hook('nitro:build:public-assets', async (nitro) => {
			const publicDir = nitro.options.output.publicDir;

			await fs.writeFile(path.join(publicDir, WEB_MANIFEST_FILENAME), webManifestJson, 'utf8');

			const allFiles = (await listFilesRecursive(publicDir)).sort();
			const allFilesSet = new Set(allFiles);
			const htmlFiles = allFiles.filter((relPath) => relPath.endsWith('.html'));

			const coreShellRelSet = new Set<string>([WEB_MANIFEST_FILENAME, OFFLINE_MANIFEST_FILENAME]);
			for (const relPath of htmlFiles) {
				coreShellRelSet.add(relPath);
				const htmlContent = await fs.readFile(path.join(publicDir, relPath), 'utf8');
				const coreHtmlContent = htmlContent.replace(NUXT_PREFETCH_TEMPLATE_RE, '');
				for (const match of coreHtmlContent.matchAll(HTML_ASSET_ATTR_RE)) {
					if (match[1]) {
						const assetRel = stripBaseUrl(match[1], baseUrl);
						if (allFilesSet.has(assetRel)) {
							coreShellRelSet.add(assetRel);
						}
					}
				}
				for (const match of htmlContent.matchAll(IMPORTMAP_URL_RE)) {
					if (match[1]) {
						const assetRel = stripBaseUrl(match[1], baseUrl);
						if (allFilesSet.has(assetRel)) {
							coreShellRelSet.add(assetRel);
						}
					}
				}
			}

			for (const relPath of allFiles) {
				if (isExcludedPublicFile(relPath)) {
					continue;
				}
				if (relPath.endsWith('_payload.json') || (relPath.startsWith('_nuxt/builds/') && relPath.endsWith('.json')) || (relPath.startsWith('fonts/') && relPath.endsWith('.woff2')) || CORE_PUBLIC_ASSETS.has(relPath)) {
					coreShellRelSet.add(relPath);
				}
			}

			const localAssetsRelSet = new Set<string>();
			for (const relPath of allFiles) {
				if (isExcludedPublicFile(relPath) || coreShellRelSet.has(relPath)) {
					continue;
				}
				localAssetsRelSet.add(relPath);
			}

			const coreShellRel = [...coreShellRelSet].sort();
			const localAssetsRel = [...localAssetsRelSet].sort();

			let coreShellBytes = 0;
			for (const relPath of coreShellRel) {
				if (relPath === OFFLINE_MANIFEST_FILENAME) {
					continue;
				}
				coreShellBytes += (await fs.stat(path.join(publicDir, relPath))).size;
			}

			let localAssetsBytes = 0;
			for (const relPath of localAssetsRel) {
				localAssetsBytes += (await fs.stat(path.join(publicDir, relPath))).size;
			}

			const cdnImagesSet = new Set<string>();
			await collectDeterministicCdnUrls(dataFilesDir, patchVersion, vMinor, cdnImagesSet);
			await scanBuiltFilesForCdnUrls(publicDir, allFiles, patchVersion, vMinor, cdnImagesSet);

			const buildId = await computeBuildId(publicDir, allFiles, swEntryPath, sharedPwaPath, appVersion, patchVersion, baseUrl);
			const coreShell = coreShellRel.map((relPath) => `${baseUrl}${relPath}`);
			const localAssets = localAssetsRel.map((relPath) => `${baseUrl}${relPath}`);
			const cdnImages = [...cdnImagesSet].sort();

			const offlineManifest: IOfflineManifest = {
				buildId,
				appVersion,
				patchVersion,
				baseUrl,
				coreShell,
				localAssets,
				cdnImages,
				estimatedSizes: {
					coreShellBytes,
					localAssetsBytes,
				},
			};

			const initialManifestJson = JSON.stringify(offlineManifest);
			offlineManifest.estimatedSizes.coreShellBytes = coreShellBytes + Buffer.byteLength(initialManifestJson, 'utf8');
			const finalManifestJson = JSON.stringify(offlineManifest);
			await fs.writeFile(path.join(publicDir, OFFLINE_MANIFEST_FILENAME), finalManifestJson, 'utf8');

			await esbuild({
				entryPoints: [swEntryPath],
				outfile: path.join(publicDir, 'sw.js'),
				bundle: true,
				format: 'iife',
				target: 'es2022',
				minify: true,
				define: {
					__PWA_BUILD_ID__: JSON.stringify(buildId),
					__PWA_APP_VERSION__: JSON.stringify(appVersion),
					__PWA_PATCH_VERSION__: JSON.stringify(patchVersion),
					__PWA_BASE_URL__: JSON.stringify(baseUrl),
					__PWA_CORE_SHELL_URLS__: JSON.stringify(coreShell),
				},
			});
		});
	},
});
