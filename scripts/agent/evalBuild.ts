/**
 * Agent helper: construct a `DamageSource` from readable CLI flags (optionally against a pinned patch fixture)
 * and inspect stats, calculated variables, abilities, items, or arbitrary dot-paths across one or more HP values.
 *
 * Usage:
 *   node scripts/agent/evalBuild.ts [options]
 *
 * Options:
 *   --champ <id|search>       Champion ID or display name (e.g. `Belveth`, `Cho'Gath`)
 *   --level <n>               Champion level (default: 1)
 *   --q/--w/--e/--r <n>       Individual ability ranks (e.g. `--r 3`)
 *   --abilities <k=v,...>     Comma-separated ability ranks (e.g. `q=5,r=3`)
 *   --items <list>            Comma-separated items by ITEMS_BY_NAME key, ID, or name (repeatable)
 *   --shards <off,flex,def>   Rune shards (e.g. `adaptive,movementspeed,tenacity`)
 *   --role <role>             Completed role quest (`top`, `jungle`, `mid`, `bot`, `support`)
 *   --dragons <list>          Comma-separated dragon stacks, supports `*N` (e.g. `Cloud*2`, `Infernal*4`)
 *   --soul <dragon>           Dragon soul (e.g. `Cloud`, `Infernal`)
 *   --resource <n>            `currentAbilityResource` value (e.g. `1` for Bel'Veth R active)
 *   --data <k=v,...>          Champion `internalData` overrides (repeatable)
 *   --item-data <k=v,...>     Item `internalItemData` overrides (repeatable)
 *   --dragon-data <k=v,...>   Dragon `internalDragonData` overrides (repeatable, e.g. `isOOC=1`)
 *   --hp <list>               Current HP values to sweep, comma-separated or repeatable (e.g. `full,2880,870`)
 *   --fixture <patch>         Load patch fixture from `packages/core/test/fixtures/<patch>.fixture.json` (e.g. `26.18.1`)
 *   --only <sections>         Comma-separated sections (default: `summary,formattedStats,meta`)
 *                             Available: summary, formattedStats, stats, statsAll, variables, pipeline, debug, meta, abilities, items, url
 *   --pick <paths>            Comma-separated dot-paths on `DamageSource` (repeatable), e.g. `stats.value.variables`
 *   --json                    Output JSON instead of `util.inspect`
 *
 * Examples:
 *   node scripts/agent/evalBuild.ts --champ Belveth --level 18 --r 3 --resource 1 --items overlordsBloodmail,bloodthirster --shards adaptive,adaptive,tenacity --hp full,294
 *   node scripts/agent/evalBuild.ts --champ Belveth --level 18 --r 3 --resource 1 --items riftmaker,rabadon,overlordsBloodmail,swiftmarch --shards adaptive,adaptive,health --role mid --dragons Cloud*2 --dragon-data isOOC=1 --hp full,870
 *   node scripts/agent/evalBuild.ts --fixture 26.18.1 --champ Belveth --level 18 --r 3 --resource 1 --items overlordsBloodmail --hp full,1115 --pick stats.value.variables
 *
 * Can also be imported in one-off scripts:
 *   `import { buildDamageSource } from './scripts/agent/evalBuild.ts'`
 */

import fs from 'node:fs/promises';
import nodePath from 'node:path';
import process from 'node:process';
import { pathToFileURL } from 'node:url';
import util from 'node:util';
import type { IOverrides } from '@lolcalc/core/DamageSource.ts';
import { DamageSource } from '@lolcalc/core/DamageSource.ts';
import type { IReplacedGameVariable } from '@lolcalc/core/variables/game.ts';
import { CHAMPIONS, ITEMS, MISC, RUNES } from '@lolcalc/data';
import type { IChampionId, IDragonName, IItem, IRuneShardSlotName, IRuneShardSlotValue } from '@lolcalc/data/types';
import { ITEM_NAME_TO_ID } from '@lolcalc/shared';
import type { IChampionRole } from '@lolcalc/shared/types.js';
import { nextTick } from 'vue';
import { setupPatchFixture } from '../../packages/core/test/utils.ts';

