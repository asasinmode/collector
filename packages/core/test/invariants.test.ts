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

	await t.test('runtime code does not statically import individual champion specifics and championLoader has no per-champion exclusions', () => {
		const coreFiles = walkFiles(join(repoRoot, 'packages/core/src'), ['.ts']).filter((file) => {
			const rel = relative(repoRoot, file).replaceAll('\\', '/');
			return rel !== 'packages/core/src/specifics/champion.ts' && rel !== 'packages/core/src/specifics/champion/index.ts';
		});
		const websiteFiles = walkFiles(join(repoRoot, 'packages/website/app'), ['.ts', '.vue']);
		const championFileImportRe = /(?:specifics\/champion|^\.\/champion)\/(?!shared(?:\.ts)?$)[A-Z]\w*(?:\.ts)?$/;
		const violations: string[] = [];

		for (const file of [...coreFiles, ...websiteFiles]) {
			const content = readFileSync(file, 'utf8');
			for (const specifier of getRuntimeImportSpecifiers(content)) {
				if (championFileImportRe.test(specifier)) {
					violations.push(`${relative(repoRoot, file)} -> ${specifier}`);
				}
			}
		}

		assert.deepStrictEqual(violations, [], `Statically importing individual champion specifics breaks on-demand code splitting (use import type + championLoader.ts):\n${violations.join('\n')}`);

		const loaderSource = readFileSync(join(repoRoot, 'packages/core/src/specifics/championLoader.ts'), 'utf8');
		const excludedChampions = [...loaderSource.matchAll(/'!\.\/champion\/([A-Z]\w+)\.ts'/g)].map((match) => match[1]!);
		assert.deepStrictEqual(excludedChampions, [], `championLoader.ts must not exclude individual champions from its glob:\n${excludedChampions.join('\n')}`);
	});
});
