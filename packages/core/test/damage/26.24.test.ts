import assert from 'node:assert';
import test from 'node:test';
import { computeEffectResultVariables } from '@lolcalc/core/DamageSource.ts';
import type { DamageSource, IOverrides } from '@lolcalc/core/DamageSource.ts';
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

test('Flat pre-resist reduction | basic attack + on-hit effects', async (t) => {
	const ivernLvl1: IOverrides<'Ivern'> = {
		level: 1,
		abilityLevels: { w: 1 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	await t.test('Fizz passive', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernLvl1,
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

	await t.test('Amumu E passive', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernLvl1,
				items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.muramana],
			},
			'Amumu',
			{ level: 2, abilityLevels: { e: 1 } },
		);

		/* in-game shown: 89 phys (AA + Muramana each reduced by Amumu E rank 1 -5) + 55 magic */
		assertBasicAttackDamage(damageSource, { floor: { physical: 89, magic: 55 } }, "wit's end, nashor's, muramana");

		damageSource.internalData.value.applyW = 1;

		/* + 37 brushmaker missile (55.97 + 37.01 = 92.98) */
		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 37 }, 'brushmaker');
		assertBasicAttackDamage(damageSource, { floor: { physical: 89, magic: 92 } }, "wit's end, nashor's, muramana + brushmaker");
	});
});