const FIXTURES_DIR = nodePath.join(import.meta.dirname, '../../packages/core/test/fixtures');
const ITEM_NAME_TO_ID_LOWER = new Map(Object.entries(ITEM_NAME_TO_ID).map(([key, id]) => [key.toLowerCase(), id]));
const SHARD_SLOTS: readonly IRuneShardSlotName[] = ['offensive', 'flex', 'defensive'];
const VALID_ROLES = Object.keys(MISC.roleQuests) as IChampionRole[];

export interface IBuildOptions {
	champ?: string;
	level?: number;
	abilityLevels?: Partial<Record<'q' | 'w' | 'e' | 'r', number>>;
	items?: string[];
	shards?: Partial<Record<IRuneShardSlotName, IRuneShardSlotValue>>;
	roleQuest?: IChampionRole;
	dragons?: string[];
	soul?: string;
	resource?: number;
	internalData?: Record<string, number | string>;
	internalItemData?: Record<string, number | string>;
	internalDragonData?: Record<string, number | string>;
	fixture?: string;
}

function normalizeSemver(version: string): string {
	const parts = version.split('.');
	return parts.length >= 3 ? version : `${version}.1`;
}

function resolveChampionId(query: string): IChampionId {
	const lower = query.toLowerCase();
	const ids = Object.keys(CHAMPIONS) as IChampionId[];
	const match = ids.find((id) => id.toLowerCase() === lower) ?? ids.find((id) => CHAMPIONS[id].name.toLowerCase() === lower) ?? ids.find((id) => id.toLowerCase().includes(lower) || CHAMPIONS[id].name.toLowerCase().includes(lower));
	if (!match) {
		throw new Error(`Champion not found: "${query}"`);
	}
	return match;
}

function resolveItem(query: string): IItem {
	if (ITEMS[query]) {
		return ITEMS[query];
	}
	const lower = query.toLowerCase();
	const byKeyId = ITEM_NAME_TO_ID_LOWER.get(lower);
	if (byKeyId && ITEMS[byKeyId]) {
		return ITEMS[byKeyId];
	}
	const exactName = Object.values(ITEMS).find((item) => item.name.toLowerCase() === lower);
	if (exactName) {
		return exactName;
	}
	const words = lower
		.replaceAll(/[^a-z ]/g, '')
		.split(' ')
		.filter(Boolean);
	const matches = Object.values(ITEMS).filter((item) => words.every((word) => item.searchString.includes(word)));
	if (matches.length === 1) {
		return matches[0]!;
	}
	if (matches.length > 1) {
		throw new Error(`Ambiguous item "${query}" (matched: ${matches.map((m) => `${m.name} (${m.id})`).join(', ')})`);
	}
	throw new Error(`Item not found: "${query}"`);
}

function resolveDragonName(query: string): IDragonName {
	const lower = query.toLowerCase();
	const names = Object.keys(MISC.dragons) as IDragonName[];
	const match = names.find((name) => name.toLowerCase() === lower) ?? names.find((name) => name.toLowerCase().includes(lower));
	if (!match) {
		throw new Error(`Dragon not found: "${query}" (available: ${names.join(', ')})`);
	}
	return match;
}

function parseDragons(rawList: string[]): IDragonName[] {
	const out: IDragonName[] = [];
	for (const raw of rawList) {
		const [namePart, countPart] = raw.split('*');
		const name = resolveDragonName(namePart!.trim());
		const count = countPart ? Number.parseInt(countPart.trim()) : 1;
		if (Number.isNaN(count) || count < 1) {
			throw new Error(`Invalid dragon repeat count in "${raw}"`);
		}
		for (let i = 0; i < count; i++) {
			out.push(name);
		}
	}
	return out;
}

function parseKeyValues(entries: string[]): Record<string, number | string> {
	const out: Record<string, number | string> = {};
	for (const entry of entries) {
		const eqIndex = entry.indexOf('=');
		if (eqIndex <= 0) {
			throw new Error(`Expected key=value pair, got "${entry}"`);
		}
		const key = entry.slice(0, eqIndex).trim();
		const rawVal = entry.slice(eqIndex + 1).trim();
		const asNum = Number(rawVal);
		out[key] = rawVal !== '' && !Number.isNaN(asNum) ? asNum : rawVal;
	}
	return out;
}

