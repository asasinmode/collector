import assert from 'node:assert';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { DRAGON_SPECIFICS } from '@lolcalc/core/specifics/dragon.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

const PINNED_DRAGON_KEYS = ['Chemtech', 'Cloud', 'Hextech', 'Infernal', 'Mountain', 'Ocean'];

function walkFiles(dir: string, extensions: readonly string[]): string[] {
	const results: string[] = [];
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const fullPath = join(dir, entry.name);
		if (entry.isDirectory()) {
			results.push(...walkFiles(fullPath, extensions));
		} else if (extensions.some((ext) => entry.name.endsWith(ext))) {
			results.push(fullPath);
		}
	}
	return results;
}

function getRuntimeImportSpecifiers(source: string): string[] {
	const withoutBlockComments = source.replace(/\/\*[\s\S]*?\*\//g, '');
	const specifiers: string[] = [];
	const importRe = /^[ \t]*import\s+(?!type\b)(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/gm;

	for (const match of withoutBlockComments.matchAll(importRe)) {
		const specifier = match[1];
		if (specifier) {
			specifiers.push(specifier);
		}
	}
	return specifiers;
}

test('@lolcalc/core architecture and serialization invariants', async (t) => {
	await t.test('DRAGON_SPECIFICS preserves existing key order for GameAbilityId stringification', () => {
		const actualKeys = Object.keys(DRAGON_SPECIFICS);
		assert.deepStrictEqual(actualKeys.slice(0, PINNED_DRAGON_KEYS.length), PINNED_DRAGON_KEYS, 'Existing DRAGON_SPECIFICS keys must not be reordered or removed without bumping STATE_VERSION (append new keys at the end)');
	});

	await t.test('calculate/ does not runtime-import from specifics/', () => {
		const calculateDir = join(repoRoot, 'packages/core/src/calculate');
		const violations: string[] = [];

		for (const file of walkFiles(calculateDir, ['.ts'])) {
			const content = readFileSync(file, 'utf8');
			for (const specifier of getRuntimeImportSpecifiers(content)) {
				if (/(?:^|\/)specifics(?:\/|$)/.test(specifier)) {
					violations.push(`${relative(repoRoot, file)} -> ${specifier}`);
				}
			}
		}

		assert.deepStrictEqual(violations, [], `Runtime imports from specifics/ inside calculate/ cause ESM circular-init TDZ errors:\n${violations.join('\n')}`);
	});

	await t.test('DamageSource.ts and @lolcalc/website do not value-import specifics/champion barrel', () => {
		const filesToCheck = [join(repoRoot, 'packages/core/src/DamageSource.ts'), ...walkFiles(join(repoRoot, 'packages/website/app'), ['.ts', '.vue'])];
		const barrelImportRe = /specifics\/champion(?:\.ts|\/index(?:\.ts)?)?$/;
		const violations: string[] = [];

		for (const file of filesToCheck) {
			const content = readFileSync(file, 'utf8');
			for (const specifier of getRuntimeImportSpecifiers(content)) {
				if (barrelImportRe.test(specifier)) {
					violations.push(`${relative(repoRoot, file)} -> ${specifier}`);
				}
			}
		}

		assert.deepStrictEqual(violations, [], `Value-importing specifics/champion.ts collapses per-champion code splitting (use import type + championLoader.ts):\n${violations.join('\n')}`);
	});

	/*
	 * Temporary invariant test awaiting the ROADMAP.md todo:
	 * "rework effect specifics static champion specifics imports to avoid having to list them in `championLoader`".
	 * Remove this test once `effect.ts` no longer statically imports champion specifics.
	 */
	await t.test('effect.ts static champion imports stay in sync with championLoader.ts glob exclusions', () => {
		const effectSource = readFileSync(join(repoRoot, 'packages/core/src/specifics/effect.ts'), 'utf8');
		const loaderSource = readFileSync(join(repoRoot, 'packages/core/src/specifics/championLoader.ts'), 'utf8');

		const importedChampions = [...effectSource.matchAll(/^import\s+([A-Z]\w+)\s+from\s+'\.\/champion\/([A-Z]\w+)\.ts';/gm)].map((match) => {
			assert.strictEqual(match[1], match[2], `Import alias mismatch for champion "${match[2]}" in effect.ts`);
			return match[2]!;
		});

		const registerMatch = effectSource.match(/registerLoadedChampionSpecifics\(\{([^}]+)\}\)/);
		assert.ok(registerMatch?.[1], 'Could not find registerLoadedChampionSpecifics({...}) call in effect.ts');
		const registeredChampions = registerMatch[1]
			.split(',')
			.map((part) => part.trim())
			.filter(Boolean);

		const excludedChampions = [...loaderSource.matchAll(/'!\.\/champion\/([A-Z]\w+)\.ts'/g)].map((match) => match[1]!);

		assert.deepStrictEqual([...registeredChampions].sort(), [...importedChampions].sort(), 'Champions statically imported in effect.ts must all be passed to registerLoadedChampionSpecifics(...)');
		assert.deepStrictEqual([...excludedChampions].sort(), [...importedChampions].sort(), 'Champions statically imported in effect.ts must match the !./champion/<Id>.ts exclusions in championLoader.ts');
	});
});