test('On-hit items | consecutive hits on 5000 HP dummy', async (t) => {
	const ivernLvl1: IOverrides<'Ivern'> = {
		level: 1,
		abilityLevels: { w: 1 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};
	const dummy5k: IOverrides<'TargetDummy'> = {
		currentHealth: 5000,
		internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
	};

	interface IConsecutiveHitExpectation {
		phys: number;
		magic?: number;
		brushmaker?: number;
		remainingHp: number;
		krakenProc?: boolean;
		terminusDarkStacks?: number;
	}

	function assertConsecutiveHits(damageSource: DamageSource, damageTarget: DamageSource, hits: IConsecutiveHitExpectation[]) {
		const hasKraken = damageSource.items.value.some((item) => item?.id === ITEM_NAME_TO_ID.krakenSlayer);
		for (let i = 0; i < hits.length; i++) {
			const hit = hits[i]!;
			const label = `hit ${i + 1}`;
			if (hit.terminusDarkStacks !== undefined) {
				(damageSource.internalItemData.value as IInternalItemDataOf<'terminus'>).jxtpD = hit.terminusDarkStacks;
			}

			const normal = damageSource.basicAttackVars.value.normal;
			const krakenDamage = hasKraken ? (damageSource.computed.items.value.find((item) => item?.item.id === ITEM_NAME_TO_ID.krakenSlayer)?.variables.get('Damage')?.value as number) : 0;
			const procKraken = hit.krakenProc ? krakenDamage : 0;

			assert.strictEqual(Math.floor(normal.physical + procKraken), hit.phys, `${label} physical (${normal.physical + procKraken})`);
			if (hit.brushmaker !== undefined) {
				assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: hit.brushmaker }, `${label} brushmaker`);
				if (hit.magic !== undefined) {
					const brushDamage = computeEffectResultVariables(damageSource, EffectObjectName.ivernWBrushmaker)?.get('OnHitDamage')?.value as number;
					assert.strictEqual(Math.floor(normal.magic - brushDamage), hit.magic, `${label} non-brushmaker magic (${normal.magic - brushDamage})`);
				}
			} else if (hit.magic !== undefined) {
				assert.strictEqual(Math.floor(normal.magic), hit.magic, `${label} magic (${normal.magic})`);
			}

			/* verify dps includes botrk (1x) + kraken (1/AttackCount) at current target hp */
			const expectedDps = (normal.total + (hasKraken ? krakenDamage / ITEMS_BY_NAME.krakenSlayer.dataValues.AttackCount : 0)) * damageSource.stats.value.total.attackSpeed;
			assert.ok(Math.abs(normal.dps - expectedDps) < 1e-9, `${label} dps (${normal.dps} vs ${expectedDps})`);

			damageTarget.currentHealth.value -= normal.total + procKraken;
			assert.strictEqual(Math.ceil(damageTarget.currentHealth.value), hit.remainingHp, `${label} remaining hp (${damageTarget.currentHealth.value})`);
		}
	}

	await t.test("base (wit's end, nashor, muramana)", async () => {
		const { damageSource, damageTarget } = await setupDamagePair(fixture, 'Ivern', { ...ivernLvl1, items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.muramana] }, 'TargetDummy', dummy5k);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 131, magic: 74, remainingHp: 4794 },
			{ phys: 131, magic: 74, remainingHp: 4588 },
			{ phys: 131, magic: 74, remainingHp: 4382 },
			{ phys: 131, magic: 74, remainingHp: 4176 },
			{ phys: 131, magic: 74, remainingHp: 3970 },
			{ phys: 131, magic: 74, remainingHp: 3764 },
		]);
	});

	await t.test('base with brushmaker', async () => {
		const { damageSource, damageTarget } = await setupDamagePair(fixture, 'Ivern', { ...ivernLvl1, internalData: { applyW: 1 }, items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.muramana] }, 'TargetDummy', dummy5k);

		/* hit 6 is exact 3467.0 (in-game displayed 3468 from float ceiling on .0) */
		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 4745 },
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 4489 },
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 4234 },
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 3978 },
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 3723 },
			{ phys: 131, magic: 74, brushmaker: 49, remainingHp: 3467 },
		]);
	});

	await t.test('kraken', async () => {
		const { damageSource, damageTarget } = await setupDamagePair(fixture, 'Ivern', { ...ivernLvl1, items: [ITEMS_BY_NAME.krakenSlayer] }, 'TargetDummy', dummy5k);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 105, remainingHp: 4895 },
			{ phys: 105, remainingHp: 4789 },
			{ phys: 229, krakenProc: true, remainingHp: 4559 },
			{ phys: 105, remainingHp: 4453 },
			{ phys: 105, remainingHp: 4348 },
			{ phys: 237, krakenProc: true, remainingHp: 4110 },
		]);
	});

	await t.test('botrk', async () => {
		const { damageSource, damageTarget } = await setupDamagePair(fixture, 'Ivern', { ...ivernLvl1, items: [ITEMS_BY_NAME.botrk] }, 'TargetDummy', dummy5k);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 400, remainingHp: 4600 },
			{ phys: 376, remainingHp: 4223 },
			{ phys: 354, remainingHp: 3869 },
			{ phys: 332, remainingHp: 3536 },
			{ phys: 312, remainingHp: 3223 },
			{ phys: 294, remainingHp: 2929 },
		]);
	});

	await t.test('botrk, kraken', async () => {
		const { damageSource, damageTarget } = await setupDamagePair(fixture, 'Ivern', { ...ivernLvl1, items: [ITEMS_BY_NAME.botrk, ITEMS_BY_NAME.krakenSlayer] }, 'TargetDummy', dummy5k);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 445, remainingHp: 4555 },
			{ phys: 419, remainingHp: 4136 },
			{ phys: 529, krakenProc: true, remainingHp: 3606 },
			{ phys: 362, remainingHp: 3244 },
			{ phys: 340, remainingHp: 2904 },
			{ phys: 477, krakenProc: true, remainingHp: 2426 },
		]);
	});

	await t.test("botrk, kraken, nashor, wit's end, muramana", async () => {
		const { damageSource, damageTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{ ...ivernLvl1, items: [ITEMS_BY_NAME.botrk, ITEMS_BY_NAME.krakenSlayer, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.muramana] },
			'TargetDummy',
			dummy5k,
		);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 527, magic: 72, remainingHp: 4401 },
			{ phys: 491, magic: 72, remainingHp: 3838 },
			{ phys: 598, magic: 72, krakenProc: true, remainingHp: 3168 },
			{ phys: 417, magic: 72, remainingHp: 2678 },
			{ phys: 387, magic: 72, remainingHp: 2219 },
			{ phys: 530, magic: 72, krakenProc: true, remainingHp: 1616 },
		]);
	});

	await t.test("botrk, kraken, nashor, wit's end, muramana, terminus", async () => {
		const { damageSource, damageTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{ ...ivernLvl1, items: [ITEMS_BY_NAME.botrk, ITEMS_BY_NAME.krakenSlayer, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.terminus] },
			'TargetDummy',
			dummy5k,
		);

		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 557, magic: 128, remainingHp: 4314 },
			{ phys: 516, magic: 128, remainingHp: 3669 },
			{ phys: 621, magic: 128, krakenProc: true, remainingHp: 2919 },
			{ phys: 432, magic: 128, remainingHp: 2358 },
			{ phys: 398, magic: 128, remainingHp: 1830 },
			{ phys: 544, magic: 128, krakenProc: true, remainingHp: 1157 },
		]);
	});

	await t.test('same 6 items, dummy has 100 resists', async () => {
		const { damageSource, damageTarget } = await setupDamagePair(
			fixture,
			'Ivern',
			{ ...ivernLvl1, items: [ITEMS_BY_NAME.botrk, ITEMS_BY_NAME.krakenSlayer, ITEMS_BY_NAME.nashorsTooth, ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.terminus] },
			'TargetDummy',
			{ currentHealth: 5000, internalData: { hp: 5000, armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'] },
		);

		/* Terminus alternates Light/Dark; Dark pen stacks apply from hits 3 (10%) and 5 (20%) */
		assertConsecutiveHits(damageSource, damageTarget, [
			{ phys: 278, magic: 64, terminusDarkStacks: 0, remainingHp: 4657 },
			{ phys: 268, magic: 64, terminusDarkStacks: 0, remainingHp: 4325 },
			{ phys: 341, magic: 67, krakenProc: true, terminusDarkStacks: 1, remainingHp: 3915 },
			{ phys: 258, magic: 67, terminusDarkStacks: 1, remainingHp: 3588 },
			{ phys: 262, magic: 71, terminusDarkStacks: 2, remainingHp: 3254 },
			{ phys: 335, magic: 71, krakenProc: true, terminusDarkStacks: 2, remainingHp: 2847 },
		]);
	});
});