function parseShards(raw: string): Partial<Record<IRuneShardSlotName, IRuneShardSlotValue>> {
	const parts = raw.split(',').map((s) => s.trim());
	if (parts.length > 3) {
		throw new Error(`Expected at most 3 comma-separated shards (offensive,flex,defensive), got "${raw}"`);
	}
	const out: Partial<Record<IRuneShardSlotName, IRuneShardSlotValue>> = {};
	for (let i = 0; i < parts.length; i++) {
		const part = parts[i];
		if (!part || part === '-') {
			continue;
		}
		const slot = SHARD_SLOTS[i]!;
		const validValues = Object.keys(RUNES.shards[slot]) as IRuneShardSlotValue[];
		const matched = validValues.find((v) => v.toLowerCase() === part.toLowerCase());
		if (!matched) {
			throw new Error(`Invalid ${slot} shard "${part}" (available: ${validValues.join(', ')})`);
		}
		out[slot] = matched;
	}
	return out;
}

function parseRole(raw: string): IChampionRole {
	const matched = VALID_ROLES.find((role) => role.toLowerCase() === raw.toLowerCase());
	if (!matched) {
		throw new Error(`Invalid role quest "${raw}" (available: ${VALID_ROLES.join(', ')})`);
	}
	return matched;
}

/**
 * Builds and awaits a `DamageSource` from declarative options (optionally loading a patch fixture first).
 * Always syncs `currentHealth` to `maxHealth` after initialization so fractional max HP values don't
 * accidentally trigger missing-health effects.
 */
export async function buildDamageSource(options: IBuildOptions): Promise<DamageSource> {
	let fixture: { version: string; champions: Partial<Record<IChampionId, IOverrides['_testChampion']>>; items: Record<string, Partial<IItem>> } | undefined;
	if (options.fixture) {
		const version = normalizeSemver(options.fixture);
		const fixturePath = nodePath.join(FIXTURES_DIR, `${version}.fixture.json`);
		fixture = JSON.parse(await fs.readFile(fixturePath, 'utf8'));
		setupPatchFixture(fixture as any);
	}

	const overrides: IOverrides<any> = {};
	if (options.champ) {
		const champId = resolveChampionId(options.champ);
		overrides.champion = CHAMPIONS[champId];
		if (fixture) {
			if (!(champId in fixture.champions)) {
				console.warn(`[evalBuild] champion "${champId}" not present in fixture ${fixture.version}`);
			} else {
				overrides._testChampion = fixture.champions[champId];
			}
		}
	}
	if (options.level !== undefined) {
		overrides.level = options.level;
	}
	if (options.abilityLevels && Object.keys(options.abilityLevels).length) {
		overrides.abilityLevels = options.abilityLevels;
	}
	if (options.items?.length) {
		overrides.items = options.items.map(resolveItem);
		if (fixture) {
			for (const item of overrides.items) {
				if (item && !(item.id in fixture.items)) {
					console.warn(`[evalBuild] item "${item.name}" (${item.id}) not present in fixture ${fixture.version}`);
				}
			}
		}
	}
	if (options.shards && Object.keys(options.shards).length) {
		overrides.runes = { shards: options.shards as any };
	}
	if (options.roleQuest) {
		overrides.roleQuest = options.roleQuest;
	}
	if (options.dragons?.length) {
		overrides.dragonStacks = parseDragons(options.dragons);
	}
	if (options.soul) {
		overrides.dragonSoul = resolveDragonName(options.soul);
	}
	if (options.resource !== undefined) {
		overrides.currentAbilityResource = options.resource;
	}
	if (options.internalData && Object.keys(options.internalData).length) {
		overrides.internalData = options.internalData;
	}
	if (options.internalItemData && Object.keys(options.internalItemData).length) {
		overrides.internalItemData = options.internalItemData;
	}
	if (options.internalDragonData && Object.keys(options.internalDragonData).length) {
		overrides.internalDragonData = options.internalDragonData;
	}

	const ds = await new DamageSource(overrides).await();
	ds.currentHealth.value = ds.maxHealth.value;
	await nextTick();
	return ds;
}

function formatVariable(variable: IReplacedGameVariable) {
	if (typeof variable.value === 'number') {
		return {
			base: variable.baseValue,
			value: variable.value,
			floor: Math.floor(variable.value),
			round: Math.round(variable.value),
			type: variable.meta?.type,
		};
	}
	return {
		base: variable.baseValue,
		value: variable.value,
		type: variable.meta?.type,
	};
}

