import assert from 'node:assert';
import test from 'node:test';
import type { IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { AbilityType, EffectObjectName } from '@lolcalc/shared';
import fixture from '../fixtures/16.16.fixture.json' with { type: 'json' };
import { overridesAppliedEffect, setupDamageSource, setupPatchFixture, typedPartialDeepStrictEqual } from '../utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

test('Rell passive steal / Rammus W when shredded', async (t) => {
	const runes: IOverrides['runes'] = {
		shards: {
			offensive: 'cdrscaling',
			flex: 'healthscaling',
			defensive: 'healthscaling',
		},
	};
	const rellCommonItems = [ITEMS_BY_NAME.blackCleaver, ITEMS_BY_NAME.bloodlettersCurse, ITEMS_BY_NAME.malignance];
	const rammusJakShoOverrides: IOverrides<'Rammus'> = {
		level: 5,
		items: [ITEMS_BY_NAME.jakSho],
		dragonStacks: ['Mountain', 'Mountain'],
	};

	async function setupRellAndRammus(rammusOverrides: IOverrides<'Rammus'> = {}, rellOverrides: IOverrides<'Rell'> = {}) {
		const rell = await setupDamageSource(fixture, 'Rell', {
			level: 18,
			runes,
			items: rellCommonItems,
			dragonStacks: ['Mountain', 'Mountain'],
			internalData: { passiveStacksOnTarget: 5 },
			...rellOverrides,
		});

		/* add 1 stack of carve and vile decay to Rammus initially, then Rell effect because that's the order they are applied in in-game. Rell snapshots the reduced stats */
		const rammus = await setupDamageSource(fixture, 'Rammus', {
			level: 2,
			runes,
			items: [],
			abilityLevels: { w: 1 },
			appliedEffects: [overridesAppliedEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.blackCleaverCarve), [1]), overridesAppliedEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.bloodletterVileDecay), [1])],
			...rammusOverrides,
		});

		rell.calculationDamageTarget.value = rammus;

		/* adding the effect now snapshots the resists reduced by the items */
		const rellPEffect = rammus.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.rellPBreakMold), undefined, undefined, rell, rell.champion.value!);
		await rellPEffect.newDataPromise;

		/* Rell then attacks Rammus until effects are fully stacked */
		rammus.getEffect(EffectObjectName.blackCleaverCarve)![0]!.data.value[0] = 5;
		rammus.getEffect(EffectObjectName.bloodletterVileDecay)![0]!.data.value[0] = 4;
		rellPEffect.data.value[0] = 5;

		return { rell, rammus };
	}

	await t.test('base', async () => {
		const { rell, rammus } = await setupRellAndRammus();

		typedPartialDeepStrictEqual(
			rammus.computed.formattedStatTotals.value,
			{
				attackDamage: 71,
				armor: 16,
				magicResist: 13,
			},
			rammus,
			'rammus shredded',
		);
		typedPartialDeepStrictEqual(
			rell.computed.formattedStatTotals.value,
			{
				armor: 124,
				magicResist: 81,
			},
			rell,
			'rell with stolen resists',
		);

		rammus.internalData.value.defensiveCurl = 1;

		typedPartialDeepStrictEqual(
			rammus.computed.formattedStatTotals.value,
			{
				attackDamage: 79,
				armor: 46,
				magicResist: 35,
			},
			rammus,
			'rammus with W while shredded',
		);
	});

	await t.test("Rammus has jak'sho", async () => {
		const { rell, rammus } = await setupRellAndRammus(rammusJakShoOverrides);
		(rammus.internalItemData.value as IInternalItemDataOf<'jakSho'>).vbResistance = 1;

		typedPartialDeepStrictEqual(
			rammus.computed.formattedStatTotals.value,
			{
				attackDamage: 93,
				armor: 68,
				magicResist: 60,
			},
			rammus,
			'rammus shredded',
		);
		typedPartialDeepStrictEqual(
			rell.computed.formattedStatTotals.value,
			{
				armor: 124,
				magicResist: 81,
			},
			rell,
			'rell with stolen resists',
		);

		rammus.internalData.value.defensiveCurl = 1;

		typedPartialDeepStrictEqual(
			rammus.computed.formattedStatTotals.value,
			{
				attackDamage: 107,
				armor: 123,
				magicResist: 103,
			},
			rammus,
			"rammus with W and Jak'Sho while shredded",
		);
	});

	await t.test("both have jak'sho", async () => {
		const { rell, rammus } = await setupRellAndRammus(rammusJakShoOverrides, {
			items: [...rellCommonItems, ITEMS_BY_NAME.jakSho],
			internalItemData: { vbResistance: 1 } satisfies IInternalItemDataOf<'jakSho'>,
		});
		(rammus.internalItemData.value as IInternalItemDataOf<'jakSho'>).vbResistance = 1;

		typedPartialDeepStrictEqual(
			rammus.computed.formattedStatTotals.value,
			{
				attackDamage: 93,
				armor: 68,
				magicResist: 60,
			},
			rammus,
			'rammus shredded',
		);
		typedPartialDeepStrictEqual(
			rell.computed.formattedStatTotals.value,
			{
				armor: 194,
				magicResist: 150,
			},
			rell,
			"rell with stolen resists and jak'sho",
		);
	});
});

