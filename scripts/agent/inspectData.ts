/**
 * Agent helper: inspect generated `@lolcalc/data` entries (items, champions, dragons, effects) in one call.
 *
 * Usage:
 *   node scripts/agent/inspectData.ts item <nameKey|id|search> [--json]
 *   node scripts/agent/inspectData.ts champ <championId|search> [p|passive|q|w|e|r] [--json]
 *   node scripts/agent/inspectData.ts dragon <dragonName> [stack|soul] [--json]
 *   node scripts/agent/inspectData.ts effect <key|search> [--json]
 */

import process from 'node:process';
import util from 'node:util';
import { CHAMPIONS, EFFECTS, EFFECTS_STRINGTABLE, ITEMS, ITEMS_BY_NAME, MISC, TEXT, useChampion } from '@lolcalc/data';
import type { IChampionId, IDragonName } from '@lolcalc/data/types';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const positional = args.filter((arg) => arg !== '--json');
const [kind, query, sub] = positional;

function output(value: unknown) {
	if (asJson) {
		console.log(JSON.stringify(value, null, 2));
	} else {
		console.log(util.inspect(value, { depth: 8, colors: false, maxArrayLength: 100 }));
	}
}

function usageAndExit(message?: string): never {
	if (message) {
		console.error(`Error: ${message}\n`);
	}
	console.error(
		[
			'Usage:',
			'  node scripts/agent/inspectData.ts item <nameKey|id|search> [--json]',
			'  node scripts/agent/inspectData.ts champ <championId|search> [p|passive|q|w|e|r] [--json]',
			'  node scripts/agent/inspectData.ts dragon <dragonName> [stack|soul] [--json]',
			'  node scripts/agent/inspectData.ts effect <key|search> [--json]',
		].join('\n'),
	);
	process.exit(1);
}

if (!kind || !query) {
	usageAndExit();
}

const lowerQuery = query.toLowerCase();

if (kind === 'item') {
	const nameEntries = Object.entries(ITEM_NAME_TO_ID);
	let itemId: string | undefined;
	let nameKey: string | undefined;

	if (query in ITEMS_BY_NAME) {
		nameKey = query;
		itemId = ITEM_NAME_TO_ID[query as keyof typeof ITEM_NAME_TO_ID];
	} else if (query in ITEMS) {
		itemId = query;
		nameKey = nameEntries.find(([, id]) => id === query)?.[0];
	} else {
		const exactKey = nameEntries.find(([k]) => k.toLowerCase() === lowerQuery);
		if (exactKey) {
			[nameKey, itemId] = exactKey;
		} else {
			const matches = Object.values(ITEMS).filter((item) => item.name.toLowerCase().includes(lowerQuery) || item.id === query);
			if (matches.length === 1) {
				itemId = matches[0]!.id;
				nameKey = nameEntries.find(([, id]) => id === itemId)?.[0];
			} else if (matches.length > 1) {
				const exactName = matches.find((item) => item.name.toLowerCase() === lowerQuery);
				if (exactName) {
					itemId = exactName.id;
					nameKey = nameEntries.find(([, id]) => id === itemId)?.[0];
				} else {
					output({
						matches: matches.map((item) => ({
							id: item.id,
							nameKey: nameEntries.find(([, id]) => id === item.id)?.[0],
							name: item.name,
						})),
					});
					process.exit(0);
				}
			}
		}
	}

	const item = itemId ? ITEMS[itemId] : undefined;
	if (!item) {
		usageAndExit(`Item not found: ${query}`);
	}

	output({
		id: item.id,
		nameKey,
		name: item.name,
		gold: item.gold,
		stats: item.stats,
		dataValues: item.dataValues,
		effectAmount: item.effectAmount,
		itemCalculations: item.itemCalculations,
		text: TEXT.items[item.id as keyof typeof TEXT.items],
	});
} else if (kind === 'champ' || kind === 'champion') {
	const champIds = Object.keys(CHAMPIONS) as IChampionId[];
	const matchedId =
		champIds.find((id) => id.toLowerCase() === lowerQuery) ??
		champIds.find((id) => CHAMPIONS[id].name.toLowerCase() === lowerQuery) ??
		champIds.find((id) => id.toLowerCase().includes(lowerQuery) || CHAMPIONS[id].name.toLowerCase().includes(lowerQuery));

	if (!matchedId) {
		usageAndExit(`Champion not found: ${query}`);
	}

	const champ = await useChampion(matchedId);
	if (sub) {
		const rawKey = sub.toLowerCase();
		const abilityKey = (rawKey === 'p' ? 'passive' : rawKey) as IChampionAbilityKey;
		const ability = champ.abilities[abilityKey];
		if (!ability) {
			usageAndExit(`Ability '${sub}' not found on ${champ.id} (expected p/passive/q/w/e/r)`);
		}
		output({
			id: champ.id,
			name: champ.name,
			abilityKey,
			variants: ability.variants,
		});
	} else {
		output({
			id: champ.id,
			key: champ.key,
			name: champ.name,
			partype: champ.partype,
			stats: champ.stats,
			abilities: Object.fromEntries(
				Object.entries(champ.abilities).map(([key, ability]) => [
					key,
					ability.variants.map((variant, index) => ({
						index,
						name: variant.name,
						objectName: variant.objectName,
						dataValues: Object.keys(variant.dataValues ?? {}),
						spellCalculations: Object.keys(variant.spellCalculations ?? {}),
					})),
				]),
			),
		});
	}
} else if (kind === 'dragon') {
	const dragonNames = Object.keys(MISC.dragons) as IDragonName[];
	const matchedDragon = dragonNames.find((name) => name.toLowerCase() === lowerQuery) ?? dragonNames.find((name) => name.toLowerCase().includes(lowerQuery));
	if (!matchedDragon) {
		usageAndExit(`Dragon not found: ${query} (available: ${dragonNames.join(', ')})`);
	}

	const dragon = MISC.dragons[matchedDragon];
	const text = TEXT.dragons[matchedDragon];
	if (sub === 'stack' || sub === 'soul') {
		output({
			dragon: matchedDragon,
			type: sub,
			data: dragon[sub],
			text: text[sub],
		});
	} else {
		output({
			dragon: matchedDragon,
			data: dragon,
			text,
		});
	}
} else if (kind === 'effect') {
	const effectKeys = Object.keys(EFFECTS) as (keyof typeof EFFECTS)[];
	const objectNameEntries = Object.entries(EffectObjectName);
	const matchedEffectKeys = effectKeys.filter((k) => k.toLowerCase().includes(lowerQuery));
	const matchedObjectNames = objectNameEntries.filter(([k, v]) => k.toLowerCase().includes(lowerQuery) || v.toLowerCase().includes(lowerQuery));

	if (!matchedEffectKeys.length && !matchedObjectNames.length) {
		usageAndExit(`Effect not found: ${query}`);
	}

	const exactEffect = matchedEffectKeys.find((k) => k.toLowerCase() === lowerQuery);
	output({
		effects: exactEffect ? { [exactEffect]: EFFECTS[exactEffect] } : Object.fromEntries(matchedEffectKeys.map((k) => [k, EFFECTS[k]])),
		effectObjectNames: Object.fromEntries(matchedObjectNames),
		stringtable: Object.fromEntries(matchedObjectNames.filter(([, v]) => v in EFFECTS_STRINGTABLE).map(([, v]) => [v, EFFECTS_STRINGTABLE[v as keyof typeof EFFECTS_STRINGTABLE]])),
	});
} else {
	usageAndExit(`Unknown kind '${kind}' (expected item | champ | dragon | effect)`);
}