function formatVariableMap(variables: Map<string, IReplacedGameVariable>) {
	return Object.fromEntries(Array.from(variables.entries()).map(([k, v]) => [v.actualName && v.actualName !== k ? `${v.actualName} (${k})` : k, formatVariable(v)]));
}

function getByDotPath(root: unknown, path: string): unknown {
	let current: unknown = root;
	for (const segment of path.split('.')) {
		if (current === null || current === undefined) {
			return undefined;
		}
		if (current instanceof Map) {
			current = current.get(segment);
		} else {
			current = (current as Record<string, unknown>)[segment];
		}
	}
	return current;
}

function collectSnapshot(ds: DamageSource, sections: string[], pickPaths: string[]) {
	const result: Record<string, unknown> = {};

	for (const path of pickPaths) {
		result[path] = getByDotPath(ds, path);
	}

	for (const section of sections) {
		switch (section) {
			case 'summary': {
				result.summary = {
					champion: ds.champion.value?.id ?? '(none)',
					level: ds.level.value,
					roleQuest: ds.roleQuest.value,
					currentHealth: ds.currentHealth.value,
					maxHealth: ds.maxHealth.value,
					rawMaxHealth: ds.stats.value.total.hp,
					currentAbilityResource: ds.currentAbilityResource.value,
					items: ds.items.value.filter(Boolean).map((item) => `${item!.name} (${item!.id})`),
					shards: ds.runes.value.shards,
					dragonStacks: ds.dragonStacks.value.filter(Boolean),
					dragonSoul: ds.dragonSoul.value,
					abilityLevels: ds.abilityLevels.value,
					internalData: ds.internalData.value,
					internalItemData: ds.internalItemData.value,
					internalDragonData: ds.internalDragonData.value,
				};
				break;
			}
			case 'formattedStats': {
				result.formattedStats = ds.computed.formattedStatTotals.value;
				break;
			}
			case 'stats': {
				result.stats = ds.stats.value.total;
				break;
			}
			case 'statsAll': {
				result.statsAll = ds.stats.value;
				break;
			}
			case 'variables': {
				result.variables = ds.stats.value.variables;
				break;
			}
			case 'pipeline': {
				result.pipeline = ds.stats.value.pipeline;
				break;
			}
			case 'debug': {
				result.debug = ds.stats.value.debug;
				break;
			}
			case 'meta': {
				result.meta = ds.stats.value.meta;
				break;
			}
			case 'abilities': {
				result.abilities = Object.fromEntries(
					Object.entries(ds.computed.abilities.value).map(([key, variants]) => [
						key,
						variants.map((variant, index) => ({
							variant: index,
							name: variant.name,
							variables: formatVariableMap(variant.variables),
						})),
					]),
				);
				break;
			}
			case 'items': {
				result.items = ds.computed.items.value.filter(Boolean).map((item) => ({
					id: item!.item.id,
					name: item!.item.name,
					variables: formatVariableMap(item!.variables),
				}));
				break;
			}
			case 'url': {
				result.url = `http://localhost:3000/?v=1&src=${ds.stringifiedData.value}`;
				break;
			}
			default: {
				console.warn(`Unknown section '${section}'`);
			}
		}
	}

	return result;
}

const DEFAULT_SECTIONS = ['summary', 'formattedStats', 'meta'];