test('Ryze passive interactions', async (t) => {
	const sourceCommon: IOverrides<'Ryze'> = {
		level: 1,
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	await t.test('base', async (t) => {
		await t.test('blackfire torch', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.blackfireTorch],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					abilityPower: 98,
				},
				damageSource,
			);
			assert.equal(damageSource.maxAbilityResource.value, 988);
		});

		await t.test('blackfire torch, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.blackfireTorch, ITEMS_BY_NAME.rabadon],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					abilityPower: 296,
				},
				damageSource,
			);
			assert.equal(damageSource.maxAbilityResource.value, 1166);
		});

		await t.test('blackfire torch, seraph', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.blackfireTorch, ITEMS_BY_NAME.seraphsEmbrace],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					abilityPower: 208,
				},
				damageSource,
			);
			assert.equal(damageSource.maxAbilityResource.value, 2295);
		});

		await t.test('blackfire torch, seraph, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.blackfireTorch, ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.rabadon],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					abilityPower: 451,
				},
				damageSource,
			);
			assert.equal(damageSource.maxAbilityResource.value, 2757);
		});

		await t.test('blackfire torch+, seraph, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.blackfireTorch, ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.rabadon],
				internalItemData: { bBlaze: 1 } satisfies IInternalItemDataOf<'blackfireTorch'>,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					abilityPower: 466,
				},
				damageSource,
			);
			assert.equal(damageSource.maxAbilityResource.value, 2785);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 182,
					abilityPower: 395,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 1881);
			assert.equal(damageSource.maxAbilityResource.value, 4604);
		});

		await t.test('seraph, muramana, fimbulwinter, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.overlordsBloodmail],
				currentHealth: 848,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 275,
					abilityPower: 139,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2304);
			assert.equal(damageSource.maxAbilityResource.value, 3759);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.overlordsBloodmail],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 257,
					abilityPower: 395,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2431);
			assert.equal(damageSource.maxAbilityResource.value, 4604);
		});

		await t.test('seraph, muramana, fimbulwinter, riftmaker', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.riftmaker],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 174,
					abilityPower: 267,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2167);
			assert.equal(damageSource.maxAbilityResource.value, 4179);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, bloodmail, riftmaker', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...sourceCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.riftmaker],
				currentHealth: 1232,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 306,
					abilityPower: 559,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2862);
			assert.equal(damageSource.maxAbilityResource.value, 5143);
		});
	});

	const dragonCommon: IOverrides = {
		...sourceCommon,
		dragonStacks: ['Infernal', 'Infernal', 'Infernal', 'Infernal'],
	};

	await t.test('4x infernal', async (t) => {
		await t.test('seraph, muramana, fimbulwinter', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...dragonCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 188,
					abilityPower: 179,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 1774);
			assert.equal(damageSource.maxAbilityResource.value, 3890);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...dragonCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 207,
					abilityPower: 436,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 1901);
			assert.equal(damageSource.maxAbilityResource.value, 4737);
		});

		await t.test('seraph, muramana, fimbulwinter, riftmaker', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...dragonCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.riftmaker],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 197,
					abilityPower: 301,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2185);
			assert.equal(damageSource.maxAbilityResource.value, 4294);
		});

		await t.test('seraph, muramana, fimbulwinter, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...dragonCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.overlordsBloodmail],
				currentHealth: 712,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 309,
					abilityPower: 157,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2313);
			assert.equal(damageSource.maxAbilityResource.value, 3818);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, riftmaker, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...dragonCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.overlordsBloodmail],
				currentHealth: 870,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 351,
					abilityPower: 616,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2891);
			assert.equal(damageSource.maxAbilityResource.value, 5334);
		});
	});

	const questCommon: IOverrides = {
		...dragonCommon,
		roleQuest: 'mid',
	};

	await t.test('4x infernal & mid quest', async (t) => {
		await t.test('seraph, muramana, fimbulwinter', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 199,
					abilityPower: 193,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 1781);
			assert.equal(damageSource.maxAbilityResource.value, 3936);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 221,
					abilityPower: 463,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 1915);
			assert.equal(damageSource.maxAbilityResource.value, 4827);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, riftmaker', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.riftmaker],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 235,
					abilityPower: 637,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2351);
			assert.equal(damageSource.maxAbilityResource.value, 5401);
		});

		await t.test('seraph, muramana, fimbulwinter, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.overlordsBloodmail],
				currentHealth: 717,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 330,
					abilityPower: 169,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2319);
			assert.equal(damageSource.maxAbilityResource.value, 3859);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, riftmaker, bloodmail', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.overlordsBloodmail],
				currentHealth: 1161,
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 373,
					abilityPower: 656,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2910);
			assert.equal(damageSource.maxAbilityResource.value, 5463);
		});

		await t.test('seraph, muramana, fimbulwinter, rabadon, riftmaker, swiftmarch', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.swiftmarch],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 237,
					abilityPower: 671,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2368);
			assert.equal(damageSource.maxAbilityResource.value, 5515);
		});

		await t.test('seraph, muramana, fimbulwinter, bloodmail, riftmaker, swiftmarch', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.swiftmarch],
			});

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 314,
					abilityPower: 366,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2767);
			assert.equal(damageSource.maxAbilityResource.value, 4509);
		});

		await t.test('seraph, muramana, fimbulwinter, bloodmail+, riftmaker, swiftmarch', async () => {
			const damageSource = await setupDamageSource(fixture, 'Ryze', {
				...questCommon,
				items: [ITEMS_BY_NAME.seraphsEmbrace, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.fimbulwinter, ITEMS_BY_NAME.overlordsBloodmail, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.swiftmarch],
				currentHealth: 955,
			});
			(damageSource.internalItemData.value as IInternalItemDataOf<'overlordsBloodmail'>).retribution = damageSource.stats.value.variables.bloodmailRetribution;
			(damageSource.internalItemData.value as IInternalItemDataOf<'overlordsBloodmail'>).tyranny = damageSource.stats.value.variables.bloodmailTyranny;

			typedPartialDeepStrictEqual(
				damageSource.computed.formattedStatTotals.value,
				{
					attackDamage: 371,
					abilityPower: 316,
				},
				damageSource,
			);
			assert.equal(damageSource.maxHealth.value, 2742);
			assert.equal(damageSource.maxAbilityResource.value, 4342);
		});
	});
});
