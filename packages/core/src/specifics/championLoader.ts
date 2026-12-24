import { CHAMPIONS } from '@lolcalc/data';
import type { IChampionId } from '@lolcalc/data/types';
import type { Ref } from 'vue';
import { ref } from 'vue';
import type { IChampionSpecific, IChampionSpecificStrict, TChampionSpecifics } from './champion.ts';

export const IMPLEMENTED_CHAMPION_IDS: IChampionId[] = [
	'Chogath',
	'Vladimir',
	'Zeri',
	'Amumu',
	'Lucian',
	'Vi',
	'Ekko',
	'Jinx',
	'Caitlyn',
	'Ambessa',
	'Kaisa',
	'Heimerdinger',
	'Viktor',
	'Singed',
	'Warwick',
	'Mel',
	'Jayce',
	'Akali',
	'Orianna',
	'Syndra',
	'Ezreal',
	'Shen',
	'Ivern',
	'Draven',
	'Neeko',
	'Corki',
	'Lulu',
	'Fiora',
	'Malzahar',
	'Varus',
	'Jhin',
];
IMPLEMENTED_CHAMPION_IDS.sort((a, b) => CHAMPIONS[a].name.localeCompare(CHAMPIONS[b].name));

interface IHotChampionLoaderState {
	championSpecificCache: Map<IChampionId, Promise<IChampionSpecific<any> | undefined>>;
	loadedChampionSpecificCache: Map<IChampionId, IChampionSpecific<any> | undefined>;
	loadedChampionSpecificVersion: Ref<number>;
	staleChampionSpecifics: Set<IChampionId>;
	viteChampionModuleSources: Map<string, string>;
	initialized: boolean;
}

// @ts-ignore Vite HMR context (typed by vite/client in website, absent in root Node tsconfig)
const hot = import.meta.hot as { data: { championLoaderState?: IHotChampionLoaderState } } | undefined;
const hotState: IHotChampionLoaderState | undefined = hot
	? (hot.data.championLoaderState ??= {
			championSpecificCache: new Map(),
			loadedChampionSpecificCache: new Map(),
			loadedChampionSpecificVersion: ref(0),
			staleChampionSpecifics: new Set(),
			viteChampionModuleSources: new Map(),
			initialized: false,
		})
	: undefined;

const championSpecificCache = hotState?.championSpecificCache ?? new Map<IChampionId, Promise<IChampionSpecific<any> | undefined>>();
const loadedChampionSpecificCache = hotState?.loadedChampionSpecificCache ?? new Map<IChampionId, IChampionSpecific<any> | undefined>();
const loadedChampionSpecificVersion = hotState?.loadedChampionSpecificVersion ?? ref(0);
const staleChampionSpecifics = hotState?.staleChampionSpecifics;

/* In Vite/browser builds, exclude non-champion helpers so Rolldown splits every champion specific cleanly. In Node.js, `import.meta.env` is undefined and falls back to native dynamic `import()`. */
const viteChampionModules: Record<string, () => Promise<{ default?: IChampionSpecific<any> }>> | undefined = (import.meta as { env?: unknown }).env
	? // @ts-ignore Vite build-time glob macro (typed by vite/client in website, absent in root Node tsconfig)
		import.meta.glob<{ default?: IChampionSpecific<any> }>(['./champion/*.ts', '!./champion/index.ts', '!./champion/shared.ts'])
	: undefined;

function syncHmrChampionModules(state: IHotChampionLoaderState, modules: Record<string, () => Promise<{ default?: IChampionSpecific<any> }>>): void {
	if (!state.initialized) {
		for (const [modulePath, loader] of Object.entries(modules)) {
			state.viteChampionModuleSources.set(modulePath, loader.toString());
		}
		state.initialized = true;
		return;
	}

	for (const [modulePath, loader] of Object.entries(modules)) {
		const source = loader.toString();
		const prevSource = state.viteChampionModuleSources.get(modulePath);
		state.viteChampionModuleSources.set(modulePath, source);
		if (prevSource !== source) {
			const id = modulePath.slice('./champion/'.length, -'.ts'.length) as IChampionId;
			state.championSpecificCache.delete(id);
			if (state.loadedChampionSpecificCache.has(id)) {
				state.staleChampionSpecifics.add(id);
			}
		}
	}

	for (const prevPath of state.viteChampionModuleSources.keys()) {
		if (!(prevPath in modules)) {
			state.viteChampionModuleSources.delete(prevPath);
			const id = prevPath.slice('./champion/'.length, -'.ts'.length) as IChampionId;
			state.championSpecificCache.delete(id);
			state.staleChampionSpecifics.delete(id);
			if (state.loadedChampionSpecificCache.delete(id)) {
				state.loadedChampionSpecificVersion.value += 1;
			}
		}
	}
}