async function main() {
	const args = process.argv.slice(2);
	if (!args.length || args.includes('--help') || args.includes('-h')) {
		console.error(
			[
				'Usage: node scripts/agent/evalBuild.ts [options]',
				'Options:',
				'  --champ <id|search>       --level <n>               --q/--w/--e/--r <n>',
				'  --abilities <k=v,...>     --items <list>            --shards <off,flex,def>',
				'  --role <role>             --dragons <list>          --soul <dragon>',
				'  --resource <n>            --data <k=v,...>          --item-data <k=v,...>',
				'  --dragon-data <k=v,...>   --hp <full|n,...>         --fixture <patch>',
				'  --only <sections>         --pick <paths>            --json',
				'Sections: summary, formattedStats, stats, statsAll, variables, pipeline, debug, meta, abilities, items, url',
			].join('\n'),
		);
		process.exit(args.length ? 0 : 1);
	}

	const options: IBuildOptions = {
		abilityLevels: {},
		items: [],
		dragons: [],
		internalData: {},
		internalItemData: {},
		internalDragonData: {},
	};
	const hpValues: string[] = [];
	const pickPaths: string[] = [];
	let onlySections: string[] | undefined;
	let asJson = false;

	const splitComma = (val: string | undefined) =>
		(val ?? '')
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);

	for (let i = 0; i < args.length; i++) {
		const arg = args[i]!;
		switch (arg) {
			case '--champ':
			case '--champion': {
				options.champ = args[++i];
				break;
			}
			case '--level': {
				options.level = Number.parseInt(args[++i] ?? '1');
				break;
			}
			case '--q':
			case '--w':
			case '--e':
			case '--r': {
				const key = arg.slice(2) as 'q' | 'w' | 'e' | 'r';
				options.abilityLevels![key] = Number.parseInt(args[++i] ?? '0');
				break;
			}
			case '--abilities': {
				for (const [k, v] of Object.entries(parseKeyValues(splitComma(args[++i])))) {
					const key = k.toLowerCase() as 'q' | 'w' | 'e' | 'r';
					if (key === 'q' || key === 'w' || key === 'e' || key === 'r') {
						options.abilityLevels![key] = Number(v);
					} else {
						throw new Error(`Invalid ability key "${k}" (expected q, w, e, or r)`);
					}
				}
				break;
			}
			case '--items': {
				options.items!.push(...splitComma(args[++i]));
				break;
			}
			case '--shards': {
				options.shards = parseShards(args[++i] ?? '');
				break;
			}
			case '--role': {
				options.roleQuest = parseRole(args[++i] ?? '');
				break;
			}
			case '--dragons': {
				options.dragons!.push(...splitComma(args[++i]));
				break;
			}
			case '--soul': {
				options.soul = args[++i];
				break;
			}
			case '--resource': {
				options.resource = Number(args[++i]);
				break;
			}
			case '--data': {
				Object.assign(options.internalData!, parseKeyValues(splitComma(args[++i])));
				break;
			}
			case '--item-data': {
				Object.assign(options.internalItemData!, parseKeyValues(splitComma(args[++i])));
				break;
			}
			case '--dragon-data': {
				Object.assign(options.internalDragonData!, parseKeyValues(splitComma(args[++i])));
				break;
			}
			case '--hp': {
				hpValues.push(...splitComma(args[++i]));
				break;
			}
			case '--fixture': {
				options.fixture = args[++i];
				break;
			}
			case '--only': {
				onlySections = splitComma(args[++i]);
				break;
			}
			case '--pick': {
				pickPaths.push(...splitComma(args[++i]));
				break;
			}
			case '--json': {
				asJson = true;
				break;
			}
			default: {
				throw new Error(`Unknown option "${arg}"`);
			}
		}
	}

	const ds = await buildDamageSource(options);
	const sections = onlySections ?? (pickPaths.length ? [] : DEFAULT_SECTIONS);

	let output: unknown;
	if (hpValues.length <= 1) {
		const rawHp = hpValues[0];
		if (rawHp && rawHp.toLowerCase() !== 'full') {
			const hpNum = Number(rawHp);
			if (Number.isNaN(hpNum)) {
				throw new Error(`Invalid --hp value "${rawHp}"`);
			}
			ds.currentHealth.value = hpNum;
			await nextTick();
		}
		output = collectSnapshot(ds, sections, pickPaths);
	} else {
		const sweep: Record<string, unknown> = {};
		for (const rawHp of hpValues) {
			if (rawHp.toLowerCase() === 'full') {
				ds.currentHealth.value = ds.maxHealth.value;
			} else {
				const hpNum = Number(rawHp);
				if (Number.isNaN(hpNum)) {
					throw new Error(`Invalid --hp value "${rawHp}"`);
				}
				ds.currentHealth.value = hpNum;
			}
			await nextTick();
			sweep[rawHp] = collectSnapshot(ds, sections, pickPaths);
		}
		output = sweep;
	}

	if (asJson) {
		console.log(JSON.stringify(output, null, 2));
	} else {
		console.log(util.inspect(output, { depth: 8, colors: false, maxArrayLength: 100 }));
	}
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
	await main();
}
