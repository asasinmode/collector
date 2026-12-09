import assert from 'node:assert';
import test from 'node:test';
import type { IOverrides } from '@lolcalc/core/DamageSource';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { nextTick } from 'vue';
import fixture from '../fixtures/26.23.1.fixture.json' with { type: 'json' };
import { setupDamageSource, setupPatchFixture, typedPartialDeepStrictEqual } from '../utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

test('Briar, shards 211', async (t) => {
	const sourceCommon: IOverrides<'Briar'> = {
		runes: {
			shards: {
				offensive: 'cdrscaling',
				flex: 'movementspeed',
				defensive: 'tenacity',
			},
		},
	};

	await t.test('lvl 1 | bloodmail', async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail],
		});
		damageSource.currentHealth.value = 499;

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 123,
				abilityHaste: 8,
				moveSpeed: 349,
				hpRegen: 0,
				manaRegen: 0,
				tenacity: 15,
			},
			damageSource,
		);
		assert.equal(damageSource.maxHealth.value, 1175);
	});
});

test('Briar ad related passive items', async (t) => {
	const sourceCommon: IOverrides<'Briar'> = {
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	await t.test('bloodmail | partial hp', async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail],
		});
		damageSource.currentHealth.value = 564;

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 136,
			},
			damageSource,
		);
	});

	await t.test('bloodmail, endless hunger | full hp', async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.endlessHunger],
		});

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 191,
				abilityHaste: 22,
			},
			damageSource,
		);
	});

	await t.test('bloodmail, endless hunger | partial hp', async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.endlessHunger],
		});
		damageSource.currentHealth.value = 564;

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 206,
				abilityHaste: 24,
			},
			damageSource,
		);
	});

	await t.test("bloodmail, endless hunger, sterak's gage | full hp", async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.endlessHunger, ITEMS_BY_NAME.steraksGage],
		});

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 231,
				abilityHaste: 27,
				tenacity: 36,
			},
			damageSource,
		);
	});

	await t.test("bloodmail, endless hunger, sterak's gage | partial hp", async () => {
		const damageSource = await setupDamageSource(fixture, 'Briar', {
			...sourceCommon,
			items: [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.endlessHunger, ITEMS_BY_NAME.steraksGage],
		});
		damageSource.currentHealth.value = 518;

		typedPartialDeepStrictEqual(
			damageSource.computed.formattedStatTotals.value,
			{
				attackDamage: 254,
				abilityHaste: 30,
			},
			damageSource,
		);
	});
});

