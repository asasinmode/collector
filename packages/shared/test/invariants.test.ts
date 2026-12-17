import assert from 'node:assert';
import test from 'node:test';
import { AbilityType, EFFECT_STRINGIFY_ID_ALPHABET, EFFECT_STRINGIFY_ID_TO_OBJECT_NAME, EFFECT_STRINGIFY_IDS, EffectObjectName, RETIRED_EFFECT_STRINGIFY_IDS, VariableType } from '../src/index.ts';

const PINNED_ABILITY_TYPE_KEYS = ['champion', 'item', 'effect', 'dragon'];

const PINNED_VARIABLE_TYPE_KEYS = ['physical', 'magic', 'adaptive', 'true', 'heal', 'shield', 'hpRegen', 'affectedByTenacity', 'affectedBySlowResist', 'magicShield'];

test('@lolcalc/shared serialization invariants', async (t) => {
	await t.test('AbilityType preserves existing key order for URL stringification', () => {
		const actualKeys = Object.keys(AbilityType);
		assert.deepStrictEqual(actualKeys.slice(0, PINNED_ABILITY_TYPE_KEYS.length), PINNED_ABILITY_TYPE_KEYS, 'Existing AbilityType keys must not be reordered or removed without bumping STATE_VERSION (append new keys at the end)');
	});

	await t.test('VariableType preserves existing key order for saved custom values', () => {
		const actualKeys = Object.keys(VariableType);
		assert.deepStrictEqual(actualKeys.slice(0, PINNED_VARIABLE_TYPE_KEYS.length), PINNED_VARIABLE_TYPE_KEYS, 'Existing VariableType keys must not be reordered or removed without bumping STATE_VERSION (append new keys at the end)');
	});

	await t.test('EFFECT_STRINGIFY_IDS maps every EffectObjectName to a unique, valid, non-retired ID', () => {
		const allowedChars = new Set(EFFECT_STRINGIFY_ID_ALPHABET);
		const retiredIds = new Set(RETIRED_EFFECT_STRINGIFY_IDS);
		const seenIds = new Map<string, string>();

		for (const objectName of Object.values(EffectObjectName)) {
			const stringifyId = EFFECT_STRINGIFY_IDS[objectName];
			assert.ok(typeof stringifyId === 'string' && stringifyId.length > 0, `Missing stringify ID for effect "${objectName}"`);

			for (const char of stringifyId) {
				assert.ok(allowedChars.has(char), `Effect "${objectName}" stringify ID "${stringifyId}" contains disallowed character "${char}"`);
			}

			assert.ok(!retiredIds.has(stringifyId), `Effect "${objectName}" reuses retired stringify ID "${stringifyId}"`);
			assert.ok(!seenIds.has(stringifyId), `Duplicate stringify ID "${stringifyId}" used by both "${seenIds.get(stringifyId)}" and "${objectName}"`);
			seenIds.set(stringifyId, objectName);

			assert.strictEqual(EFFECT_STRINGIFY_ID_TO_OBJECT_NAME[stringifyId], objectName);
		}
	});
});
