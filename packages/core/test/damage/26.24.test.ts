import test from 'node:test';
import type { IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { AbilityType, EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import fixture from '../fixtures/26.24.fixture.json' with { type: 'json' };
import { setupDamageSource, setupPatchFixture } from '../utils.ts';
import { assertAbilityDamage, assertBasicAttackDamage, assertEffectDamage, assertItemDamage, setupDamagePair } from './utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

test('Ivern W on-hit | dmg amps', async (t) => {
	const ivernBase: IOverrides<'Ivern'> = {
		level: 18,
		abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
		internalData: { applyW: 1 },
	};

	await t.test('shojin', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Ivern', ivernBase, 'TargetDummy');

		assertBasicAttackDamage(damageSource, { floor: { physical: 101, magic: 65, total: 166 } }, 'base');

		damageSource.items.value = [ITEMS_BY_NAME.shojin];

		assertBasicAttackDamage(damageSource, { floor: { physical: 156, magic: 60, total: 216 } }, 'shojin 0 stacks');

		(damageSource.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertAbilityDamage(damageSource, 'w', 'TotalDamage', { round: 67 }, 'shojin 4 stacks ability');
		assertBasicAttackDamage(damageSource, { floor: { magic: 67 } }, 'shojin 4 stacks basic attack');
	});

	await t.test('shojin, horizon, mandate', async () => {
		const { damageSource, refreshTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernBase,
				items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.imperialMandate],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 146, magic: 105, total: 251 } }, 'base');

		(damageSource.internalItemData.value as IInternalItemDataOf<'shojin' | 'horizonFocus' | 'imperialMandate'>) = {
			fWill: 1,
			hypershot: 1,
			command: 1,
		};
		refreshTarget();

		assertBasicAttackDamage(damageSource, { floor: { physical: 171, magic: 128 } }, 'shojin 1 + horizon focus + mandate');

		(damageSource.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertBasicAttackDamage(damageSource, { floor: { physical: 171, magic: 138 } }, 'shojin 4 + horizon focus + mandate');
	});

	await t.test("shojin, horizon, mandate, nashor's tooth, immortal path, muramana", async () => {
		const { damageSource, refreshTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernBase,
				roleQuest: 'mid',
				items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.muramana],
				internalItemData: { slay: 10 } satisfies IInternalItemDataOf<'immortalPath'>,
			},
			'TargetDummy',
		);

		assertItemDamage(damageSource, ITEM_NAME_TO_ID.nashorsTooth, 'TotalOnHitDamage', { floor: 54 }, 'nashor, base');
		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 140 }, 'brushmaker, base');
		/* in game shown `54.x nashor + 140.x brushmaker = 195 combined` */
		assertBasicAttackDamage(damageSource, { floor: { physical: 281, magic: 195, total: 476 }, round: { total: 477 } }, 'basic attack, base');

		/* triggered by hitting the target with Q, gave shojin stack but its amp doesn't apply on activating ability hit */
		(damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'shojin'>) = {
			...damageSource.internalItemData.value,
			command: 1,
			hypershot: 1,
		};
		refreshTarget();

		/* muramana has damage on abilities too, but it's currently implemented only for basic attacks with a roadmap future feature */
		assertAbilityDamage(damageSource, 'q', 'TotalDamage', { floor: 562 }, 'Q damage, horizon + mandate');
		assertItemDamage(damageSource, ITEM_NAME_TO_ID.muramana, 'AdditionalAbilityDamage', { floor: 90 }, 'muramana ability dmg, horizon + mandate');

		(damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'shojin'>) = {
			...damageSource.internalItemData.value,
			fWill: 4,
			command: 0,
			hypershot: 0,
		};
		refreshTarget();

		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 157 }, 'brushmaker, shojin 4');
		/* in game shown `54.x nashor + 157.x brushmaker = 212 combined` */
		assertBasicAttackDamage(damageSource, { floor: { physical: 281, magic: 212, total: 493 } }, 'basic attack, shojin 4');

		(damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'shojin'>) = {
			...damageSource.internalItemData.value,
			command: 1,
			hypershot: 1,
		};
		refreshTarget();

		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 182 }, 'brushmaker, shojin 4 + horizon + mandate');
		/* in game shown `64.x nashor + 182.x brushmaker = 247 combined` */
		assertBasicAttackDamage(damageSource, { floor: { physical: 329, magic: 247, total: 576 } }, 'basic attack, shojin 4 + horizon + mandate');
	});

	await t.test('actualizer', async () => {
		const { damageSource, refreshTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernBase,
				items: [ITEMS_BY_NAME.actualizer],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 101, magic: 92 } }, 'base');

		(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		refreshTarget();

		assertBasicAttackDamage(damageSource, { floor: { physical: 101, magic: 92 } }, "actualizer, doesn't do anything");
		assertAbilityDamage(damageSource, 'w', 'TotalDamage', { floor: 92 }, "actualizer, doesn't do anything (ability)");
		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 92 }, "actualizer, doesn't do anything (effect)");
	});

	/*
	 * In-game, ally Brushmaker ownership can flip between Ivern and the attacking ally (whichever client sees the blue magic number owns 100% of its damage amps).
	 * lolcalc picks whichever single owner yields higher damage (max(ally, ivern)).
	 */
	await t.test('externally applied brushmaker damage amps', async (t) => {
		const shards: NonNullable<IOverrides['runes']>['shards'] = {
			offensive: 'adaptive',
			flex: 'adaptive',
			defensive: 'health',
		};
		const neekoCommon: IOverrides<'Neeko'> = {
			level: 18,
			runes: { shards },
			roleQuest: 'mid',
			items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin],
		};
		const ivernCommon: IOverrides<'Ivern'> = {
			level: 9,
			runes: { shards },
			items: [ITEMS_BY_NAME.shojin],
			abilityLevels: { w: 5 },
		};

		await t.test('shojin', async () => {
			const { damageSource: neeko } = await setupDamagePair(fixture, 'Neeko', neekoCommon, 'TargetDummy');
			const ivern = await setupDamageSource(fixture, 'Ivern', ivernCommon);

			assertBasicAttackDamage(neeko, { floor: { physical: 156 }, round: { physical: 157 } }, 'raw basic attack, no effects');

			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
			await ivernWEffect.newDataPromise;

			/* 0 stacks on both: neeko owns -> 31 magic (+4% immortal path); ivern owns -> 30 magic, 186 total */
			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 31 } }, 'basic attack + brushmaker (neeko owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 31 }, 'brushmaker (neeko owns)');

			/* ivern 4 stacks, neeko 0: ivern owns -> 33 magic (+12% shojin), 190 total */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 33, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin (ivern owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 33 }, 'brushmaker + ivern 4 shojin (ivern owns)');

			/* ivern 4 stacks, neeko 2: neeko owns -> 33 magic (+4% IP + 6% shojin); ivern owns -> 33 magic (+12% shojin) */
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 2;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 33 } }, 'basic attack + brushmaker + ivern 4, neeko 2 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 33 }, 'brushmaker + ivern 4, neeko 2 shojin');

			/* ivern 0 stacks, neeko 4: neeko owns -> 34 magic (+4% IP + 12% shojin) */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 34 } }, 'basic attack + brushmaker + self 4 shojin (neeko owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + self 4 shojin (neeko owns)');

			/* both 4 stacks: only 1 shojin amp applies (neeko owns -> 34 magic) */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 34 } }, 'basic attack + brushmaker + both 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + both 4 shojin');
		});

		await t.test('actualizer', async () => {
			const { damageSource: neeko } = await setupDamagePair(fixture, 'Neeko', { ...neekoCommon, items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] }, 'TargetDummy');
			const ivern = await setupDamageSource(fixture, 'Ivern', { ...ivernCommon, items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] });

			assertBasicAttackDamage(neeko, { floor: { physical: 144 }, round: { physical: 145 } }, 'raw basic attack, no effects');

			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
			await ivernWEffect.newDataPromise;

			/* 0 stacks on both: neeko owns -> 42 magic (+4% IP); ivern owns -> 40.8 magic, 185 total */
			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 42 } }, 'basic attack + brushmaker (neeko owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 42 }, 'brushmaker (neeko owns)');

			/* ivern 4 stacks, neeko 0: ivern owns -> 45.7 magic (+12% shojin), 190 total */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin (ivern owns)');

			/* both 4 stacks: neeko owns -> 47 magic (+4% IP + 12% shojin; shojin not applied twice) */
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 47 } }, 'basic attack + brushmaker + both 4 shojin (neeko owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + both 4 shojin (neeko owns)');

			/* actualizer on either does nothing (with 4 shojin and with 0 shojin) */
			(neeko.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			(ivern.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 47 } }, 'basic attack + brushmaker + both 4 shojin + both actualizer');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + both 4 shojin + both actualizer');

			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 42 } }, 'basic attack + brushmaker + 0 shojin + both actualizer');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 42 }, 'brushmaker + 0 shojin + both actualizer');
		});
	});
});