test('26.23 Belveth', async (t) => {
	const adaptiveShardsCommon: IOverrides<'Belveth'> = {
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'tenacity',
			},
		},
		internalData: { passiveStacks: 0, hasPassiveStack: 0 },
		currentAbilityResource: 0,
	};

	const nonAdaptiveShardsCommon: IOverrides<'Belveth'> = {
		level: 18,
		runes: {
			shards: {
				offensive: 'attackspeed',
				flex: 'movementspeed',
				defensive: 'tenacity',
			},
		},
		internalData: { passiveStacks: 0, hasPassiveStack: 0 },
		currentAbilityResource: 0,
	};

	await t.test('lvl 18, adaptive shards | bloodmail, bt', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			...adaptiveShardsCommon,
			level: 18,
			abilityLevels: { r: 3 },
			items: [ITEMS_BY_NAME.overlordsBloodmail],
		});

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		assert.strictEqual(damageSource.maxHealth.value, 3415);

		damageSource.currentHealth.value = 560;
		assert.strictEqual(damageSource.maxHealth.value, 3429);

		damageSource.items.value = [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.bloodthirster];
		damageSource.currentHealth.value = damageSource.maxHealth.value;
		await nextTick();
		assert.strictEqual(damageSource.maxHealth.value, 3540);

		damageSource.currentHealth.value = 294;
		assert.strictEqual(damageSource.maxHealth.value, 3567);
	});

	await t.test('lvl 6, adaptive shards | bloodmail, bt', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			...adaptiveShardsCommon,
			level: 6,
			abilityLevels: { r: 1 },
			items: [ITEMS_BY_NAME.overlordsBloodmail],
		});

		assert.strictEqual(damageSource.maxHealth.value, 1545);

		damageSource.currentHealth.value = damageSource.maxHealth.value;
		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		assert.strictEqual(damageSource.maxHealth.value, 1733);

		damageSource.currentHealth.value = 344;
		assert.strictEqual(damageSource.maxHealth.value, 1746);

		damageSource.items.value = [ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.bloodthirster];
		damageSource.currentHealth.value = damageSource.maxHealth.value;
		await nextTick();
		assert.strictEqual(damageSource.maxHealth.value, 1858);

		damageSource.currentHealth.value = 167;
		assert.strictEqual(damageSource.maxHealth.value, 1884);
	});

	await t.test('lvl 18, non-adaptive shards | bloodmail R1 & R3', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			...nonAdaptiveShardsCommon,
			abilityLevels: { r: 1 },
			items: [ITEMS_BY_NAME.overlordsBloodmail],
		});

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 139 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3103);

		damageSource.currentHealth.value = 1620;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 149 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3112);

		damageSource.currentHealth.value = 270;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 153 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3116);

		damageSource.abilityLevels.value.r = 3;
		damageSource.currentHealth.value = damageSource.maxHealth.value;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 147 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3415);

		damageSource.currentHealth.value = 2110;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 155 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3423);

		damageSource.currentHealth.value = 380;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 162 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3429);
	});

	await t.test('lvl 18, non-adaptive shards | bloodmail + sterak / spirit visage', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			...nonAdaptiveShardsCommon,
			abilityLevels: { r: 3 },
			items: [ITEMS_BY_NAME.steraksGage, ITEMS_BY_NAME.overlordsBloodmail],
		});

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 199 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3893);

		damageSource.currentHealth.value = 1809;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 215 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3910);

		damageSource.currentHealth.value = 403;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 219 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3916);

		damageSource.items.value = [ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.overlordsBloodmail];
		damageSource.currentHealth.value = damageSource.maxHealth.value;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 157 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3830);

		damageSource.currentHealth.value = 1644;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 170 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3843);

		damageSource.currentHealth.value = 100;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 173 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3846);
	});

	await t.test('lvl 18, adaptive shards | riftmaker + rabadon adaptive force check', async () => {
		const coreItems = [ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.bloodthirster, ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.ravenousHydra];
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			...adaptiveShardsCommon,
			level: 18,
			abilityLevels: { r: 3 },
			items: coreItems,
		});

		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'abilityPower' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 301, abilityPower: 293 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 2715 /* game shows 2716, see about page known discrepancies */);

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'abilityPower' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 301, abilityPower: 322 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3835 /* game shows 3836 */);

		/* + kraken slayer: R off -> AD, R on -> R HP -> Riftmaker -> Rabadon flips adaptive to AP */
		damageSource.currentAbilityResource.value = 0;
		damageSource.items.value = [...coreItems, ITEMS_BY_NAME.krakenSlayer];
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'attackDamage' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 356, abilityPower: 269 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 2715 /* game shows 2716 */);

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'abilityPower' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 346, abilityPower: 323 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3903);

		/* + guardian angel: R off -> AD, R on -> stays AD (only Rabadon's share of Riftmaker AP counts, not Riftmaker's base AP) */
		damageSource.currentAbilityResource.value = 0;
		damageSource.items.value = [...coreItems, ITEMS_BY_NAME.ga];
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'attackDamage' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 366, abilityPower: 269 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 2715 /* game shows 2716 */);

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'attackDamage' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 366, abilityPower: 300 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3918);
	});

	await t.test('lvl 18, adaptive + health shards | riftmaker + rabadon + bloodmail + swiftmarch + mid quest + 1 cloud', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			level: 18,
			abilityLevels: { r: 3 },
			runes: {
				shards: {
					offensive: 'adaptive',
					flex: 'adaptive',
					defensive: 'health',
				},
			},
			internalData: { passiveStacks: 0, hasPassiveStack: 0 },
			currentAbilityResource: 0,
			roleQuest: 'mid',
			dragonStacks: ['Cloud', 'Cloud'],
			internalDragonData: { isOOC: 1 },
			items: [ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.swiftmarch],
		});

		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 150, abilityPower: 358 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3330 /* game shows 3331, see about page known discrepancies */);

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 175, abilityPower: 383 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 4251);

		damageSource.internalDragonData.value.isOOC = 0;
		damageSource.currentHealth.value = 870;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 193, abilityPower: 381 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 4269);

		/* 383 AP reflects OOC Cloud MS active; with isOOC = 0 AP is 381 while AD (183) and HP (4259) are unchanged */
		damageSource.internalDragonData.value.isOOC = 1;
		damageSource.currentHealth.value = 2880;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 183, abilityPower: 383 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 4259);
	});

	await t.test('lvl 18, adaptive + ms + tenacity shards | swiftmarch (AD) + mid quest + bloodmail', async () => {
		const damageSource = await setupDamageSource(fixture, 'Belveth', {
			level: 18,
			abilityLevels: { r: 3 },
			runes: {
				shards: {
					offensive: 'adaptive',
					flex: 'movementspeed',
					defensive: 'tenacity',
				},
			},
			internalData: { passiveStacks: 0, hasPassiveStack: 0 },
			currentAbilityResource: 0,
			roleQuest: 'mid',
			items: [ITEMS_BY_NAME.swiftmarch],
		});

		typedPartialDeepStrictEqual(damageSource.stats.value.meta, { adaptiveForceStat: 'attackDamage' }, damageSource);
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 100 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 2365 /* game shows 2366, see about page known discrepancies */);

		damageSource.currentAbilityResource.value = 1;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 100 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 2765 /* game shows 2766 */);

		damageSource.items.value = [ITEMS_BY_NAME.swiftmarch, ITEMS_BY_NAME.overlordsBloodmail];
		damageSource.currentHealth.value = damageSource.maxHealth.value;
		await nextTick();
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 171 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3415);

		damageSource.currentHealth.value = 470;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 189 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3429);

		damageSource.currentHealth.value = 2580;
		typedPartialDeepStrictEqual(damageSource.computed.formattedStatTotals.value, { attackDamage: 177 }, damageSource);
		assert.strictEqual(damageSource.maxHealth.value, 3420);
	});
});
