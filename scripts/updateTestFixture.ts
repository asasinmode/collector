/**
 * populate or update a patch-pinned test fixture in `packages/core/test/fixtures/<patch>.fixture.json` from the currently generated `@lolcalc/data` files.
 *
 * usage:
 *   node scripts/updateTestFixture.ts <patch> [flags]
 *
 * flags (all repeatable):
 *   -c <Champion[:a1,a2,...]>  champion stats (+ optional comma-separated ability keys or top-level champion fields)
 *   -i <item[,item,...]>       item by ITEMS_BY_NAME key, numeric ID, or searchString words
 *   -e <effect[,effect,...]>   effect key / objectName substring
 *   -d <Dragon:stack|soul[,...]> dragon stack or soul entry (e.g. `Infernal:stack`, `Cloud:soul`)
 *   -q <role[,role,...]>       role quest entry (e.g. `mid`, `top,mid`)
 *
 * example:
 *   node scripts/updateTestFixture.ts 26.23 -c Belveth:passive,r -i overlordsBloodmail,riftmaker,rabadon -d Cloud:stack -q mid
 */

import fs from 'node:fs/promises';
import nodePath from 'node:path';
import process from 'node:process';
import { CHAMPIONS, EFFECTS, ITEMS, MISC, RUNES, useChampion } from '@lolcalc/data';
import type { IChampion, IRuneShardSlotName } from '@lolcalc/data/types.js';
import type { EffectObjectName, IChampionAbilityKey } from '@lolcalc/shared';
import { ALL_CHAMPION_ABILITY_KEYS, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import { stringifyObject } from './index.ts';

const TEST_ROOT = nodePath.join(import.meta.dirname, '../packages/core/test');

function isAbilityKey(value: string): value is IChampionAbilityKey {
	return (ALL_CHAMPION_ABILITY_KEYS as readonly string[]).includes(value);
}

interface IFixtureShape {
	version: string;
	champions: Record<string, Record<string, unknown>>;
	items: Record<string, unknown>;
	effects?: Record<string, unknown>;
	runes?: {
		shards: Record<string, any>;
	};
	misc?: {
		roleQuests?: any;
		dragons?: any;
	};
}

function normalizeSemver(version: string): string {
	const parts = version.split('.');
	return parts.length >= 3 ? `${parts[0]}.${parts[1]}` : version;
}

interface IParsedArgs {
	version: string;
	champions: string[];
	items: string[];
	effects: string[];
	dragons: string[];
	roleQuests: string[];
}

const FLAG_MAP: Record<string, keyof Omit<IParsedArgs, 'version'>> = {
	'-c': 'champions',
	'-i': 'items',
	'-e': 'effects',
	'-d': 'dragons',
	'-q': 'roleQuests',
};

const COMMA_SPLIT_FLAGS = new Set<keyof Omit<IParsedArgs, 'version'>>(['items', 'effects', 'dragons', 'roleQuests']);

function parseArgs(argv: string[]): IParsedArgs {
	const result: IParsedArgs = { version: '', champions: [], items: [], effects: [], dragons: [], roleQuests: [] };

	for (let i = 0; i < argv.length; i++) {
		const arg = argv[i]!;

		if (arg in FLAG_MAP) {
			const value = argv[++i];
			if (value === undefined) {
				console.warn(`[parseArgs] flag ${arg} given without a value, skipping`);
				continue;
			}
			const key = FLAG_MAP[arg]!;
			if (COMMA_SPLIT_FLAGS.has(key)) {
				result[key].push(
					...value
						.split(',')
						.map((v) => v.trim())
						.filter(Boolean),
				);
			} else {
				result[key].push(value);
			}
		} else if (!result.version) {
			result.version = arg;
		} else {
			console.warn(`[parseArgs] unexpected argument "${arg}", ignoring`);
		}
	}

	return result;
}

async function applyChampion(fixture: IFixtureShape, raw: string): Promise<void> {
	const [name, abilityListRaw] = raw.split(':');
	if (!name || !(name in CHAMPIONS)) {
		console.warn(`[applyChampion] unknown champion "${name}", skipping`);
		return;
	}

	const champion = await useChampion(name);
	const existing = fixture.champions[name] ?? {};

	existing.stats = champion.stats;
	existing.partype = champion.partype;

	if (abilityListRaw) {
		const existingAbilities = (existing.abilities as Record<string, unknown>) ?? {};

		for (const key of abilityListRaw
			.split(',')
			.map((k) => k.trim())
			.filter(Boolean)) {
			if (isAbilityKey(key)) {
				existingAbilities[key] = champion.abilities[key];
			} else if (key in champion) {
				existing[key] = champion[key as keyof IChampion];
			} else {
				console.warn(`[applyChampion] "${key}" is not an ability or champion field, skipping`);
			}
		}

		existing.abilities = existingAbilities;
		existing.abilities = reorderKeys(existing.abilities as any, ALL_CHAMPION_ABILITY_KEYS);
	}

	fixture.champions[name] = reorderKeys(existing, Object.keys(champion));
}

const ITEM_NAME_TO_ID_LOWER = new Map(Object.entries(ITEM_NAME_TO_ID).map(([key, id]) => [key.toLowerCase(), id]));

function findItem(search: string) {
	if (ITEMS[search]) {
		return ITEMS[search];
	}
	const byNameId = ITEM_NAME_TO_ID_LOWER.get(search.toLowerCase());
	if (byNameId && ITEMS[byNameId]) {
		return ITEMS[byNameId];
	}
	const words = search
		.toLocaleLowerCase()
		.replaceAll(/[^a-z ]/g, '')
		.split(' ')
		.filter(Boolean);
	return Object.values(ITEMS).find((item) => words.every((word) => item.searchString.includes(word)));
}

function applyItem(fixture: IFixtureShape, search: string): void {
	const item = findItem(search);

	if (item) {
		fixture.items[item.id] = {
			searchString: item.searchString,
			stats: item.stats,
			dataValues: item.dataValues,
			stringCalculations: item.stringCalculations,
			itemCalculations: item.itemCalculations,
			effectAmount: item.effectAmount,
		};
	} else {
		console.warn(`[applyItem] no item found for "${search}", skipping`);
	}
}

function findEffectKey(search: string): EffectObjectName | undefined {
	search = search.toLocaleLowerCase();
	return Object.entries(EFFECTS).find(([key, effect]) => {
		const searchStrings = [key, (effect as { dataKey?: string }).dataKey, (effect as { objectName?: string }).objectName, (effect as { sharedSpellObjectKey?: string }).sharedSpellObjectKey];
		return searchStrings.some((candidate) => candidate?.toLocaleLowerCase().includes(search));
	})?.[0] as EffectObjectName;
}

function applyEffect(fixture: IFixtureShape, search: string): void {
	const key = findEffectKey(search);

	if (key) {
		fixture.effects ??= {};
		fixture.effects[key] = EFFECTS[key];
	} else {
		console.warn(`[applyEffect] no effect found for "${search}", skipping`);
	}
}

function applyDragon(fixture: IFixtureShape, raw: string): void {
	const [rawDragonName, type] = raw.split(':');

	if (!rawDragonName || !(type === 'soul' || type === 'stack')) {
		console.warn(`[applyDragon] dragon arg "${raw}" must be of format 'IDragonName-[soul:stack]'`);
		return;
	}

	const [dragonName, dragon] = Object.entries(MISC.dragons).find(([key]) => key.toLowerCase() === rawDragonName.toLowerCase()) ?? [];
	if (!dragon) {
		console.warn(`[applyDragon] invalid dragon name`, rawDragonName);
		return;
	}

	fixture.misc ??= {};
	fixture.misc.dragons ??= {};
	fixture.misc.dragons[dragonName!] = Object.assign(fixture.misc.dragons[dragonName!] ?? {}, {
		[type]: dragon[type],
	});
}

function applyRoleQuest(fixture: IFixtureShape, raw: string): void {
	const [roleName, roleQuest] = Object.entries(MISC.roleQuests).find(([key]) => key.toLowerCase() === raw.toLowerCase()) ?? [];
	if (!roleQuest) {
		console.warn(`[applyRoleQuest] invalid role quest name "${raw}" (available: ${Object.keys(MISC.roleQuests).join(', ')})`);
		return;
	}

	fixture.misc ??= {};
	fixture.misc.roleQuests ??= {};
	fixture.misc.roleQuests[roleName!] = roleQuest;
}

function reorderKeys<T extends Record<string, unknown>>(target: T, referenceOrder: string[] | readonly string[]): T {
	const ordered: Record<string, unknown> = {};

	for (const key of referenceOrder) {
		if (key in target) {
			ordered[key] = target[key];
		}
	}

	for (const key of Object.keys(target)) {
		if (!(key in ordered)) {
			ordered[key] = target[key];
		}
	}

	return ordered as T;
}

const args = parseArgs(process.argv.slice(2));

if (!args.version) {
	console.error('missing patch version argument');
	process.exit(1);
}

const version = normalizeSemver(args.version);
const fixturePath = `${TEST_ROOT}/fixtures/${version}.fixture.json`;

let fixture: IFixtureShape;

try {
	fixture = JSON.parse(await fs.readFile(fixturePath, 'utf8'));
} catch {
	fixture = { version, champions: {}, items: {} };
}

for (const raw of args.champions) {
	await applyChampion(fixture, raw);
}
for (const raw of args.items) {
	applyItem(fixture, raw);
}
for (const raw of args.effects) {
	applyEffect(fixture, raw);
}
for (const raw of args.dragons) {
	applyDragon(fixture, raw);
}
for (const raw of args.roleQuests) {
	applyRoleQuest(fixture, raw);
}

fixture.champions = reorderKeys(fixture.champions, Object.keys(CHAMPIONS));
fixture.items = reorderKeys(fixture.items, Object.keys(ITEMS));
if (fixture.effects) {
	fixture.effects = reorderKeys(fixture.effects, Object.keys(EFFECTS));
}
if (fixture.misc) {
	fixture.misc = reorderKeys(fixture.misc, Object.keys(MISC));
	if (fixture.misc.dragons) {
		fixture.misc.dragons = reorderKeys(fixture.misc.dragons as any, Object.keys(MISC.dragons));
	}
	if (fixture.misc.roleQuests) {
		fixture.misc.roleQuests = reorderKeys(fixture.misc.roleQuests as any, Object.keys(MISC.roleQuests));
	}
}
fixture.runes ??= { shards: {} };
for (const shardCategory in RUNES.shards) {
	fixture.runes.shards[shardCategory] = {};
	for (const slotName in RUNES.shards[shardCategory as IRuneShardSlotName]) {
		fixture.runes.shards[shardCategory][slotName] = {
			// @ts-expect-error key types are fine
			id: RUNES.shards[shardCategory][slotName].id,
			// @ts-expect-error key types are fine
			effectAmount: RUNES.shards[shardCategory][slotName].effectAmount,
		};
	}
}

await fs.mkdir(nodePath.dirname(fixturePath), { recursive: true });
await fs.writeFile(fixturePath, `${stringifyObject(fixture)}\n`);

console.log(`wrote ${fixturePath}`);
