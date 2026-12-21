import { CHAMPIONS } from '@lolcalc/data';
import type { IChampionId } from '@lolcalc/data/types';
import { ref } from 'vue';
import type { IChampionSpecific, TChampionSpecifics } from './champion.ts';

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
];
IMPLEMENTED_CHAMPION_IDS.sort((a, b) => CHAMPIONS[a].name.localeCompare(CHAMPIONS[b].name));

const championSpecificCache = new Map<IChampionId, Promise<IChampionSpecific<any> | undefined>>();
const loadedChampionSpecificCache = new Map<IChampionId, IChampionSpecific<any> | undefined>();
const loadedChampionSpecificVersion = ref(0);

/* In Vite/browser builds, exclude non-champion helpers so Rolldown splits every champion specific cleanly. In Node.js, `import.meta.env` is undefined and falls back to native dynamic `import()`. */
const viteChampionModules: Record<string, () => Promise<{ default?: IChampionSpecific<any> }>> | undefined = (import.meta as { env?: unknown }).env
	? // @ts-ignore Vite build-time glob macro (typed by vite/client in website, absent in root Node tsconfig)
		import.meta.glob<{ default?: IChampionSpecific<any> }>(['./champion/*.ts', '!./champion/index.ts', '!./champion/shared.ts'])
	: undefined;

function storeLoadedChampionSpecific(id: IChampionId, specific: IChampionSpecific<any> | undefined): void {
	if (!loadedChampionSpecificCache.has(id) || loadedChampionSpecificCache.get(id) !== specific) {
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
			if (!loadedChampionSpecificCache.has(championId) || loadedChampionSpecificCache.get(championId) !== specific) {
				loadedChampionSpecificCache.set(championId, specific);
				changed = true;
			}
			if (!championSpecificCache.has(championId)) {
				championSpecificCache.set(championId, Promise.resolve(specific));
			}
		}
	}
	if (changed) {
		loadedChampionSpecificVersion.value += 1;
	}
}

export function hasLoadedChampionSpecific(id: IChampionId | (string & {})): boolean {
	if (loadedChampionSpecificCache.has(id as IChampionId)) {
		return true;
	}
	void loadedChampionSpecificVersion.value;
	return false;
}

export function getLoadedChampionSpecific<Id extends keyof TChampionSpecifics>(id: Id): TChampionSpecifics[Id] | undefined;
export function getLoadedChampionSpecific<Id extends IChampionId = IChampionId>(id: Id | (string & {})): IChampionSpecific<Id> | undefined;
export function getLoadedChampionSpecific(id: IChampionId | (string & {})): IChampionSpecific<any> | undefined {
	const cached = loadedChampionSpecificCache.get(id as IChampionId);
	if (cached !== undefined || loadedChampionSpecificCache.has(id as IChampionId)) {
		return cached;
	}
	void loadedChampionSpecificVersion.value;
	return undefined;
}

export function useChampionSpecific<Id extends keyof TChampionSpecifics>(id: Id): Promise<TChampionSpecifics[Id] | undefined>;
export function useChampionSpecific<Id extends IChampionId = IChampionId>(id: Id | (string & {})): Promise<IChampionSpecific<Id> | undefined>;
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