if (hotState && viteChampionModules) {
	syncHmrChampionModules(hotState, viteChampionModules);
}

function storeLoadedChampionSpecific(id: IChampionId, specific: IChampionSpecific<any> | undefined): void {
	const wasStale = staleChampionSpecifics?.delete(id) ?? false;
	if (wasStale || !loadedChampionSpecificCache.has(id) || loadedChampionSpecificCache.get(id) !== specific) {
		loadedChampionSpecificCache.set(id, specific);
		loadedChampionSpecificVersion.value += 1;
	}
}

export function registerLoadedChampionSpecifics(specifics: Partial<Record<IChampionId, IChampionSpecific<any>>>): void {
	let changed = false;
	for (const id in specifics) {
		const championId = id as IChampionId;
		const specific = specifics[championId];
		if (specific) {
			const wasStale = staleChampionSpecifics?.delete(championId) ?? false;
			if (wasStale || !loadedChampionSpecificCache.has(championId) || loadedChampionSpecificCache.get(championId) !== specific) {
				loadedChampionSpecificCache.set(championId, specific);
				changed = true;
			}
			if (wasStale || !championSpecificCache.has(championId)) {
				championSpecificCache.set(championId, Promise.resolve(specific));
			}
		}
	}
	if (changed) {
		loadedChampionSpecificVersion.value += 1;
	}
}

export function hasLoadedChampionSpecific(id: IChampionId | (string & {})): boolean {
	if (loadedChampionSpecificCache.has(id as IChampionId) && !staleChampionSpecifics?.has(id as IChampionId)) {
		return true;
	}
	void loadedChampionSpecificVersion.value;
	return false;
}

type TLookupOr<Obj, K, Fallback> = K extends keyof Obj ? Obj[K] : Fallback;
type TChampionSpecificResult<Id extends IChampionId> = [IChampionId] extends [Id] ? IChampionSpecificStrict<Id> : TLookupOr<TChampionSpecifics, Id, IChampionSpecificStrict<Id>>;

export function getLoadedChampionSpecific<Id extends IChampionId>(id: Id): TChampionSpecificResult<Id> | undefined;
export function getLoadedChampionSpecific(id: string): IChampionSpecificStrict<IChampionId> | undefined;
export function getLoadedChampionSpecific(id: IChampionId | (string & {})): IChampionSpecific<any> | undefined {
	if (staleChampionSpecifics?.has(id as IChampionId)) {
		void loadedChampionSpecificVersion.value;
	}
	const cached = loadedChampionSpecificCache.get(id as IChampionId);
	if (cached !== undefined || loadedChampionSpecificCache.has(id as IChampionId)) {
		return cached;
	}
	void loadedChampionSpecificVersion.value;
	return undefined;
}

export function useChampionSpecific<Id extends IChampionId>(id: Id): Promise<TChampionSpecificResult<Id> | undefined>;
export function useChampionSpecific(id: string): Promise<IChampionSpecificStrict<IChampionId> | undefined>;
export function useChampionSpecific(id: IChampionId | (string & {})): Promise<IChampionSpecific<any> | undefined> {
	const cacheHit = championSpecificCache.get(id as IChampionId);
	if (cacheHit) {
		return cacheHit;
	}
	const modulePromise = viteChampionModules ? (viteChampionModules[`./champion/${id}.ts`]?.() ?? Promise.resolve(undefined)) : import(/* @vite-ignore */ `./champion/${id}.ts`);
	const promise = modulePromise
		.then((module) => {
			const specific = module?.default as IChampionSpecific<any> | undefined;
			storeLoadedChampionSpecific(id as IChampionId, specific);
			return specific;
		})
		.catch(() => {
			storeLoadedChampionSpecific(id as IChampionId, undefined);
			return undefined;
		});
	championSpecificCache.set(id as IChampionId, promise);
	return promise;
}