test('dmg mults block 10 | Warwick passive on-hit damage', async (t) => {
	const warwickBase: IOverrides<'Warwick'> = {
		level: 18,
	};

	const warwickLowHp: IOverrides<'Warwick'> = {
		...warwickBase,
		currentHealth: 900,
	};

	const dummy100Resists: IOverrides<'TargetDummy'> = {
		internalData: { armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'],
	};

	const dummyLowHp: IOverrides<'TargetDummy'> = {
		currentHealth: 300,
	};

	const celestialActive = {
		mbReduction: 1,
		mbSlow: 0,
	} satisfies IInternalItemDataOf<'celestialOpposition'>;

	await t.test('10A-0 / 10A-1 | baseline on plain dummy', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy');

		assertBasicAttackDamage(damageSource, { floor: { physical: 107, magic: 55 } }, '10A-0 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 55 }, '10A-0 passive');
	});

	await t.test('10A-2 | 100 armor & MR dummy', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy', dummy100Resists);

		assertBasicAttackDamage(damageSource, { floor: { physical: 53, magic: 27 } }, '10A-2 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 27 }, '10A-2 passive');
	});

	await t.test('10A-3 / 10A-4 | Haunting Guise + Riftmaker (plain and 100 resists)', async () => {
		const guiseRiftmaker: IOverrides<'Warwick'> = {
			...warwickLowHp,
			items: [ITEMS_BY_NAME.hauntingGuise, ITEMS_BY_NAME.riftmaker],
			internalItemData: { madness: 3, corruption: 4 } satisfies IInternalItemDataOf<'hauntingGuise' | 'riftmaker'>,
		};

		const { damageSource } = await setupDamagePair(fixture, 'Warwick', guiseRiftmaker, 'TargetDummy');
		assertBasicAttackDamage(damageSource, { floor: { physical: 122, magic: 75 } }, '10A-3 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 75 }, '10A-3 passive');

		const { damageSource: vs100 } = await setupDamagePair(fixture, 'Warwick', guiseRiftmaker, 'TargetDummy', dummy100Resists);
		assertBasicAttackDamage(vs100, { floor: { physical: 61, magic: 37 } }, '10A-4 AA');
		assertAbilityDamage(vs100, 'passive', 'OnHitDamage', { floor: 37 }, '10A-4 passive');
	});

	await t.test('10A-5 | Abyssal Mask', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.abyssalMask],
				internalItemData: { unmake: 1 } satisfies IInternalItemDataOf<'abyssalMask'>,
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 107, magic: 61 } }, '10A-5 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 61 }, '10A-5 passive');
	});

	await t.test('10A-6 | Shadowflame (< 40% HP dummy)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.shadowflame],
			},
			'TargetDummy',
			dummyLowHp,
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 107 }, round: { magic: 79 } }, '10A-6 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { round: 79 }, '10A-6 passive');
	});

	await t.test('10A-7 | Celestial Opposition on dummy', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActive,
		});

		assertBasicAttackDamage(damageSource, { floor: { physical: 69, magic: 35 } }, '10A-7 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 35 }, '10A-7 passive');
	});

	await t.test('10A-8 / 10A-9 | Shojin 4 stacks boosts passive on-hit damage', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.shojin],
				internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'>,
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 152, magic: 69 } }, '10A-8 AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 69 }, '10A-8 passive');
	});

	await t.test('10B-2 / 10B-3 | Actualizer active does NOT boost passive on-hit damage', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.actualizer],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 107, magic: 64 } }, '10B-2 AA (Actualizer inactive)');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 64 }, '10B-2 passive');

		(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		assertBasicAttackDamage(damageSource, { floor: { physical: 107, magic: 64 } }, '10B-3 AA (Actualizer active)');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 64 }, '10B-3 passive');
	});

	await t.test('10B-5 / 10B-6 / 10B-7 / 10B-8 | Chemtech Soul (+ Actualizer inactive/active)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				dragonSoul: 'Chemtech',
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 121, magic: 62 } }, '10B-5/6 Chemtech AA');
		assertAbilityDamage(damageSource, 'passive', 'OnHitDamage', { floor: 62 }, '10B-5/6 Chemtech passive');

		const { damageSource: withActualizer } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				dragonSoul: 'Chemtech',
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(withActualizer, { floor: { physical: 121, magic: 72 } }, '10B-7 AA (Actualizer inactive)');
		(withActualizer.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		assertBasicAttackDamage(withActualizer, { floor: { physical: 121, magic: 72 } }, '10B-8 AA (Actualizer active)');
	});
});