test('Fizz passive flat reduction | basic attack + on-hit effects', async () => {
	const { damageSource } = await setupDamagePair(
		fixture,
		'Ivern',
		{
			level: 1,
			abilityLevels: { w: 1 },
			runes: {
				shards: {
					offensive: 'adaptive',
					flex: 'adaptive',
					defensive: 'health',
				},
			},
			items: [ITEMS_BY_NAME.witsEnd],
		},
		'Fizz',
		{ level: 1 },
	);

	/* each damage instance (AA, Wit's End, Nashor's, Muramana, Brushmaker) is reduced individually by Fizz's -4 flat reduction */
	assertBasicAttackDamage(damageSource, { floor: { physical: 36, magic: 31 } }, "wit's end");
	assertItemDamage(damageSource, ITEM_NAME_TO_ID.witsEnd, 'OnHitDamage', { floor: 31 }, "wit's end item");

	damageSource.internalData.value.applyW = 1;

	/* in-game shown: 36 phys + 31 magic, then 16 brushmaker missile (31.06 + 16.21 = 47.27) */
	assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 16 }, 'brushmaker');
	assertBasicAttackDamage(damageSource, { floor: { physical: 36, magic: 47 } }, "wit's end + brushmaker");

	damageSource.items.value = [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.muramana];
	damageSource.internalData.value.applyW = 0;

	/* in-game shown: 97 phys (AA + Muramana each -4) + 50 magic (Wit's End + Nashor's each -4) */
	assertBasicAttackDamage(damageSource, { floor: { physical: 97, magic: 50 } }, "wit's end, nashor's, muramana");

	damageSource.internalData.value.applyW = 1;

	/* + 34 brushmaker missile (50.53 + 34.39 = 84.92) */
	assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker with full build');
	assertBasicAttackDamage(damageSource, { floor: { physical: 97, magic: 84 } }, "wit's end, nashor's, muramana + brushmaker");
});