test('dmg mults block M7 | Kassadin passive (-10% magic damage taken)', async (t) => {
	const neekoBase: IOverrides<'Neeko'> = {
		level: 18,
		abilityLevels: { e: 5 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: undefined,
			},
		},
	};

	const kassadinLvl18: IOverrides<'Kassadin'> = {
		level: 18,
	};

	await t.test('M7-0 | Kassadin lvl 1 baseline (AA and E)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Kassadin', { level: 1 });

		assertBasicAttackDamage(damageSource, { floor: { physical: 74 } }, 'M7-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 160 }, 'M7-0 E');
	});

	await t.test('M7-1 | Kassadin lvl 18 + Celestial Opposition', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Kassadin', {
			...kassadinLvl18,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: { mbReduction: 1, mbSlow: 0 } satisfies IInternalItemDataOf<'celestialOpposition'>,
		});

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 89 }, 'M7-1 E');
	});

	await t.test('M7-2 | Kassadin lvl 18 + Abyssal Mask (on attacker)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.abyssalMask],
				internalItemData: { unmake: 1 } satisfies IInternalItemDataOf<'abyssalMask'>,
			},
			'Kassadin',
			kassadinLvl18,
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 153 }, 'M7-2 E');
	});

	await t.test('M7-3 / M7-4 | Kassadin lvl 18 (< 40% HP) + Shadowflame (+ Abyssal Mask)', async () => {
		const kassadinLowHp: IOverrides<'Kassadin'> = {
			...kassadinLvl18,
			currentHealth: 500,
		};

		const { damageSource: withSf } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.shadowflame],
			},
			'Kassadin',
			kassadinLowHp,
		);
		assertAbilityDamage(withSf, 'e', 'BaseDamage', { round: 239 }, 'M7-3 E');

		const { damageSource: withSfAbyssal } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.abyssalMask],
				internalItemData: { unmake: 1 } satisfies IInternalItemDataOf<'abyssalMask'>,
			},
			'Kassadin',
			kassadinLowHp,
		);
		assertAbilityDamage(withSfAbyssal, 'e', 'BaseDamage', { round: 268 }, 'M7-4 E');
	});

	await t.test("M7-5 | Kassadin lvl 18 + Wit's End on-hit magic", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.witsEnd],
			},
			'Kassadin',
			kassadinLvl18,
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 47, magic: 26 } }, 'M7-5 AA');
	});
});
