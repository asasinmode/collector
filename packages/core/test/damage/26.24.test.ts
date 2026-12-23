import assert from 'node:assert';
import test from 'node:test';
import type { IBasicAttackVarsOptions } from '@lolcalc/core/calculate/damage.ts';
import { sourceDamageBasicAttackVars } from '@lolcalc/core/calculate/damage.ts';
import { computeEffectResultVariables } from '@lolcalc/core/DamageSource.ts';
import type { DamageSource, IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEM_SPECIFICS } from '@lolcalc/core/specifics/item.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { AbilityType, EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import fixture from '../fixtures/26.24.fixture.json' with { type: 'json' };
import { setupDamageSource, setupPatchFixture } from '../utils.ts';
import { assertAbilityDamage, assertBasicAttackDamage, assertEffectDamage, assertItemDamage, assertRoundedHit, setupDamagePair } from './utils.ts';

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
	 * in-game, ally Brushmaker uses Ivern's multipliers and magic penetration on all non-killing hits (default in lolcalc)
	 * on a killing blow (or against a 0 HP practice dummy), kill-credit redirection transfers multipliers and penetration to the attacking ally (`killingBlow: true`)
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

			/* 0 stacks on both: non-killing (ivern owns) -> 30 magic, 186 total; killing blow (neeko owns) -> 31 magic (+4% immortal path) */
			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 30, total: 186 } }, 'basic attack + brushmaker (ivern owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 30 }, 'brushmaker (ivern owns)');
			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 31 } }, 'basic attack + brushmaker (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 31 }, 'brushmaker (killing blow, neeko owns)', { killingBlow: true });

			/* ivern 4 stacks, neeko 0: non-killing (ivern owns) -> 33 magic (+12% shojin), 190 total */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 33, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin (ivern owns)');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 33 }, 'brushmaker + ivern 4 shojin (ivern owns)');

			/* ivern 4 stacks, neeko 2: killing blow (neeko owns) -> 33 magic (+4% IP + 6% shojin) */
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 2;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 33 } }, 'basic attack + brushmaker + ivern 4, neeko 2 shojin (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 33 }, 'brushmaker + ivern 4, neeko 2 shojin (killing blow, neeko owns)', { killingBlow: true });

			/* ivern 0 stacks, neeko 4: killing blow (neeko owns) -> 34 magic (+4% IP + 12% shojin) */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 34 } }, 'basic attack + brushmaker + self 4 shojin (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + self 4 shojin (killing blow, neeko owns)', { killingBlow: true });

			/* both 4 stacks: only 1 shojin amp applies (killing blow, neeko owns -> 34 magic) */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 156, magic: 34 } }, 'basic attack + brushmaker + both 4 shojin (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + both 4 shojin (killing blow, neeko owns)', { killingBlow: true });
		});

		await t.test('actualizer', async () => {
			const { damageSource: neeko } = await setupDamagePair(fixture, 'Neeko', { ...neekoCommon, items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] }, 'TargetDummy');
			const ivern = await setupDamageSource(fixture, 'Ivern', { ...ivernCommon, items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] });

			assertBasicAttackDamage(neeko, { floor: { physical: 144 }, round: { physical: 145 } }, 'raw basic attack, no effects');

			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
			await ivernWEffect.newDataPromise;

			/* 0 stacks on both: non-killing (ivern owns) -> 185 total; killing blow (neeko owns) -> 42 magic (+4% IP) */
			assertBasicAttackDamage(neeko, { floor: { physical: 144, total: 185 } }, 'basic attack + brushmaker (ivern owns)');
			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 42 } }, 'basic attack + brushmaker (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 42 }, 'brushmaker (killing blow, neeko owns)', { killingBlow: true });

			/* ivern 4 stacks, neeko 0: non-killing (ivern owns) -> 190 total; killing blow (neeko owns) -> 42 magic (+4% IP) */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin (ivern owns)');
			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 42 } }, 'basic attack + brushmaker + ivern 4 shojin (killing blow, neeko owns)', 'normal', { killingBlow: true });

			/* both 4 stacks: killing blow (neeko owns) -> 47 magic (+4% IP + 12% shojin; shojin not applied twice) */
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 47 } }, 'basic attack + brushmaker + both 4 shojin (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + both 4 shojin (killing blow, neeko owns)', { killingBlow: true });

			/* actualizer on either does nothing (with 4 shojin and with 0 shojin) */
			(neeko.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			(ivern.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 47 } }, 'basic attack + brushmaker + both 4 shojin + both actualizer (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + both 4 shojin + both actualizer (killing blow, neeko owns)', { killingBlow: true });

			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

			assertBasicAttackDamage(neeko, { floor: { physical: 144, total: 185 } }, 'basic attack + brushmaker + 0 shojin + both actualizer (ivern owns)');
			assertBasicAttackDamage(neeko, { floor: { physical: 144, magic: 42 } }, 'basic attack + brushmaker + 0 shojin + both actualizer (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 42 }, 'brushmaker + 0 shojin + both actualizer (killing blow, neeko owns)', { killingBlow: true });
		});

		await t.test('void staff + shojin vs 100 resists dummy (killing blow vs non-killing)', async () => {
			const ivernLvl18 = await setupDamageSource(fixture, 'Ivern', {
				level: 18,
				abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
				runes: { shards },
			});
			const dummy100Resists: IOverrides<'TargetDummy'> = {
				internalData: { armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'],
			};
			const { damageSource: neeko, damageTarget: dummy } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					level: 18,
					abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
					runes: { shards },
					items: [ITEMS_BY_NAME.voidStaff],
				},
				'TargetDummy',
				dummy100Resists,
			);
			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivernLvl18, ivernLvl18.champion.value!);
			await ivernWEffect.newDataPromise;

			/* point 1: Void Staff only on Neeko, 100 resists -> 45 phys, dummy lost 61 hp (ivern owns) */
			assertBasicAttackDamage(neeko, { floor: { physical: 45, total: 61 } }, 'void staff, 100 resists (ivern owns)');

			/* points 2-4 & 6: Void Staff + Shojin 4 on Neeko, 100 resists -> non-killing (ivern owns): 67 phys, dummy lost 83 hp; killing blow (neeko owns): 67 phys + 22 magic */
			neeko.items.value = [ITEMS_BY_NAME.voidStaff, ITEMS_BY_NAME.shojin];
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { physical: 67, total: 83 } }, 'void staff + shojin 4, 100 resists (ivern owns)');
			assertBasicAttackDamage(neeko, { floor: { physical: 67, magic: 22 } }, 'void staff + shojin 4, 100 resists (killing blow, neeko owns)', 'normal', { killingBlow: true });
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 22 }, 'brushmaker void + shojin 4, 100 resists (killing blow, neeko owns)', { killingBlow: true });

			/* point 5: same setup vs 0 resists dummy (killing blow, neeko owns) -> 135 phys + 35 magic */
			dummy.internalData.value.armor = 0;
			dummy.internalData.value.magicResist = 0;

			assertBasicAttackDamage(neeko, { floor: { physical: 135, magic: 35 } }, 'void staff + shojin 4, 0 resists (killing blow, neeko owns)', 'normal', { killingBlow: true });
		});
	});
});

test('dmg mults block M8 | Lulu passive (Pix, Faerie Companion)', async (t) => {
	const shards: NonNullable<IOverrides['runes']>['shards'] = {
		offensive: 'adaptive',
		flex: 'adaptive',
		defensive: 'health',
	};

	function assertPixBolts(damageSource: DamageSource, oneBolt: number, twoBolts: number, message: string, options?: IBasicAttackVarsOptions) {
		const magic = (options?.killingBlow ? sourceDamageBasicAttackVars(damageSource, options) : damageSource.basicAttackVars.value).normal.magic;
		assert.strictEqual(Math.floor(magic / 3), oneBolt, `${message} 1-bolt (${magic / 3})`);
		assert.strictEqual(Math.floor((magic * 2) / 3), twoBolts, `${message} 2-bolts (${(magic * 2) / 3})`);
	}

	await t.test('M8-Solo | Lulu baseline, Shojin, Actualizer', async () => {
		const { damageSource: lulu } = await setupDamagePair(
			fixture,
			'Lulu',
			{
				level: 18,
				abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
				runes: { shards },
				internalData: { applyE: 1 },
			},
			'TargetDummy',
		);

		/* M8-0: bare -> 91 phys + (79 + 39) magic, 210 total */
		assertBasicAttackDamage(lulu, { floor: { physical: 91, total: 210 } }, 'M8-0 AA');
		assertPixBolts(lulu, 39, 79, 'M8-0 Pix');
		assertAbilityDamage(lulu, 'passive', 'CombinedDamage', { round: 120 }, 'M8-0 passive CombinedDamage');
		assertAbilityDamage(lulu, 'passive', 'BoltDamage', { floor: 39 }, 'M8-0 passive BoltDamage');

		/* M8-1: Shojin 4 stacks (+12%) -> 147 phys + (87 + 43) magic, 278 total */
		lulu.items.value = [ITEMS_BY_NAME.shojin];
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertBasicAttackDamage(lulu, { floor: { physical: 147, total: 278 } }, 'M8-1 AA');
		assertPixBolts(lulu, 43, 87, 'M8-1 Pix');
		assertAbilityDamage(lulu, 'passive', 'BoltDamage', { floor: 43 }, 'M8-1 passive BoltDamage');

		/* M8-2 / M8-3: Actualizer inactive & active -> 91 phys + (88 + 44) magic, 224 total (Actualizer does NOT boost Pix) */
		lulu.items.value = [ITEMS_BY_NAME.actualizer];
		(lulu.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 0;

		assertBasicAttackDamage(lulu, { floor: { physical: 91, total: 224 } }, 'M8-2 AA (Actualizer inactive)');
		assertPixBolts(lulu, 44, 88, 'M8-2 Pix');
		assertAbilityDamage(lulu, 'passive', 'CombinedDamage', { round: 133 }, 'M8-2 passive CombinedDamage');
		assertAbilityDamage(lulu, 'passive', 'BoltDamage', { floor: 44 }, 'M8-2 passive BoltDamage');

		(lulu.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;

		assertBasicAttackDamage(lulu, { floor: { physical: 91, total: 224 } }, 'M8-3 AA (Actualizer active)');
		assertPixBolts(lulu, 44, 88, 'M8-3 Pix');
		assertAbilityDamage(lulu, 'passive', 'CombinedDamage', { round: 133 }, 'M8-3 passive CombinedDamage');
		assertAbilityDamage(lulu, 'passive', 'BoltDamage', { floor: 44 }, 'M8-3 passive BoltDamage');
	});

	await t.test('M8A | Session 1 (Ally has mid quest + Immortal Path)', async () => {
		const { damageSource: neeko, damageTarget: dummy } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				level: 18,
				abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
				runes: { shards },
				roleQuest: 'mid',
				items: [ITEMS_BY_NAME.immortalPath],
			},
			'TargetDummy',
		);
		const lulu = await setupDamageSource(fixture, 'Lulu', {
			level: 18,
			abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
			runes: { shards },
		});
		const pixEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.luluEPixsAssistance), [1], true, lulu, lulu.champion.value!);
		await pixEffect.newDataPromise;

		/* M8-4: Ally IP only, Lulu bare -> 94 phys + (79 + 39) magic, 213 total */
		assertBasicAttackDamage(neeko, { floor: { physical: 94, total: 213 } }, 'M8-4 AA');
		assertPixBolts(neeko, 39, 79, 'M8-4 Pix');

		/* M8-5: Ally IP + Riftmaker (+8%), Lulu bare -> 101 phys + (39 + 79) magic, 221 total */
		neeko.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker];
		(neeko.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 101, total: 221 } }, 'M8-5 AA');
		assertPixBolts(neeko, 39, 79, 'M8-5 Pix');

		/* M8-6 & M8-11: Ally IP only, Lulu Riftmaker (+8%, live-updating) -> 94 phys + (94 + 47) magic, 236 total */
		neeko.items.value = [ITEMS_BY_NAME.immortalPath];
		lulu.items.value = [ITEMS_BY_NAME.riftmaker];
		(lulu.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 94, total: 236 } }, 'M8-6 / M8-11 AA');
		assertPixBolts(neeko, 47, 94, 'M8-6 / M8-11 Pix');

		/* M8-7: Both Riftmaker (+8%), Ally IP -> 101 phys + (94 + 47) magic, 243 total (Lulu owns, amps do not mix) */
		neeko.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker];
		(neeko.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 101, total: 243 } }, 'M8-7 AA');
		assertPixBolts(neeko, 47, 94, 'M8-7 Pix');

		/* M8-8: Ally IP + Shojin 0, Lulu Shojin 4 -> 156 phys + (43 + 87) magic, 287 total */
		neeko.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin];
		(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
		lulu.items.value = [ITEMS_BY_NAME.shojin];
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 156, total: 287 } }, 'M8-8 AA');
		assertPixBolts(neeko, 43, 87, 'M8-8 Pix');

		/* M8-9 / M8-9B: Ally IP + Shojin 4, Lulu Shojin 0 -> non-killing: (78 + 39), 273 total; killing blow: (90 + 45) */
		(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

		assertBasicAttackDamage(neeko, { floor: { physical: 156, total: 273 } }, 'M8-9 AA');
		assertPixBolts(neeko, 39, 78, 'M8-9 Pix');
		assertPixBolts(neeko, 45, 90, 'M8-9B Pix (killing blow)', { killingBlow: true });

		/* M8-10: Ally IP + Shojin 4, Lulu Shojin 4 -> non-killing: (43 + 87) (Lulu owns, amps do not mix) */
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 156 } }, 'M8-10 AA');
		assertPixBolts(neeko, 43, 87, 'M8-10 Pix');

		/* M8-12 to M8-14: 100 armor/MR dummy, Ally sold Immortal Path boots (still has mid quest) */
		dummy.internalData.value.armor = 100;
		dummy.internalData.value.magicResist = 100;

		/* M8-12: Ally Void Staff only, Lulu bare -> 45 phys + (19 + 39) magic, 105 total */
		neeko.items.value = [ITEMS_BY_NAME.voidStaff];
		lulu.items.value = [];

		assertBasicAttackDamage(neeko, { floor: { physical: 45, total: 105 } }, 'M8-12 AA');
		assertPixBolts(neeko, 19, 39, 'M8-12 Pix');

		/* M8-13: Ally bare, Lulu Void Staff only -> 45 phys + (27 + 55) magic, 128 total */
		neeko.items.value = [];
		lulu.items.value = [ITEMS_BY_NAME.voidStaff];

		assertBasicAttackDamage(neeko, { floor: { physical: 45, total: 128 } }, 'M8-13 AA');
		assertPixBolts(neeko, 27, 55, 'M8-13 Pix');

		/* M8-14: Ally Void Staff + Shojin 4, Lulu bare -> killing blow: 69 phys + (55 + 27) magic */
		neeko.items.value = [ITEMS_BY_NAME.voidStaff, ITEMS_BY_NAME.shojin];
		(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
		lulu.items.value = [];

		assertBasicAttackDamage(neeko, { floor: { physical: 69 } }, 'M8-14 AA');
		assertPixBolts(neeko, 27, 55, 'M8-14 Pix (killing blow)', { killingBlow: true });
	});

	await t.test('M8B | Session 2 (Lulu has mid quest + Immortal Path)', async () => {
		const { damageSource: neeko } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				level: 18,
				abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
				runes: { shards },
			},
			'TargetDummy',
		);
		const lulu = await setupDamageSource(fixture, 'Lulu', {
			level: 18,
			abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
			runes: { shards },
			roleQuest: 'mid',
			items: [ITEMS_BY_NAME.immortalPath],
		});
		const pixEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.luluEPixsAssistance), [1], true, lulu, lulu.champion.value!);
		await pixEffect.newDataPromise;

		/* M8-15 / M8-15B: Ally bare, Lulu IP -> non-killing: 90 phys + (41 + 83), 215 total; killing blow: (79 + 39) */
		assertBasicAttackDamage(neeko, { floor: { physical: 90, total: 215 } }, 'M8-15 AA');
		assertPixBolts(neeko, 41, 83, 'M8-15 Pix');
		assertPixBolts(neeko, 39, 79, 'M8-15B Pix (killing blow)', { killingBlow: true });

		/* M8-16 / M8-16B: Ally bare, Lulu IP + Riftmaker (+8%) -> non-killing: (49 + 99), 239 total; killing blow: (88 + 44) */
		lulu.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker];
		(lulu.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 90, total: 239 } }, 'M8-16 AA');
		assertPixBolts(neeko, 49, 99, 'M8-16 Pix');
		assertPixBolts(neeko, 44, 88, 'M8-16B Pix (killing blow)', { killingBlow: true });

		/* M8-17 / M8-17B: Ally Riftmaker (+8%), Lulu IP -> non-killing: 97 phys + (41 + 83), 222 total; killing blow: (43 + 86) */
		neeko.items.value = [ITEMS_BY_NAME.riftmaker];
		(neeko.internalItemData.value as IInternalItemDataOf<'riftmaker'>).corruption = 4;
		lulu.items.value = [ITEMS_BY_NAME.immortalPath];

		assertBasicAttackDamage(neeko, { floor: { physical: 97, total: 222 } }, 'M8-17 AA');
		assertPixBolts(neeko, 41, 83, 'M8-17 Pix');
		assertPixBolts(neeko, 43, 86, 'M8-17B Pix (killing blow)', { killingBlow: true });

		/* M8-18: Ally Shojin 4, Lulu IP + Shojin 0 -> killing blow: 146 phys + (87 + 43) */
		neeko.items.value = [ITEMS_BY_NAME.shojin];
		(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
		lulu.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin];
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

		assertBasicAttackDamage(neeko, { floor: { physical: 146 } }, 'M8-18 AA');
		assertPixBolts(neeko, 43, 87, 'M8-18 Pix (killing blow)', { killingBlow: true });

		/* M8-19 / M8-19B: Ally Shojin 0, Lulu IP + Shojin 4 -> non-killing: 146 phys + (45 + 90), 282 total; killing blow: (78 + 39) */
		(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
		(lulu.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

		assertBasicAttackDamage(neeko, { floor: { physical: 146, total: 282 } }, 'M8-19 AA');
		assertPixBolts(neeko, 45, 90, 'M8-19 Pix');
		assertPixBolts(neeko, 39, 78, 'M8-19B Pix (killing blow)', { killingBlow: true });

		/* M8-20: Ally Actualizer active, Lulu IP + Actualizer inactive -> killing blow: 90 phys + (44 + 89) (Actualizer does not apply, raw uses Lulu AP) */
		neeko.items.value = [ITEMS_BY_NAME.actualizer];
		(neeko.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		lulu.items.value = [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.actualizer];
		(lulu.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 0;

		assertBasicAttackDamage(neeko, { floor: { physical: 90 } }, 'M8-20 AA');
		assertPixBolts(neeko, 44, 89, 'M8-20 Pix (killing blow)', { killingBlow: true });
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

test('dmg mults block 17 | Corki passive (Hextech Munitions) & Runaan bolts', async (t) => {
	const corkiBase: IOverrides<'Corki'> = {
		level: 18,
		abilityLevels: { e: 5 },
		runes: {
			shards: {
				offensive: 'attackspeed',
				flex: 'movementspeed',
				defensive: 'health',
			},
		},
	};

	const resistDummy100: IOverrides<'TargetDummy'> = {
		internalData: { armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'],
	};

	const celestialDummy: IOverrides<'TargetDummy'> = {
		roleQuest: 'support',
		items: [ITEMS_BY_NAME.celestialOpposition],
		internalItemData: { mbReduction: 1, mbSlow: 0 } satisfies IInternalItemDataOf<'celestialOpposition'>,
	};

	const steelcapsWardenDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.platedSteelcaps, ITEMS_BY_NAME.wardensMail],
	};

	const randuinDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.randuinsOmen],
	};

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function abilityVar(damageSource: DamageSource, abilityKey: 'passive', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	await t.test('17-0 / 17-1 / 17-2 / 17-3 | baseline, 100 armor, Celestial, Steelcaps + Warden (AA & Runaan)', async () => {
		const { damageSource: plain } = await setupDamagePair(fixture, 'Corki', corkiBase, 'TargetDummy');
		assertBasicAttackDamage(plain, { floor: { physical: 94, true: 18, total: 113 }, round: { total: 113 } }, '17-0 AA');
		assertAbilityDamage(plain, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-0 passive');
		assertAbilityDamage(plain, 'passive', 'SpellbladeTrueDamage', { floor: 0 }, '17-0 no spellblade');

		plain.items.value = [ITEMS_BY_NAME.runaan];
		assertItemDamage(plain, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 56 }, '17-0-R bolt');
		assertItemDamage(plain, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 68, round: 68 }, '17-0-R total bolt');
		assertRoundedHit(ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(plain, plain.calculationDamageTarget.value).crit.total, { floor: 136, round: 136 }, plain, '17-0-R crit total bolt');
		assert.strictEqual(itemVar(plain, ITEM_NAME_TO_ID.runaan, 'BoltDPS'), itemVar(plain, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage') * plain.stats.value.total.attackSpeed);

		const { damageSource: vsArmor } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.runaan] }, 'TargetDummy', resistDummy100);
		assertBasicAttackDamage(vsArmor, { floor: { physical: 47, true: 18, total: 66 }, round: { total: 66 } }, '17-1 AA');
		assertAbilityDamage(vsArmor, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-1 passive');
		assertItemDamage(vsArmor, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 28 }, '17-1-R bolt');
		assertItemDamage(vsArmor, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 39, round: 40 }, '17-1-R total bolt');
		assertRoundedHit(ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(vsArmor, vsArmor.calculationDamageTarget.value).crit.total, { floor: 79, round: 79 }, vsArmor, '17-1-R crit total bolt');

		const { damageSource: vsCelestial } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.runaan] }, 'TargetDummy', celestialDummy);
		assertBasicAttackDamage(vsCelestial, { floor: { physical: 61, true: 18, total: 80 }, round: { total: 80 } }, '17-2 AA');
		assertAbilityDamage(vsCelestial, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-2 passive');
		assertItemDamage(vsCelestial, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 36 }, '17-2-R bolt');
		assertItemDamage(vsCelestial, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 48, round: 48 }, '17-2-R total bolt');

		const { damageSource: vsSteelcapsWarden } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.runaan] }, 'TargetDummy', steelcapsWardenDummy);
		assertBasicAttackDamage(vsSteelcapsWarden, { floor: { physical: 41, true: 18, total: 60 }, round: { total: 60 } }, '17-3 AA');
		assertAbilityDamage(vsSteelcapsWarden, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-3 passive');
		assertItemDamage(vsSteelcapsWarden, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 24 }, '17-3-R bolt');
		assertItemDamage(vsSteelcapsWarden, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 36, round: 36 }, '17-3-R total bolt');
	});

	await t.test('17-4 / 17-5 | IE + 100% crit vs plain and Randuin', async () => {
		const ieItems = [ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility];

		const { damageSource: plain } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: ieItems }, 'TargetDummy');
		assertBasicAttackDamage(plain, { floor: { total: 467 }, round: { physical: 390, true: 78, total: 468 } }, '17-4 AA crit', 'crit');
		assertBasicAttackDamage(plain, { floor: { total: 467 }, round: { physical: 390, true: 78, total: 468 } }, '17-4 AA average (100% crit)', 'average');
		assertAbilityDamage(plain, 'passive', 'CriticalStrikeTOOLTIP', { round: 78 }, '17-4 passive crit');
		const plainBolt = ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(plain, plain.calculationDamageTarget.value);
		assertRoundedHit(plainBolt.crit.total, { floor: 280, round: 281 }, plain, '17-4-R crit total bolt');
		assertRoundedHit(plainBolt.average.total, { floor: 280, round: 281 }, plain, '17-4-R average total bolt (100% crit)');

		const { damageSource: vsRanduin } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: ieItems }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(vsRanduin, { floor: { total: 233 }, round: { physical: 156, true: 78 } }, '17-5 AA crit', 'crit');
		assertAbilityDamage(vsRanduin, 'passive', 'CriticalStrikeTOOLTIP', { round: 78 }, '17-5 passive crit');
		const randuinBolt = ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(vsRanduin, vsRanduin.calculationDamageTarget.value);
		assertRoundedHit(randuinBolt.crit.total, { floor: 140, round: 140 }, vsRanduin, '17-5-R crit total bolt');
	});

	await t.test('17-6 / 17-7 / 17-8 / 17-9 / 17-10 | Horizon, Hexoptics, Shojin, Actualizer, Shadowflame', async () => {
		const { damageSource: horizon } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.runaan],
				internalItemData: { hypershot: 1 } satisfies IInternalItemDataOf<'horizonFocus'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(horizon, { floor: { physical: 103, true: 20, total: 124 }, round: { total: 125 } }, '17-6 AA');
		assertAbilityDamage(horizon, 'passive', 'BasicAttackTOOLTIP', { floor: 20 }, '17-6 passive');
		assertItemDamage(horizon, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 62 }, '17-6-R bolt');
		assertItemDamage(horizon, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 74, round: 75 }, '17-6-R total bolt');
		assertRoundedHit(ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(horizon, horizon.calculationDamageTarget.value).crit.total, { floor: 149, round: 150 }, horizon, '17-6-R crit total bolt');

		const { damageSource: hexoptics } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.runaan],
				internalItemData: { magnification: 500, arcaneAim: 0 } satisfies IInternalItemDataOf<'hexoptics'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(hexoptics, { floor: { physical: 164, true: 32, total: 197 }, round: { total: 197 } }, '17-7 AA');
		assertAbilityDamage(hexoptics, 'passive', 'BasicAttackTOOLTIP', { floor: 32 }, '17-7 passive');
		assertItemDamage(hexoptics, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 98 }, '17-7-R bolt');
		assertItemDamage(hexoptics, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 118, round: 118 }, '17-7-R total bolt');

		const { damageSource: shojin } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.runaan],
				internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(shojin, { floor: { physical: 139, true: 27, total: 167 }, round: { total: 167 } }, '17-8 AA');
		assertAbilityDamage(shojin, 'passive', 'BasicAttackTOOLTIP', { floor: 27 }, '17-8 passive');
		assertItemDamage(shojin, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 83 }, '17-8-R bolt');
		assertItemDamage(shojin, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 100, round: 100 }, '17-8-R total bolt');

		const { damageSource: actualizer } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.runaan],
				internalItemData: { empowered: 1 } satisfies IInternalItemDataOf<'actualizer'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(actualizer, { floor: { physical: 94, true: 18, total: 113 }, round: { total: 113 } }, '17-9 AA');
		assertAbilityDamage(actualizer, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-9 passive');
		assertItemDamage(actualizer, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 56 }, '17-9-R bolt');
		assertItemDamage(actualizer, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 68, round: 68 }, '17-9-R total bolt');

		const { damageSource: shadowflame } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.shadowflame],
			},
			'TargetDummy',
			{ currentHealth: 300 },
		);
		assertBasicAttackDamage(shadowflame, { floor: { physical: 94, true: 18, total: 113 }, round: { total: 113 } }, '17-10 AA');
		assertAbilityDamage(shadowflame, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-10 passive');
	});

	await t.test('17-12 | Bloodsong (plain AA, crit, Runaan, and Spellblade hit)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.runaan],
				internalItemData: { bloodsonged: 1 } satisfies IInternalItemDataOf<'bloodsong'>,
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 99, true: 18, total: 118 }, round: { total: 118 } }, '17-12 2nd AA');
		assertBasicAttackDamage(damageSource, { floor: { total: 236 }, round: { physical: 198, true: 38, total: 236 } }, '17-12 2nd AA crit', 'crit');
		assertAbilityDamage(damageSource, 'passive', 'BasicAttackTOOLTIP', { floor: 18 }, '17-12 passive');
		assertAbilityDamage(damageSource, 'passive', 'CriticalStrikeTOOLTIP', { round: 38 }, '17-12 passive crit');
		assertItemDamage(damageSource, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 59 }, '17-12-R bolt');
		assertItemDamage(damageSource, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { round: 71 }, '17-12-R total bolt');
		assertRoundedHit(ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(damageSource, damageSource.calculationDamageTarget.value).crit.total, { round: 142 }, damageSource, '17-12-R crit total bolt');

		const sbPhys = damageSource.basicAttackVars.value.normal.physical + itemVar(damageSource, ITEM_NAME_TO_ID.bloodsong, 'SpellbladeDamage');
		const sbTrue = damageSource.basicAttackVars.value.normal.true + abilityVar(damageSource, 'passive', 'SpellbladeTrueDamage');
		assertRoundedHit(sbPhys, { floor: 198 }, damageSource, '17-12 Bloodsong SB phys');
		assertRoundedHit(sbTrue, { floor: 38 }, damageSource, '17-12 Bloodsong SB true');
		assertRoundedHit(sbPhys + sbTrue, { floor: 237, round: 237 }, damageSource, '17-12 Bloodsong SB total');

		const { damageSource: vsArmor } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.runaan],
				internalItemData: { bloodsonged: 1 } satisfies IInternalItemDataOf<'bloodsong'>,
			},
			'TargetDummy',
			resistDummy100,
		);
		assertItemDamage(vsArmor, ITEM_NAME_TO_ID.runaan, 'BoltDamage', { floor: 29 }, '17-12-R 100 armor bolt');
		assertItemDamage(vsArmor, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { round: 41 }, '17-12-R 100 armor total bolt');
	});

	await t.test("17-13 / 17-18 / 17-19 | non-Spellblade on-hit (Wit's End and Muramana)", async () => {
		const { damageSource: wits } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.runaan] }, 'TargetDummy');
		assertBasicAttackDamage(wits, { floor: { physical: 94, magic: 45, true: 18, total: 158 }, round: { total: 158 } }, '17-13 AA');
		assertItemDamage(wits, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 113, round: 113 }, '17-13-R total bolt');

		const { damageSource: mura } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.muramana, ITEMS_BY_NAME.runaan] }, 'TargetDummy');
		assertBasicAttackDamage(mura, { floor: { physical: 194, true: 34, total: 228 }, round: { total: 228 } }, '17-18 AA');
		assertBasicAttackDamage(mura, { floor: { total: 432 }, round: { physical: 365, true: 68, total: 433 } }, '17-19 AA crit', 'crit');
		assertItemDamage(mura, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 146, round: 147 }, '17-18-R total bolt');
		assertRoundedHit(ITEM_SPECIFICS[ITEM_NAME_TO_ID.runaan].calculateBoltVars(mura, mura.calculationDamageTarget.value).crit.total, { floor: 269, round: 269 }, mura, '17-19-R crit total bolt');
	});

	await t.test('Runaan bolt excludes primary-target-only on-hits (Lulu Pix and Kraken Slayer)', async () => {
		const lulu = await setupDamageSource(fixture, 'Lulu', { level: 18, abilityLevels: { e: 5 } });
		const { damageSource: corkiWithPix } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.runaan],
			},
			'TargetDummy',
		);
		corkiWithPix.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.luluEPixsAssistance), [1], true, lulu, lulu.champion.value!);
		/* Pix boosts primary AA on-hit total, but does NOT apply to Runaan bolts (same 68.04 as bare Corki 17-0-R) */
		assert.ok(corkiWithPix.basicAttackVars.value.onHit.total > 0, 'Pix present on primary AA');
		assert.strictEqual(corkiWithPix.basicAttackVars.value.onHit.boltTotal, 0, 'Pix excluded from bolt on-hit');
		assertItemDamage(corkiWithPix, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 68, round: 68 }, 'Runaan bolt ignores ally Lulu Pix');

		const { damageSource: luluWithRunaan } = await setupDamagePair(fixture, 'Lulu', { level: 18, items: [ITEMS_BY_NAME.runaan], internalData: { applyE: 1 } }, 'TargetDummy');
		assert.ok(luluWithRunaan.basicAttackVars.value.onHit.total > 0, 'Lulu own Pix present on primary AA');
		assert.strictEqual(luluWithRunaan.basicAttackVars.value.onHit.boltTotal, 0, 'Lulu own Pix excluded from bolt on-hit');

		const { damageSource: corkiWithKraken } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.krakenSlayer] }, 'TargetDummy');
		assert.strictEqual(corkiWithKraken.basicAttackVars.value.onHit.boltTotal, 0, 'Kraken Slayer excluded from bolt on-hit');
		assert.strictEqual(
			itemVar(corkiWithKraken, ITEM_NAME_TO_ID.runaan, 'BoltDPS'),
			itemVar(corkiWithKraken, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage') * corkiWithKraken.stats.value.total.attackSpeed,
			'Kraken Slayer periodic proc excluded from BoltDPS',
		);
	});

	await t.test('17-14 / 17-15 + follow-ups | Trinity Force (plain, 100 armor, Celestial, Hexoptics + Steelcaps + Warden)', async () => {
		const { damageSource: plain } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.trinity, ITEMS_BY_NAME.runaan] }, 'TargetDummy');
		const p14 = plain.basicAttackVars.value.normal.physical + itemVar(plain, ITEM_NAME_TO_ID.trinity, 'SpellbladeDamage');
		const t14 = plain.basicAttackVars.value.normal.true + abilityVar(plain, 'passive', 'SpellbladeTrueDamage');
		assertRoundedHit(p14, { floor: 319 }, plain, '17-14 Trinity phys');
		assertRoundedHit(t14, { floor: 63 }, plain, '17-14 Trinity true');
		assertRoundedHit(p14 + t14, { floor: 383, round: 383 }, plain, '17-14 Trinity total');
		assertItemDamage(plain, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 93, round: 94 }, '17-14-R total bolt');

		const { damageSource: vsArmor } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.trinity] }, 'TargetDummy', resistDummy100);
		const p15 = vsArmor.basicAttackVars.value.normal.physical + itemVar(vsArmor, ITEM_NAME_TO_ID.trinity, 'SpellbladeDamage');
		const t15 = vsArmor.basicAttackVars.value.normal.true + abilityVar(vsArmor, 'passive', 'SpellbladeTrueDamage');
		assertRoundedHit(p15, { floor: 159 }, vsArmor, '17-15 Trinity phys');
		assertRoundedHit(t15, { floor: 63 }, vsArmor, '17-15 Trinity true');
		assertRoundedHit(p15 + t15, { floor: 223, round: 224 }, vsArmor, '17-15 Trinity total');

		const { damageSource: vsCelestial } = await setupDamagePair(fixture, 'Corki', { ...corkiBase, items: [ITEMS_BY_NAME.trinity] }, 'TargetDummy', celestialDummy);
		const pCel = vsCelestial.basicAttackVars.value.normal.physical + itemVar(vsCelestial, ITEM_NAME_TO_ID.trinity, 'SpellbladeDamage');
		const tCel = vsCelestial.basicAttackVars.value.normal.true + abilityVar(vsCelestial, 'passive', 'SpellbladeTrueDamage');
		assertRoundedHit(pCel, { floor: 207 }, vsCelestial, 'Trinity + Celestial phys');
		assertRoundedHit(tCel, { floor: 63 }, vsCelestial, 'Trinity + Celestial true');
		assertRoundedHit(pCel + tCel, { floor: 271, round: 272 }, vsCelestial, 'Trinity + Celestial total');

		const { damageSource: hexTrinity } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.trinity],
				internalItemData: { magnification: 500, arcaneAim: 0 } satisfies IInternalItemDataOf<'hexoptics'>,
			},
			'TargetDummy',
			steelcapsWardenDummy,
		);
		const pHex = hexTrinity.basicAttackVars.value.normal.physical + itemVar(hexTrinity, ITEM_NAME_TO_ID.trinity, 'SpellbladeDamage');
		const tHex = hexTrinity.basicAttackVars.value.normal.true + abilityVar(hexTrinity, 'passive', 'SpellbladeTrueDamage');
		assertRoundedHit(pHex, { floor: 210 }, hexTrinity, 'Hexoptics + Trinity vs Steelcaps + Warden phys');
		assertRoundedHit(tHex, { floor: 78 }, hexTrinity, 'Hexoptics + Trinity vs Steelcaps + Warden true');
		assertRoundedHit(pHex + tHex, { floor: 289, round: 289 }, hexTrinity, 'Hexoptics + Trinity vs Steelcaps + Warden total');
	});

	await t.test('17-16 / 17-17 + follow-ups | Lich Bane (Shadowflame, 100 resists, Abyssal, Randuin + E shred)', async () => {
		const { damageSource: lbSfPlain } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.lichBane, ITEMS_BY_NAME.shadowflame],
			},
			'TargetDummy',
			{ currentHealth: 300 },
		);
		const m17 = itemVar(lbSfPlain, ITEM_NAME_TO_ID.lichBane, 'SpellbladeDamage');
		const t17 = lbSfPlain.basicAttackVars.value.normal.true + abilityVar(lbSfPlain, 'passive', 'SpellbladeTrueDamage');
		assertBasicAttackDamage(lbSfPlain, { floor: { physical: 94 } }, '17-17 AA phys');
		assertRoundedHit(m17, { round: 198 }, lbSfPlain, '17-17 Lich Bane magic');
		assertRoundedHit(t17, { round: 59 }, lbSfPlain, '17-17 Lich Bane true');
		assertRoundedHit(lbSfPlain.basicAttackVars.value.normal.physical + m17 + t17, { round: 352 }, lbSfPlain, '17-17 total');

		const { damageSource: lbSfResists } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.lichBane, ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.runaan],
			},
			'TargetDummy',
			{ ...resistDummy100, currentHealth: 300 },
		);
		const m16 = itemVar(lbSfResists, ITEM_NAME_TO_ID.lichBane, 'SpellbladeDamage');
		const t16 = lbSfResists.basicAttackVars.value.normal.true + abilityVar(lbSfResists, 'passive', 'SpellbladeTrueDamage');
		assertBasicAttackDamage(lbSfResists, { floor: { physical: 47 } }, '17-16 AA phys');
		assertRoundedHit(m16, { round: 107 }, lbSfResists, '17-16 Lich Bane magic');
		assertRoundedHit(t16, { round: 59 }, lbSfResists, '17-16 Lich Bane true');
		assertRoundedHit(lbSfResists.basicAttackVars.value.normal.physical + m16 + t16, { floor: 213, round: 213 }, lbSfResists, '17-16 total');
		assertItemDamage(lbSfResists, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { round: 40 }, '17-16-R total bolt');

		const { damageSource: lbAbyssal } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.lichBane, ITEMS_BY_NAME.abyssalMask],
				internalItemData: { unmake: 1 } satisfies IInternalItemDataOf<'abyssalMask'>,
			},
			'TargetDummy',
		);
		const mAby = itemVar(lbAbyssal, ITEM_NAME_TO_ID.lichBane, 'SpellbladeDamage');
		const tAby = lbAbyssal.basicAttackVars.value.normal.true + abilityVar(lbAbyssal, 'passive', 'SpellbladeTrueDamage');
		assertBasicAttackDamage(lbAbyssal, { floor: { physical: 94 } }, 'Lich Bane + Abyssal phys');
		assertRoundedHit(mAby, { floor: 129 }, lbAbyssal, 'Lich Bane + Abyssal magic');
		assertRoundedHit(tAby, { floor: 42 }, lbAbyssal, 'Lich Bane + Abyssal true');
		assertRoundedHit(lbAbyssal.basicAttackVars.value.normal.physical + mAby + tAby, { floor: 266, round: 266 }, lbAbyssal, 'Lich Bane + Abyssal total');

		const { damageSource: lbSfRanduin } = await setupDamagePair(
			fixture,
			'Corki',
			{
				...corkiBase,
				items: [ITEMS_BY_NAME.lichBane, ITEMS_BY_NAME.shadowflame],
				internalData: { eStacksOnTarget: 4 },
			},
			'TargetDummy',
			{ ...randuinDummy, currentHealth: 427 },
		);
		const mRand = itemVar(lbSfRanduin, ITEM_NAME_TO_ID.lichBane, 'SpellbladeDamage');
		const tRand = lbSfRanduin.basicAttackVars.value.normal.true + abilityVar(lbSfRanduin, 'passive', 'SpellbladeTrueDamage');
		assertBasicAttackDamage(lbSfRanduin, { floor: { physical: 60 } }, 'Lich Bane + Shadowflame + E4 vs Randuin phys');
		assertRoundedHit(mRand, { round: 220 }, lbSfRanduin, 'Lich Bane + Shadowflame + E4 vs Randuin magic');
		assertRoundedHit(tRand, { round: 57 }, lbSfRanduin, 'Lich Bane + Shadowflame + E4 vs Randuin true');
		assertRoundedHit(lbSfRanduin.basicAttackVars.value.normal.physical + mRand + tRand, { floor: 337, round: 338 }, lbSfRanduin, 'Lich Bane + Shadowflame + E4 vs Randuin total');
	});
});

test('dmg mults block 11 | Sundered Sky and Fiendhunter Bolts', async (t) => {
	const neeko13: IOverrides<'Neeko'> = {
		level: 13,
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	const neeko18: IOverrides<'Neeko'> = {
		...neeko13,
		level: 18,
	};

	const randuinDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.randuinsOmen],
	};

	const armor75Dummy: IOverrides<'TargetDummy'> = {
		internalData: { armor: 75 } as IOverrides<'TargetDummy'>['internalData'],
	};

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	await t.test('11A | Sundered Sky (11-0 to 11-4)', async () => {
		const { damageSource: plain } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.sunderedSky] }, 'TargetDummy');
		assertItemDamage(plain, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 201, round: 202 }, '11-0 Sundered Sky plain');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertItemDamage(ie, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 370, round: 370 }, '11-1 Sundered Sky + IE plain');

		const { damageSource: randuin } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.sunderedSky] }, 'TargetDummy', randuinDummy);
		assertItemDamage(randuin, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 80, round: 81 }, '11-2 Sundered Sky vs Randuin');

		const { damageSource: fullCrit } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan] }, 'TargetDummy');
		assertItemDamage(fullCrit, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 201, round: 202 }, '11-3 Sundered Sky + 100% crit');

		const { damageSource: fullCritIe } = await setupDamagePair(
			fixture,
			'Neeko',
			{ ...neeko13, items: [ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan] },
			'TargetDummy',
		);
		assertItemDamage(fullCritIe, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 370, round: 370 }, '11-4 Sundered Sky + IE + 100% crit');
	});

	await t.test('11B | Fiendhunter Bolts (11-5 to 11-11)', async () => {
		const oBarrageOn = { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'>;
		const oBarrageOff = { oBarrage: 0 } satisfies IInternalItemDataOf<'fiendhunterBolts'>;

		const { damageSource: fhOff } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts], internalItemData: oBarrageOff }, 'TargetDummy');
		assertItemDamage(fhOff, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 23 }, '11-5 CritStrikeTrueDamage with oBarrage off');

		const { damageSource: fh } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts], internalItemData: oBarrageOn }, 'TargetDummy');
		assertBasicAttackDamage(fh, { floor: { total: 120 }, round: { physical: 121, total: 121 } }, '11-5 Fiendhunter non-crit', 'normal');
		assertBasicAttackDamage(fh, { floor: { total: 173 }, round: { physical: 151, true: 23, total: 173 } }, '11-5 Fiendhunter crit', 'crit');
		assertItemDamage(fh, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 23 }, '11-5 CritStrikeTrueDamage');

		const { damageSource: fhIe } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.infinityEdge], internalItemData: oBarrageOn }, 'TargetDummy');
		assertBasicAttackDamage(fhIe, { floor: { total: 296 }, round: { physical: 297, total: 297 } }, '11-6 Fiendhunter + IE non-crit', 'normal');
		assertBasicAttackDamage(fhIe, { floor: { total: 426 }, round: { physical: 371, true: 56, total: 426 } }, '11-6 Fiendhunter + IE crit', 'crit');
		assertItemDamage(fhIe, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 56 }, '11-6 CritStrikeTrueDamage');

		const { damageSource: fhRanduin } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts], internalItemData: oBarrageOn }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(fhRanduin, { floor: { total: 48 }, round: { physical: 48 } }, '11-7 Fiendhunter vs Randuin non-crit', 'normal');
		assertBasicAttackDamage(fhRanduin, { floor: { total: 82 }, round: { physical: 60, true: 23 } }, '11-7 Fiendhunter vs Randuin crit', 'crit');
		assertItemDamage(fhRanduin, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 23 }, '11-7 CritStrikeTrueDamage');

		const { damageSource: fhArmor } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts], internalItemData: oBarrageOn }, 'TargetDummy', armor75Dummy);
		assertBasicAttackDamage(fhArmor, { floor: { total: 68 }, round: { physical: 69, total: 69 } }, '11-8 Fiendhunter vs 75 armor non-crit', 'normal');
		assertBasicAttackDamage(fhArmor, { floor: { total: 108 }, round: { physical: 86, true: 23, total: 109 } }, '11-8 Fiendhunter vs 75 armor crit', 'crit');

		const horizonItems = [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan];
		const horizonData = { oBarrage: 1, hypershot: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts' | 'horizonFocus'>;
		const { damageSource: fhHorizon } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: horizonItems, internalItemData: horizonData }, 'TargetDummy');
		assertBasicAttackDamage(fhHorizon, { floor: { total: 190 }, round: { physical: 166, true: 25, total: 191 } }, '11-9 Fiendhunter + Horizon crit', 'crit');
		assertBasicAttackDamage(fhHorizon, { floor: { total: 190 }, round: { physical: 166, true: 25, total: 191 } }, '11-9 Fiendhunter + Horizon average (100% crit)', 'average');
		assertItemDamage(fhHorizon, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 25 }, '11-9 CritStrikeTrueDamage');

		const { damageSource: fhHorizonRanduin } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: horizonItems, internalItemData: horizonData }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(fhHorizonRanduin, { floor: { total: 91 }, round: { physical: 66, true: 25 } }, '11-9 Fiendhunter + Horizon vs Randuin crit', 'crit');
		assertItemDamage(fhHorizonRanduin, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 25 }, '11-9 Randuin CritStrikeTrueDamage');

		const { damageSource: fhSf } = await setupDamagePair(
			fixture,
			'Neeko',
			{ ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan], internalItemData: oBarrageOn },
			'TargetDummy',
			{ currentHealth: 394 },
		);
		assertBasicAttackDamage(fhSf, { round: { physical: 151, true: 27, total: 178 } }, '11-10 Fiendhunter + Shadowflame crit', 'crit');
		assertItemDamage(fhSf, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 27 }, '11-10 CritStrikeTrueDamage');

		const { damageSource: fhSs } = await setupDamagePair(fixture, 'Neeko', { ...neeko13, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.sunderedSky], internalItemData: oBarrageOn }, 'TargetDummy');
		const firstStrike = itemVar(fhSs, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage');
		const critTrue = itemVar(fhSs, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage');
		assertRoundedHit(firstStrike, { round: 202 }, fhSs, '11-11 FirstStrikeDamage');
		assertRoundedHit(critTrue, { round: 38 }, fhSs, '11-11 CritStrikeTrueDamage');
		assertRoundedHit(firstStrike + critTrue, { floor: 239, round: 240 }, fhSs, '11-11 crit total');
	});

	await t.test('11C | Fiendhunter follow-ups (Hexoptics, Bloodsong, Shadowflame + Randuin)', async () => {
		const { damageSource: hex } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neeko18,
				items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.hexoptics],
				internalItemData: { oBarrage: 1, magnification: 500, arcaneAim: 0 } satisfies IInternalItemDataOf<'fiendhunterBolts' | 'hexoptics'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(hex, { floor: { total: 390 }, round: { physical: 344, true: 47, total: 391 } }, '11C A1 Hexoptics crit', 'crit');
		assertItemDamage(hex, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 47 }, '11C A1 CritStrikeTrueDamage');

		const { damageSource: hexBs } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neeko18,
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.bloodsong],
				internalItemData: { oBarrage: 1, magnification: 500, arcaneAim: 0, bloodsonged: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts' | 'hexoptics' | 'bloodsong'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(hexBs, { round: { physical: 361, true: 49, total: 410 } }, '11C A2 2nd hit crit', 'crit');
		assertItemDamage(hexBs, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 49 }, '11C A2 CritStrikeTrueDamage');
		const hexBsHit1Phys = hexBs.basicAttackVars.value.crit.physical + itemVar(hexBs, ITEM_NAME_TO_ID.bloodsong, 'SpellbladeDamage');
		assertRoundedHit(hexBsHit1Phys, { round: 456 }, hexBs, '11C A2 1st hit phys');
		assertRoundedHit(hexBsHit1Phys + hexBs.basicAttackVars.value.crit.true, { round: 505 }, hexBs, '11C A2 1st hit total');

		const { damageSource: bs } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neeko18,
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.bloodsong],
				internalItemData: { oBarrage: 1, bloodsonged: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts' | 'bloodsong'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(bs, { round: { physical: 190, true: 29, total: 219 } }, '11C A3 2nd hit crit', 'crit');
		assertItemDamage(bs, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 29 }, '11C A3 CritStrikeTrueDamage');
		const bsHit1Phys = bs.basicAttackVars.value.crit.physical + itemVar(bs, ITEM_NAME_TO_ID.bloodsong, 'SpellbladeDamage');
		assertRoundedHit(bsHit1Phys, { round: 285 }, bs, '11C A3 1st hit phys');
		assertRoundedHit(bsHit1Phys + bs.basicAttackVars.value.crit.true, { floor: 313, round: 314 }, bs, '11C A3 1st hit total');

		const { damageSource: sfRanduin } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neeko18,
				items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.shadowflame],
				internalItemData: { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'>,
			},
			'TargetDummy',
			{ ...randuinDummy, currentHealth: 344 },
		);
		assertBasicAttackDamage(sfRanduin, { floor: { total: 103 }, round: { physical: 72, true: 31, total: 103 } }, '11C A4 Shadowflame + Randuin crit', 'crit');
		assertItemDamage(sfRanduin, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 31 }, '11C A4 CritStrikeTrueDamage');
	});
});

test('dmg mults block 12 | Fiora E2 and Essence Reaver', async (t) => {
	const fioraBase: IOverrides<'Fiora'> = {
		level: 18,
		abilityLevels: { e: 1 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	const randuinDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.randuinsOmen],
	};

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function abilityVar(damageSource: DamageSource, abilityKey: 'e', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	await t.test('12A | Fiora E2 forced crit, IE, Randuin, crit chance, and normal AA + Fiendhunter', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Fiora', fioraBase, 'TargetDummy');
		assertAbilityDamage(bare, 'e', 'SecondAttackDamage', { floor: 212, round: 213 }, '12-0 Fiora E2 plain');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertAbilityDamage(ie, 'e', 'SecondAttackDamage', { floor: 332, round: 333 }, '12-1 Fiora E2 + IE plain');

		const { damageSource: bareRanduin } = await setupDamagePair(fixture, 'Fiora', fioraBase, 'TargetDummy', randuinDummy);
		assertAbilityDamage(bareRanduin, 'e', 'SecondAttackDamage', { floor: 85, round: 85 }, '12-2 Fiora E2 vs Randuin');

		const { damageSource: ieRanduin } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(ieRanduin, 'e', 'SecondAttackDamage', { floor: 133, round: 133 }, '12-3 Fiora E2 + IE vs Randuin');

		const critItems = [ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan];
		const { damageSource: critPlain } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: critItems }, 'TargetDummy');
		assertAbilityDamage(critPlain, 'e', 'SecondAttackDamage', { floor: 212, round: 213 }, '12-4 Fiora E2 + 100% crit plain');

		const { damageSource: critRanduin } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: critItems }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(critRanduin, 'e', 'SecondAttackDamage', { floor: 85, round: 85 }, '12-4 Fiora E2 + 100% crit vs Randuin');

		const { damageSource: fh } = await setupDamagePair(
			fixture,
			'Fiora',
			{
				...fioraBase,
				items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan],
				internalItemData: { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'>,
			},
			'TargetDummy',
		);
		assertBasicAttackDamage(fh, { round: { physical: 266, true: 40, total: 306 } }, '12-7 Fiora AA crit + Fiendhunter', 'crit');
		assertItemDamage(fh, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 40 }, '12-7 CritStrikeTrueDamage');
	});

	await t.test('12B | Fiora E2 + Essence Reaver (12-8 to 12-12)', async () => {
		const { damageSource: erPlain } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.essenceReaver] }, 'TargetDummy');
		const sbEr = itemVar(erPlain, ITEM_NAME_TO_ID.essenceReaver, 'SpellbladeDamage');
		assertRoundedHit(sbEr, { round: 165 }, erPlain, '12-8 ER SpellbladeDamage');
		assertRoundedHit(erPlain.basicAttackVars.value.normal.physical + sbEr, { floor: 348, round: 348 }, erPlain, '12-8 normal AA + SB');
		assertRoundedHit(abilityVar(erPlain, 'e', 'SecondAttackDamage') + sbEr, { floor: 457, round: 458 }, erPlain, '12-9 E2 + SB plain');

		const { damageSource: erIePlain } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.essenceReaver, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		const sbErIe = itemVar(erIePlain, ITEM_NAME_TO_ID.essenceReaver, 'SpellbladeDamage');
		assertRoundedHit(sbErIe, { round: 178 }, erIePlain, '12-10 ER + IE SpellbladeDamage');
		assertRoundedHit(abilityVar(erIePlain, 'e', 'SecondAttackDamage') + sbErIe, { floor: 590, round: 590 }, erIePlain, '12-10 E2 + SB plain');

		const { damageSource: erRanduin } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.essenceReaver] }, 'TargetDummy', randuinDummy);
		assertRoundedHit(abilityVar(erRanduin, 'e', 'SecondAttackDamage') + itemVar(erRanduin, ITEM_NAME_TO_ID.essenceReaver, 'SpellbladeDamage'), { floor: 211, round: 211 }, erRanduin, '12-11 E2 + SB vs Randuin');

		const { damageSource: erIeRanduin } = await setupDamagePair(fixture, 'Fiora', { ...fioraBase, items: [ITEMS_BY_NAME.essenceReaver, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertRoundedHit(abilityVar(erIeRanduin, 'e', 'SecondAttackDamage') + itemVar(erIeRanduin, ITEM_NAME_TO_ID.essenceReaver, 'SpellbladeDamage'), { floor: 266, round: 267 }, erIeRanduin, '12-12 E2 + SB vs Randuin');
	});
});

test('dmg mults block 13 | Shaco Passive (Backstab), Q (Deceive), and Sheen', async (t) => {
	const shacoBase: IOverrides<'Shaco'> = {
		level: 18,
		abilityLevels: { q: 5 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	const randuinDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.randuinsOmen],
	};

	const steelcapsDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.platedSteelcaps],
	};

	const critItems = [ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan];
	const critIeItems = [ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan, ITEMS_BY_NAME.runaan];

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function abilityVar(damageSource: DamageSource, abilityKey: 'passive' | 'q', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	await t.test('13A | Passive and Q baseline, crits, IE, and Randuin (13-0 to 13-13)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Shaco', shacoBase, 'TargetDummy');
		assertBasicAttackDamage(bare, { floor: { physical: 124 }, round: { physical: 125 } }, '13-0 Front AA');
		assertAbilityDamage(bare, 'passive', 'TotalAttackDamage', { floor: 161, round: 162 }, '13-1 Behind AA');
		assertAbilityDamage(bare, 'q', 'FrontAttackDamage', { floor: 196, round: 196 }, '13-4 Front Q AA');
		assertAbilityDamage(bare, 'q', 'BackstabAttackDamage', { floor: 373, round: 374 }, '13-6 Behind Q AA (0% crit)');

		const { damageSource: critNoIe } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: critItems }, 'TargetDummy');
		assertBasicAttackDamage(critNoIe, { floor: { physical: 249 }, round: { physical: 250 } }, '13-2 Front AA crit', 'crit');
		assertAbilityDamage(critNoIe, 'passive', 'TotalAttackCritDamage', { floor: 323, round: 324 }, '13-3 Behind AA crit');
		assertAbilityDamage(critNoIe, 'q', 'FrontCritDamage', { floor: 392, round: 393 }, '13-5 Front Q AA crit');
		assertAbilityDamage(critNoIe, 'q', 'BackstabCritDamage', { floor: 466, round: 467 }, '13-10 Behind Q 100% crit');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertAbilityDamage(ie, 'q', 'BackstabAttackDamage', { floor: 655, round: 656 }, '13-7 Behind Q IE non-natural crit');
		assertAbilityDamage(ie, 'q', 'BackstabCritDamage', { floor: 847, round: 847 }, '13-8 Behind Q IE natural crit');
		assertAbilityDamage(ie, 'q', 'FrontCritDamage', { floor: 727, round: 727 }, '13-9 Front Q IE crit');

		const { damageSource: bareRanduin } = await setupDamagePair(fixture, 'Shaco', shacoBase, 'TargetDummy', randuinDummy);
		assertAbilityDamage(bareRanduin, 'q', 'BackstabAttackDamage', { floor: 213, round: 213 }, '13-11 Behind Q vs Randuin (no cut)');

		const { damageSource: critIeRanduin } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: critIeItems }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(critIeRanduin, 'q', 'BackstabCritDamage', { floor: 338, round: 339 }, '13-12 Behind Q IE crit vs Randuin');
		assertAbilityDamage(critIeRanduin, 'q', 'FrontCritDamage', { floor: 290, round: 291 }, '13-13 Front Q IE crit vs Randuin');
	});

	await t.test('13B | Sheen Spellblade (13-14 to 13-22)', async () => {
		const { damageSource: sheenPlain } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.sheen] }, 'TargetDummy');
		const sb = itemVar(sheenPlain, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		assertRoundedHit(sheenPlain.basicAttackVars.value.normal.physical + sb, { floor: 238, round: 239 }, sheenPlain, '13-14 Front Sheen AA');
		assertRoundedHit(abilityVar(sheenPlain, 'passive', 'TotalAttackDamage') + sb, { floor: 275, round: 276 }, sheenPlain, '13-15 Back Sheen AA');
		assertRoundedHit(abilityVar(sheenPlain, 'q', 'FrontAttackDamage') + sb, { floor: 310, round: 310 }, sheenPlain, '13-16 Front Q Sheen AA');
		assertRoundedHit(abilityVar(sheenPlain, 'q', 'BackstabAttackDamage') + sb, { floor: 487, round: 488 }, sheenPlain, '13-17 Back Q Sheen AA');

		const { damageSource: sheenCritIePlain } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.sheen, ...critIeItems] }, 'TargetDummy');
		const sbCrit = itemVar(sheenCritIePlain, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		assertRoundedHit(abilityVar(sheenCritIePlain, 'q', 'FrontCritDamage') + sbCrit, { floor: 841, round: 841 }, sheenCritIePlain, '13-18 Front Q Sheen IE crit');
		assertRoundedHit(abilityVar(sheenCritIePlain, 'q', 'BackstabCritDamage') + sbCrit, { floor: 961, round: 961 }, sheenCritIePlain, '13-19 Back Q Sheen IE crit');
		assertAbilityDamage(sheenCritIePlain, 'q', 'BackstabCritDamage', { floor: 847, round: 847 }, '13-20 Back Q IE crit without Sheen');

		const { damageSource: sheenCritIeRanduin } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.sheen, ...critIeItems] }, 'TargetDummy', randuinDummy);
		const sbRanduin = itemVar(sheenCritIeRanduin, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		assertRoundedHit(abilityVar(sheenCritIeRanduin, 'q', 'FrontCritDamage') + sbRanduin, { floor: 356, round: 356 }, sheenCritIeRanduin, '13-21 Front Q Sheen IE crit vs Randuin');
		assertRoundedHit(abilityVar(sheenCritIeRanduin, 'q', 'BackstabCritDamage') + sbRanduin, { floor: 404, round: 404 }, sheenCritIeRanduin, '13-22 Back Q Sheen IE crit vs Randuin');
	});

	await t.test('13C | Follow-ups (IE vs Randuin non-natural crit, Shojin 4, Plated Steelcaps)', async () => {
		const { damageSource: ieRanduin } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(ieRanduin, 'q', 'BackstabAttackDamage', { floor: 374, round: 375 }, '13C Behind Q IE non-natural crit vs Randuin');
		assertAbilityDamage(ieRanduin, 'q', 'BackstabCritDamage', { floor: 338, round: 339 }, '13C Behind Q IE natural crit vs Randuin');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Shaco', { ...shacoBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'> }, 'TargetDummy');
		assertAbilityDamage(shojin4, 'q', 'FrontAttackDamage', { floor: 268, round: 268 }, '13C Shojin 4 Front Q AA');
		assertAbilityDamage(shojin4, 'q', 'BackstabAttackDamage', { floor: 503, round: 503 }, '13C Shojin 4 Behind Q AA');

		const { damageSource: steelcaps } = await setupDamagePair(fixture, 'Shaco', shacoBase, 'TargetDummy', steelcapsDummy);
		assertAbilityDamage(steelcaps, 'q', 'FrontAttackDamage', { floor: 141, round: 141 }, '13C Steelcaps Front Q AA');
		assertAbilityDamage(steelcaps, 'q', 'BackstabAttackDamage', { round: 269 }, '13C Steelcaps Behind Q AA');
	});
});

test('dmg mults block 14 | Yasuo Passive (190% crit) and Q (Steel Tempest)', async (t) => {
	const yasuoBase: IOverrides<'Yasuo'> = {
		level: 18,
		abilityLevels: { q: 5, e: 5 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};

	const threeCloaks = [ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility];
	const iePd = [ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.phantomDancer];
	const randuinDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.randuinsOmen] };
	const steelcapsDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.platedSteelcaps] };
	const wardenDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.wardensMail] };

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function abilityVar(damageSource: DamageSource, abilityKey: 'q' | 'e', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	await t.test('14A | Passive crit damage (190%), IE, Randuin, and Shadowflame (14-0 to 14-7)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Yasuo', yasuoBase, 'TargetDummy');
		assertBasicAttackDamage(bare, { floor: { physical: 113 }, round: { physical: 113 } }, '14-0 AA plain');

		const { damageSource: cloaks } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: threeCloaks }, 'TargetDummy');
		assertBasicAttackDamage(cloaks, { floor: { physical: 215 }, round: { physical: 215 } }, '14-1 3x Cloak AA crit', 'crit');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertBasicAttackDamage(ie, { floor: { physical: 411 }, round: { physical: 411 } }, '14-2 IE AA crit', 'crit');

		const { damageSource: cloaksRanduin } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: threeCloaks }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(cloaksRanduin, { floor: { physical: 86 }, round: { physical: 86 } }, '14-3 3x Cloak AA crit vs Randuin', 'crit');

		const { damageSource: ieRanduin } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(ieRanduin, { floor: { physical: 164 }, round: { physical: 165 } }, '14-4 IE AA crit vs Randuin', 'crit');

		const { damageSource: sf } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.shadowflame] }, 'TargetDummy', { currentHealth: 368 });
		assertAbilityDamage(sf, 'e', 'TotalDamage', { floor: 248, round: 248 }, '14-5 Shadowflame E');

		const { damageSource: sfIe } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', { currentHealth: 315 });
		assertAbilityDamage(sfIe, 'e', 'TotalDamage', { floor: 279, round: 279 }, '14-6 Shadowflame + IE E (0 stacks)');
		assertRoundedHit(abilityVar(sfIe, 'e', 'TotalDamage') + abilityVar(sfIe, 'e', 'BonusDamagePerStack'), { floor: 349, round: 349 }, sfIe, '14-6b Shadowflame + IE E (1 stack)');

		const { damageSource: sfIeRanduin } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', {
			...randuinDummy,
			currentHealth: 479,
		});
		assertAbilityDamage(sfIeRanduin, 'e', 'TotalDamage', { floor: 262, round: 262 }, '14-7 Shadowflame + IE E vs Randuin');
	});

	await t.test('14B | Q Steel Tempest (14-8 to 14-18)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Yasuo', yasuoBase, 'TargetDummy');
		assertAbilityDamage(bare, 'q', 'TotalDamage', { floor: 233, round: 233 }, '14-8 D1 Q plain');
		assertAbilityDamage(bare, 'q', 'SubsequentDamage', { floor: 233, round: 233 }, '14-8 D2 Q plain');

		const { damageSource: cloaks } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: threeCloaks }, 'TargetDummy');
		assertAbilityDamage(cloaks, 'q', 'TotalDamageCrit', { floor: 335, round: 335 }, '14-9 D1 Q crit');
		assertAbilityDamage(cloaks, 'q', 'SubsequentCritDamage', { floor: 335, round: 335 }, '14-9 D2 Q crit');

		const { damageSource: iePdPlain } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: iePd }, 'TargetDummy');
		assertAbilityDamage(iePdPlain, 'q', 'TotalDamageCrit', { floor: 531, round: 531 }, '14-10 D1 Q IE+PD crit');
		assertAbilityDamage(iePdPlain, 'q', 'SubsequentCritDamage', { floor: 531, round: 531 }, '14-10 D2 Q IE+PD crit');

		const { damageSource: witsSheen } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.sheen] }, 'TargetDummy');
		const qD1 = abilityVar(witsSheen, 'q', 'TotalDamage');
		const sb = itemVar(witsSheen, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		const wit = witsSheen.basicAttackVars.value.onHit.magic;
		assertRoundedHit(qD1 + sb, { floor: 335 }, witsSheen, '14-11/12/18 D1 Q + Sheen');
		assertRoundedHit(wit, { floor: 45, round: 45 }, witsSheen, "14-11/12/18 D1 Wit's End");
		assertRoundedHit(qD1 + sb + wit, { floor: 380, round: 381 }, witsSheen, "14-11/12/18 D1 Q + Sheen + Wit's End");
		assertAbilityDamage(witsSheen, 'q', 'SubsequentDamage', { floor: 233, round: 233 }, '14-11/12/18 D2 Q');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'> }, 'TargetDummy');
		assertAbilityDamage(shojin4, 'q', 'TotalDamage', { floor: 278, round: 278 }, '14-13 D1 Q Shojin 4');
		assertAbilityDamage(shojin4, 'q', 'SubsequentDamage', { floor: 311, round: 312 }, '14-13 D2 Q Shojin 4');

		const { damageSource: steelcaps } = await setupDamagePair(fixture, 'Yasuo', yasuoBase, 'TargetDummy', steelcapsDummy);
		assertAbilityDamage(steelcaps, 'q', 'TotalDamage', { floor: 167, round: 168 }, '14-14 D1 Q Steelcaps');
		assertAbilityDamage(steelcaps, 'q', 'SubsequentDamage', { floor: 186, round: 187 }, '14-14 D2 Q Steelcaps');

		const { damageSource: warden } = await setupDamagePair(fixture, 'Yasuo', yasuoBase, 'TargetDummy', wardenDummy);
		assertAbilityDamage(warden, 'q', 'TotalDamage', { floor: 151, round: 152 }, '14-15 D1 Q Warden');
		assertAbilityDamage(warden, 'q', 'SubsequentDamage', { floor: 166, round: 167 }, '14-15 D2 Q Warden');

		const { damageSource: iePdRanduin } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: iePd }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(iePdRanduin, 'q', 'TotalDamageCrit', { floor: 212, round: 213 }, '14-16 D1 Q IE+PD crit vs Randuin');
		assertAbilityDamage(iePdRanduin, 'q', 'SubsequentCritDamage', { floor: 212, round: 213 }, '14-16 D2 Q IE+PD crit vs Randuin');

		const { damageSource: sundered } = await setupDamagePair(fixture, 'Yasuo', { ...yasuoBase, items: [ITEMS_BY_NAME.sunderedSky] }, 'TargetDummy');
		assertItemDamage(sundered, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage', { floor: 233, round: 233 }, '14-17 Sundered Sky AA');
	});
});

test('dmg mults block 15 | Yone Passive (50/50 split) and Q (Mortal Steel)', async (t) => {
	const yoneBase: IOverrides<'Yone'> = {
		level: 18,
		abilityLevels: { q: 5, w: 5 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
	};
	const bladeAvg = { passiveBlade: 0 };
	const bladePhys = { passiveBlade: 1 };
	const bladeMixed = { passiveBlade: 2 };

	const threeCloaks = [ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility];
	const iePd = [ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.phantomDancer];
	const randuinDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.randuinsOmen] };
	const steelcapsDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.platedSteelcaps] };
	const wardenDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.wardensMail] };
	const resists100Dummy: IOverrides<'TargetDummy'> = { internalData: { armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'] };

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function abilityVar(damageSource: DamageSource, abilityKey: 'passive' | 'q' | 'w', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	function assertBladeAverage(phys: DamageSource, mixed: DamageSource, avg: DamageSource, key: 'normal' | 'crit', label: string) {
		for (const part of ['physical', 'magic', 'total'] as const) {
			const expected = phys.basicAttackVars.value[key][part] + mixed.basicAttackVars.value[key][part];
			const actual = 2 * avg.basicAttackVars.value[key][part];
			assert.ok(Math.abs(actual - expected) < 1e-9, `${label} ${key}.${part}: 2*avg=${actual} vs phys+mixed=${expected}`);
		}
	}

	await t.test('15A | Passive 1st AA vs 2nd AA (50/50 split) and W (15-0 to 15-11)', async () => {
		const { damageSource: barePhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy');
		const { damageSource: bareMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeMixed }, 'TargetDummy');
		const { damageSource: bareAvg } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeAvg }, 'TargetDummy');
		assertBasicAttackDamage(barePhys, { floor: { physical: 106 }, round: { physical: 107 } }, '15-0 1st AA');
		assertBasicAttackDamage(bareMixed, { floor: { physical: 53, magic: 53, total: 106 }, round: { total: 107 } }, '15-0 2nd AA');
		assertAbilityDamage(barePhys, 'passive', 'MixedBladePhysicalDamage', { floor: 53 }, '15-0 MixedBladePhysicalDamage');
		assertAbilityDamage(barePhys, 'passive', 'MixedBladeMagicDamage', { floor: 53 }, '15-0 MixedBladeMagicDamage');
		assertBladeAverage(barePhys, bareMixed, bareAvg, 'normal', '15-0');

		const { damageSource: cloaksPhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladePhys }, 'TargetDummy');
		const { damageSource: cloaksMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladeMixed }, 'TargetDummy');
		const { damageSource: cloaksAvg } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladeAvg }, 'TargetDummy');
		assertBasicAttackDamage(cloaksPhys, { floor: { physical: 202 }, round: { physical: 203 } }, '15-1 1st AA crit', 'crit');
		assertBasicAttackDamage(cloaksMixed, { floor: { total: 202 }, round: { physical: 101, magic: 101, total: 203 } }, '15-1 2nd AA crit', 'crit');
		assertBladeAverage(cloaksPhys, cloaksMixed, cloaksAvg, 'crit', '15-1');

		const { damageSource: iePhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.infinityEdge], internalData: bladePhys }, 'TargetDummy');
		const { damageSource: ieMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.infinityEdge], internalData: bladeMixed }, 'TargetDummy');
		assertBasicAttackDamage(iePhys, { floor: { physical: 397 }, round: { physical: 397 } }, '15-2 1st AA crit', 'crit');
		assertBasicAttackDamage(ieMixed, { floor: { total: 397 }, round: { physical: 199, magic: 199, total: 397 } }, '15-2 2nd AA crit', 'crit');

		const { damageSource: resPhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy', resists100Dummy);
		const { damageSource: resMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeMixed }, 'TargetDummy', resists100Dummy);
		assertBasicAttackDamage(resPhys, { floor: { physical: 53 }, round: { physical: 53 } }, '15-3 1st AA 100/100');
		assertBasicAttackDamage(resMixed, { floor: { physical: 26, magic: 26, total: 53 }, round: { total: 53 } }, '15-3 2nd AA 100/100');
		assertAbilityDamage(resPhys, 'passive', 'MixedBladePhysicalDamage', { floor: 26 }, '15-3 MixedBladePhysicalDamage');
		assertAbilityDamage(resPhys, 'passive', 'MixedBladeMagicDamage', { floor: 26 }, '15-3 MixedBladeMagicDamage');

		const { damageSource: abyssal } = await setupDamagePair(
			fixture,
			'Yone',
			{ ...yoneBase, items: [ITEMS_BY_NAME.abyssalMask], internalItemData: { unmake: 1 } satisfies IInternalItemDataOf<'abyssalMask'>, internalData: bladeMixed },
			'TargetDummy',
		);
		assertBasicAttackDamage(abyssal, { floor: { physical: 53, magic: 59, total: 113 }, round: { total: 113 } }, '15-4 Abyssal 2nd AA');
		assertAbilityDamage(abyssal, 'passive', 'MixedBladePhysicalDamage', { floor: 53 }, '15-4 MixedBladePhysicalDamage');
		assertAbilityDamage(abyssal, 'passive', 'MixedBladeMagicDamage', { floor: 59 }, '15-4 MixedBladeMagicDamage');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'>, internalData: bladeMixed }, 'TargetDummy');
		assertBasicAttackDamage(shojin4, { floor: { physical: 75, magic: 75, total: 151 }, round: { total: 152 } }, '15-5 Shojin 4 2nd AA');
		assertAbilityDamage(shojin4, 'passive', 'MixedBladePhysicalDamage', { floor: 75 }, '15-5 MixedBladePhysicalDamage');
		assertAbilityDamage(shojin4, 'passive', 'MixedBladeMagicDamage', { floor: 75 }, '15-5 MixedBladeMagicDamage');

		const { damageSource: scPhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy', steelcapsDummy);
		const { damageSource: scMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeMixed }, 'TargetDummy', steelcapsDummy);
		const { damageSource: scAvg } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeAvg }, 'TargetDummy', steelcapsDummy);
		assertBasicAttackDamage(scMixed, { floor: { physical: 38, magic: 48, total: 86 }, round: { total: 87 } }, '15-6 Steelcaps 2nd AA');
		assertAbilityDamage(scPhys, 'passive', 'MixedBladePhysicalDamage', { floor: 38 }, '15-6 MixedBladePhysicalDamage');
		assertAbilityDamage(scPhys, 'passive', 'MixedBladeMagicDamage', { floor: 48 }, '15-6 MixedBladeMagicDamage');
		assertBladeAverage(scPhys, scMixed, scAvg, 'normal', '15-6');

		const { damageSource: wdPhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy', wardenDummy);
		const { damageSource: wdMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeMixed }, 'TargetDummy', wardenDummy);
		const { damageSource: wdAvg } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladeAvg }, 'TargetDummy', wardenDummy);
		assertBasicAttackDamage(wdMixed, { floor: { physical: 30, magic: 53, total: 83 }, round: { total: 84 } }, '15-7 Warden 2nd AA');
		assertAbilityDamage(wdPhys, 'passive', 'MixedBladePhysicalDamage', { floor: 30 }, '15-7 MixedBladePhysicalDamage');
		assertAbilityDamage(wdPhys, 'passive', 'MixedBladeMagicDamage', { floor: 53 }, '15-7 MixedBladeMagicDamage');
		assertBladeAverage(wdPhys, wdMixed, wdAvg, 'normal', '15-7');

		const { damageSource: rdPhys } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladePhys }, 'TargetDummy', randuinDummy);
		const { damageSource: rdMixed } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladeMixed }, 'TargetDummy', randuinDummy);
		const { damageSource: rdAvg } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladeAvg }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(rdMixed, { floor: { total: 111 }, round: { physical: 41, magic: 71 } }, '15-8 3x Cloak Randuin 2nd AA crit', 'crit');
		assertBladeAverage(rdPhys, rdMixed, rdAvg, 'crit', '15-8');

		const { damageSource: sf } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.shadowflame], internalData: bladeMixed }, 'TargetDummy', { currentHealth: 227 });
		assertBasicAttackDamage(sf, { floor: { physical: 48, magic: 48, total: 96 }, round: { total: 96 } }, '15-9 Shadowflame 2nd AA');
		assertAbilityDamage(sf, 'passive', 'MixedBladePhysicalDamage', { floor: 48 }, '15-9 MixedBladePhysicalDamage');
		assertAbilityDamage(sf, 'passive', 'MixedBladeMagicDamage', { floor: 48 }, '15-9 MixedBladeMagicDamage');

		const { damageSource: sfIe } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge], internalData: bladeMixed }, 'TargetDummy', { currentHealth: 291 });
		assertBasicAttackDamage(sfIe, { floor: { physical: 85, magic: 85, total: 171 }, round: { total: 171 } }, '15-10 Shadowflame + IE 2nd AA');
		assertBasicAttackDamage(sfIe, { round: { physical: 187, magic: 187, total: 374 } }, '15-10 Shadowflame + IE 2nd AA crit', 'crit');
		assertAbilityDamage(sfIe, 'passive', 'MixedBladePhysicalDamage', { floor: 85 }, '15-10 MixedBladePhysicalDamage');
		assertAbilityDamage(sfIe, 'passive', 'MixedBladeMagicDamage', { floor: 85 }, '15-10 MixedBladeMagicDamage');

		const { damageSource: sfIeW } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge], internalData: bladeMixed }, 'TargetDummy', { currentHealth: 398 });
		assertAbilityDamage(sfIeW, 'w', 'PhysicalDamage', { floor: 85, round: 85 }, '15-10 W PhysicalDamage');
		assertAbilityDamage(sfIeW, 'w', 'MagicDamage', { round: 107 }, '15-10 W MagicDamage');
		assertRoundedHit(abilityVar(sfIeW, 'w', 'PhysicalDamage') + abilityVar(sfIeW, 'w', 'MagicDamage'), { floor: 192, round: 192 }, sfIeW, '15-10 W total');

		const { damageSource: sheen } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.sheen], internalData: bladePhys }, 'TargetDummy');
		const sb = itemVar(sheen, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		const mixedPhys = abilityVar(sheen, 'passive', 'MixedBladePhysicalDamage');
		const mixedMagic = abilityVar(sheen, 'passive', 'MixedBladeMagicDamage');
		assertRoundedHit(sheen.basicAttackVars.value.normal.physical + sb, { floor: 202 }, sheen, '15-11 1st AA + Sheen');
		assertRoundedHit(mixedPhys + sb, { floor: 149 }, sheen, '15-11 2nd AA phys + Sheen');
		assertRoundedHit(mixedMagic, { floor: 53 }, sheen, '15-11 2nd AA magic');
		assertRoundedHit(mixedPhys + sb + mixedMagic, { floor: 202, round: 203 }, sheen, '15-11 2nd AA + Sheen total');
	});

	await t.test('15B | Q Mortal Steel (15-12 to 15-22)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy');
		assertAbilityDamage(bare, 'q', 'QDamage', { floor: 237, round: 237 }, '15-12 D1 Q plain');
		assertAbilityDamage(bare, 'q', 'SubsequentDamage', { floor: 237, round: 237 }, '15-12 D2 Q plain');

		const { damageSource: cloaks } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: threeCloaks, internalData: bladePhys }, 'TargetDummy');
		assertAbilityDamage(cloaks, 'q', 'TotalDamageCrit', { floor: 338, round: 338 }, '15-13 D1 Q crit');
		assertAbilityDamage(cloaks, 'q', 'SubsequentCritDamage', { floor: 338, round: 338 }, '15-13 D2 Q crit');

		const { damageSource: iePdPlain } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: iePd, internalData: bladePhys }, 'TargetDummy');
		assertAbilityDamage(iePdPlain, 'q', 'TotalDamageCrit', { round: 542 }, '15-14 D1 Q IE+PD crit');
		assertAbilityDamage(iePdPlain, 'q', 'SubsequentCritDamage', { round: 542 }, '15-14 D2 Q IE+PD crit');

		const { damageSource: witsSheen } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.sheen], internalData: bladePhys }, 'TargetDummy');
		const qD1 = abilityVar(witsSheen, 'q', 'QDamage');
		const sb = itemVar(witsSheen, ITEM_NAME_TO_ID.sheen, 'SpellbladeDamage');
		const wit = witsSheen.basicAttackVars.value.onHit.magic;
		assertRoundedHit(qD1 + sb, { floor: 333 }, witsSheen, '15-15/16 D1 Q + Sheen');
		assertRoundedHit(wit, { floor: 45, round: 45 }, witsSheen, "15-15/16 D1 Wit's End");
		assertRoundedHit(qD1 + sb + wit, { floor: 378, round: 378 }, witsSheen, "15-15/16 D1 Q + Sheen + Wit's End");
		assertAbilityDamage(witsSheen, 'q', 'SubsequentDamage', { floor: 237, round: 237 }, '15-15/16 D2 Q');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'>, internalData: bladePhys }, 'TargetDummy');
		assertAbilityDamage(shojin4, 'q', 'QDamage', { floor: 284, round: 284 }, '15-17 D1 Q Shojin 4');
		assertAbilityDamage(shojin4, 'q', 'SubsequentDamage', { floor: 318, round: 319 }, '15-17 D2 Q Shojin 4');

		const { damageSource: steelcaps } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy', steelcapsDummy);
		assertAbilityDamage(steelcaps, 'q', 'QDamage', { floor: 170, round: 171 }, '15-18 D1 Q Steelcaps');
		assertAbilityDamage(steelcaps, 'q', 'SubsequentDamage', { floor: 189, round: 190 }, '15-18 D2 Q Steelcaps');

		const { damageSource: warden } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, internalData: bladePhys }, 'TargetDummy', wardenDummy);
		assertAbilityDamage(warden, 'q', 'QDamage', { floor: 154, round: 154 }, '15-19 D1 Q Warden');
		assertAbilityDamage(warden, 'q', 'SubsequentDamage', { floor: 169, round: 169 }, '15-19 D2 Q Warden');

		const { damageSource: iePdRanduin } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: iePd, internalData: bladePhys }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(iePdRanduin, 'q', 'TotalDamageCrit', { floor: 216, round: 217 }, '15-20 D1 Q IE+PD crit vs Randuin');
		assertAbilityDamage(iePdRanduin, 'q', 'SubsequentCritDamage', { floor: 216, round: 217 }, '15-20 D2 Q IE+PD crit vs Randuin');

		const { damageSource: iePdWitRanduin } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [...iePd, ITEMS_BY_NAME.witsEnd], internalData: bladePhys }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(iePdWitRanduin, 'q', 'TotalDamageCrit', { round: 217 }, '15-21 D1 Q vs Randuin');
		assertRoundedHit(iePdWitRanduin.basicAttackVars.value.onHit.magic, { floor: 45, round: 45 }, iePdWitRanduin, "15-21 D1 Wit's End");
		assertRoundedHit(abilityVar(iePdWitRanduin, 'q', 'TotalDamageCrit') + iePdWitRanduin.basicAttackVars.value.onHit.magic, { floor: 261 }, iePdWitRanduin, "15-21 D1 Q + Wit's End vs Randuin");
		assertAbilityDamage(iePdWitRanduin, 'q', 'SubsequentCritDamage', { floor: 216, round: 217 }, '15-21 D2 Q vs Randuin');

		const { damageSource: iePdWitSfRanduin } = await setupDamagePair(fixture, 'Yone', { ...yoneBase, items: [...iePd, ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.shadowflame], internalData: bladePhys }, 'TargetDummy', {
			...randuinDummy,
			currentHealth: 388,
		});
		assertAbilityDamage(iePdWitSfRanduin, 'q', 'TotalDamageCrit', { round: 207 }, '15-22 D1 Q vs Randuin');
		assertRoundedHit(iePdWitSfRanduin.basicAttackVars.value.onHit.magic, { round: 53 }, iePdWitSfRanduin, "15-22 D1 Wit's End SF");
		assertRoundedHit(abilityVar(iePdWitSfRanduin, 'q', 'TotalDamageCrit') + iePdWitSfRanduin.basicAttackVars.value.onHit.magic, { floor: 260 }, iePdWitSfRanduin, "15-22 D1 Q + Wit's End SF vs Randuin");
		assertAbilityDamage(iePdWitSfRanduin, 'q', 'SubsequentCritDamage', { round: 207 }, '15-22 D2 Q vs Randuin');
	});

	await t.test('15C | Fiendhunter Bolts + Sundered Sky on Yone', async () => {
		const oBarrageOn = { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'>;

		const { damageSource: pdPhys } = await setupDamagePair(
			fixture,
			'Yone',
			{ ...yoneBase, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.phantomDancer], internalItemData: oBarrageOn, internalData: bladePhys },
			'TargetDummy',
		);
		const pdFirst = itemVar(pdPhys, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage');
		const pdTrue = itemVar(pdPhys, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage');
		assertRoundedHit(pdFirst, { round: 223 }, pdPhys, '15C PD AA1 FirstStrikeDamage');
		assertRoundedHit(pdTrue, { round: 42 }, pdPhys, '15C PD AA1 CritStrikeTrueDamage');
		assertRoundedHit(pdFirst + pdTrue, { floor: 264, round: 265 }, pdPhys, '15C PD AA1 total');
		assertBasicAttackDamage(pdPhys, { round: { true: 42 } }, '15C PD AA1 crit true', 'crit');

		const { damageSource: pdMixed } = await setupDamagePair(
			fixture,
			'Yone',
			{ ...yoneBase, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.phantomDancer], internalItemData: oBarrageOn, internalData: bladeMixed },
			'TargetDummy',
		);
		assertBasicAttackDamage(pdMixed, { round: { physical: 112, magic: 112, total: 223 } }, '15C PD AA2 forced crit', 'normal');
		assertBasicAttackDamage(pdMixed, { round: { true: 42 } }, '15C PD AA2 crit true', 'crit');
		assertRoundedHit(pdMixed.basicAttackVars.value.normal.total + pdMixed.basicAttackVars.value.crit.true, { floor: 264, round: 265 }, pdMixed, '15C PD AA2 total');

		const { damageSource: iePhys } = await setupDamagePair(
			fixture,
			'Yone',
			{ ...yoneBase, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.infinityEdge], internalItemData: oBarrageOn, internalData: bladePhys },
			'TargetDummy',
		);
		const ieFirst = itemVar(iePhys, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage');
		const ieTrue = itemVar(iePhys, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage');
		assertRoundedHit(ieFirst, { round: 388 }, iePhys, '15C IE AA1 FirstStrikeDamage');
		assertRoundedHit(ieTrue, { round: 73 }, iePhys, '15C IE AA1 CritStrikeTrueDamage');
		assertRoundedHit(ieFirst + ieTrue, { floor: 460, round: 460 }, iePhys, '15C IE AA1 total');
		assertBasicAttackDamage(iePhys, { round: { true: 73 } }, '15C IE AA1 crit true', 'crit');

		const { damageSource: ieMixed } = await setupDamagePair(
			fixture,
			'Yone',
			{ ...yoneBase, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.infinityEdge], internalItemData: oBarrageOn, internalData: bladeMixed },
			'TargetDummy',
		);
		assertBasicAttackDamage(ieMixed, { round: { physical: 194, magic: 194, total: 388 } }, '15C IE AA2 forced crit', 'normal');
		assertBasicAttackDamage(ieMixed, { round: { true: 73 } }, '15C IE AA2 crit true', 'crit');
		assertRoundedHit(ieMixed.basicAttackVars.value.normal.total + ieMixed.basicAttackVars.value.crit.true, { floor: 460, round: 460 }, ieMixed, '15C IE AA2 total');
	});
});

test('dmg mults block 16 | Senna Passive (160% crit, 182.5% IE, 20% AD on-hit)', async (t) => {
	const sennaBase: IOverrides<'Senna'> = {
		level: 18,
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
		internalData: { passiveStacks: 0, passiveStealTargetMS: 0 },
	};

	const fourCloaks = [ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility];
	const randuinDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.randuinsOmen] };
	const steelcapsDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.platedSteelcaps] };
	const wardenDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.wardensMail] };

	function itemVar(damageSource: DamageSource, itemId: string, variable: string): number {
		return damageSource.computed.items.value.find((entry) => entry?.item.id === itemId)?.variables.get(variable)?.value as number;
	}

	function passiveVar(damageSource: DamageSource, variable: string): number {
		return damageSource.computed.abilities.value.passive[0]?.variables.get(variable)?.value as number;
	}

	await t.test('16A | Crit damage, IE, Randuin, Shadowflame, and Sundered Sky (16-0 to 16-7)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Senna', sennaBase, 'TargetDummy');
		assertBasicAttackDamage(bare, { floor: { physical: 72 }, round: { physical: 73 } }, '16-0 AA plain');

		const { damageSource: cloaks } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: fourCloaks }, 'TargetDummy');
		assertBasicAttackDamage(cloaks, { floor: { physical: 109 }, round: { physical: 109 } }, '16-1 4x Cloak AA crit', 'crit');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertBasicAttackDamage(ie, { floor: { physical: 274 }, round: { physical: 275 } }, '16-2 IE AA crit', 'crit');

		const { damageSource: cloaksRanduin } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: fourCloaks }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(cloaksRanduin, { floor: { physical: 43 }, round: { physical: 44 } }, '16-3 4x Cloak AA crit vs Randuin', 'crit');

		const { damageSource: sfGb, damageTarget: sfGbTarget } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.hextechGunblade] }, 'TargetDummy', {
			internalData: { hp: 2000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 2000,
		});
		assertItemDamage(sfGb, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 315 }, '16-4 pre-SF Gunblade zap');
		sfGbTarget.currentHealth.value = 739;
		assertItemDamage(sfGb, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 378, round: 378 }, '16-4 Shadowflame + Gunblade');

		const { damageSource: sfIeGb } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.hextechGunblade] }, 'TargetDummy', {
			internalData: { hp: 2000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 739,
		});
		assertItemDamage(sfIeGb, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 397, round: 397 }, '16-5 Shadowflame + IE + Gunblade');

		const { damageSource: sundered } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.sunderedSky] }, 'TargetDummy');
		assertRoundedHit(itemVar(sundered, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage') + passiveVar(sundered, 'BonusOnHitDamageOnCrit'), { floor: 149, round: 149 }, sundered, '16-6 Sundered Sky plain');

		const { damageSource: sunderedIeRanduin } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.sunderedSky, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertRoundedHit(
			itemVar(sunderedIeRanduin, ITEM_NAME_TO_ID.sunderedSky, 'FirstStrikeDamage') + passiveVar(sunderedIeRanduin, 'BonusOnHitDamageOnCrit'),
			{ floor: 116, round: 117 },
			sunderedIeRanduin,
			'16-7 Sundered Sky + IE vs Randuin',
		);
	});

	await t.test('16B | Passive 20% AD modifiers (16-8 to 16-13)', async () => {
		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'> }, 'TargetDummy');
		assertBasicAttackDamage(shojin4, { floor: { physical: 129 }, round: { physical: 129 } }, '16-8 Shojin 4 AA');

		const { damageSource: hexoptics } = await setupDamagePair(
			fixture,
			'Senna',
			{ ...sennaBase, items: [ITEMS_BY_NAME.hexoptics], internalItemData: { magnification: 500, arcaneAim: 0 } satisfies IInternalItemDataOf<'hexoptics'> },
			'TargetDummy',
		);
		assertBasicAttackDamage(hexoptics, { floor: { physical: 150 }, round: { physical: 151 } }, '16-9 Hexoptics 500+ non-crit AA');

		const { damageSource: steelcaps } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.bfSword] }, 'TargetDummy', steelcapsDummy);
		assertBasicAttackDamage(steelcaps, { floor: { physical: 88 }, round: { physical: 89 } }, '16-10 BF Sword vs Steelcaps AA');

		const { damageSource: warden } = await setupDamagePair(fixture, 'Senna', sennaBase, 'TargetDummy', wardenDummy);
		assertBasicAttackDamage(warden, { floor: { physical: 43 }, round: { physical: 43 } }, '16-11 bare vs Warden AA');

		const { damageSource: runaan } = await setupDamagePair(fixture, 'Senna', { ...sennaBase, items: [ITEMS_BY_NAME.runaan] }, 'TargetDummy');
		assertItemDamage(runaan, ITEM_NAME_TO_ID.runaan, 'TotalBoltDamage', { floor: 48, round: 49 }, '16-12 Runaan non-crit bolt');

		const { damageSource: fhIe } = await setupDamagePair(
			fixture,
			'Senna',
			{ ...sennaBase, items: [ITEMS_BY_NAME.fiendhunterBolts, ITEMS_BY_NAME.infinityEdge], internalItemData: { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'> },
			'TargetDummy',
		);
		assertBasicAttackDamage(fhIe, { floor: { physical: 225 }, round: { physical: 225 } }, '16-13 Fiendhunter + IE forced non-crit', 'normal');
		assertBasicAttackDamage(fhIe, { round: { physical: 275, true: 37, total: 312 }, floor: { total: 312 } }, '16-13 Fiendhunter + IE natural crit', 'crit');
		assertItemDamage(fhIe, ITEM_NAME_TO_ID.fiendhunterBolts, 'CritStrikeTrueDamage', { round: 37 }, '16-13 CritStrikeTrueDamage');
	});
});

test('dmg mults block 17 | Jhin (Passive -25% crit & 4th shot, R, and Q)', async (t) => {
	const jhinBase: IOverrides<'Jhin'> = {
		level: 18,
		abilityLevels: { q: 5, w: 5, e: 5, r: 3 },
		runes: {
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'health',
			},
		},
		internalData: { isPassiveMSActive: 0 },
	};

	const fourCloaks = [ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.cloakOfAgility];
	const randuinDummy: IOverrides<'TargetDummy'> = { items: [ITEMS_BY_NAME.randuinsOmen] };
	const randuin4000Dummy: IOverrides<'TargetDummy'> = {
		internalData: { hp: 4000 } as IOverrides<'TargetDummy'>['internalData'],
		items: [ITEMS_BY_NAME.randuinsOmen],
		currentHealth: 4350,
	};
	const randuin5000Dummy: IOverrides<'TargetDummy'> = {
		internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
		items: [ITEMS_BY_NAME.randuinsOmen],
		currentHealth: 4464,
	};
	const steelcaps5000Dummy: IOverrides<'TargetDummy'> = {
		internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
		items: [ITEMS_BY_NAME.platedSteelcaps],
		currentHealth: 4545,
	};

	function abilityVar(damageSource: DamageSource, abilityKey: 'q' | 'r', variable: string): number {
		return damageSource.computed.abilities.value[abilityKey][0]?.variables.get(variable)?.value as number;
	}

	await t.test('17A | Regular crits (shots 1-3) and Shadowflame on E (17-0 to 17-5)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy');
		assertBasicAttackDamage(bare, { floor: { physical: 211 }, round: { physical: 211 } }, '17-0 AA plain');

		const { damageSource: cloaks } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: fourCloaks }, 'TargetDummy');
		assertBasicAttackDamage(cloaks, { floor: { physical: 362 }, round: { physical: 363 } }, '17-1 4x Cloak AA crit', 'crit');

		const { damageSource: ie } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');
		assertBasicAttackDamage(ie, { floor: { physical: 583 }, round: { physical: 584 } }, '17-2 IE AA crit', 'crit');

		const { damageSource: cloaksRanduin } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: fourCloaks }, 'TargetDummy', randuinDummy);
		assertBasicAttackDamage(cloaksRanduin, { floor: { physical: 145 }, round: { physical: 145 } }, '17-3 4x Cloak AA crit vs Randuin', 'crit');

		const { damageSource: sf } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.shadowflame] }, 'TargetDummy', {
			internalData: { hp: 3000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 1133,
		});
		assertAbilityDamage(sf, 'e', 'TotalDamage', { floor: 747, round: 747 }, '17-4 Shadowflame E');

		const { damageSource: sfIe } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 1903,
		});
		assertAbilityDamage(sfIe, 'e', 'TotalDamage', { round: 976 }, '17-5 Shadowflame + IE E');
	});

	await t.test('17B | Passive 4th shot and modifiers (17-6 to 17-9b, 17-24 to 17-28)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy');
		assertAbilityDamage(bare, 'passive', 'FourthShotDamage', { floor: 316, round: 317 }, '17-6 bare 4th shot full HP');

		const { damageSource: bare5000, damageTarget: bare5000Target } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 4367,
		});
		assertAbilityDamage(bare5000, 'passive', 'FourthShotDamage', { round: 475 }, '17-7 bare 4th shot 4367/5000');
		bare5000Target.currentHealth.value = 2943;
		assertAbilityDamage(bare5000, 'passive', 'FourthShotDamage', { round: 831 }, '17-7b bare 4th shot 2943/5000');

		const { damageSource: ie5000, damageTarget: ie5000Target } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 1580,
		});
		assertAbilityDamage(ie5000, 'passive', 'FourthShotDamage', { round: 1439 }, '17-8 IE 4th shot 1580/5000');
		ie5000Target.currentHealth.value = 3360;
		assertAbilityDamage(ie5000, 'passive', 'FourthShotDamage', { round: 994 }, '17-8b IE 4th shot 3360/5000');

		const { damageSource: randuin5000, damageTarget: randuin5000Target } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy', randuin5000Dummy);
		assertAbilityDamage(randuin5000, 'passive', 'FourthShotDamage', { floor: 215, round: 215 }, '17-9 bare 4th shot vs Randuin 4464/5350');
		randuin5000Target.currentHealth.value = 1785;
		assertAbilityDamage(randuin5000, 'passive', 'FourthShotDamage', { floor: 483, round: 483 }, '17-9b bare 4th shot vs Randuin 1785/5350');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'> }, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 4173,
		});
		assertAbilityDamage(shojin4, 'passive', 'FourthShotDamage', { round: 621 }, '17-24 Shojin 4 4th shot');

		const { damageSource: actualizer } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.actualizer], internalItemData: { empowered: 1 } satisfies IInternalItemDataOf<'actualizer'> }, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 3876,
		});
		assertAbilityDamage(actualizer, 'passive', 'FourthShotDamage', { floor: 574, round: 574 }, '17-25 Actualizer 4th shot');

		const { damageSource: hexoptics } = await setupDamagePair(
			fixture,
			'Jhin',
			{ ...jhinBase, items: [ITEMS_BY_NAME.hexoptics], internalItemData: { magnification: 500, arcaneAim: 0 } satisfies IInternalItemDataOf<'hexoptics'> },
			'TargetDummy',
			{
				internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
				currentHealth: 3815,
			},
		);
		assertAbilityDamage(hexoptics, 'passive', 'FourthShotDamage', { round: 834 }, '17-26 Hexoptics 4th shot');

		const { damageSource: steelcaps } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy', steelcaps5000Dummy);
		assertAbilityDamage(steelcaps, 'passive', 'FourthShotDamage', { round: 310 }, '17-27 bare 4th shot vs Steelcaps');

		const { damageSource: fiendhunter } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.fiendhunterBolts], internalItemData: { oBarrage: 1 } satisfies IInternalItemDataOf<'fiendhunterBolts'> }, 'TargetDummy', {
			internalData: { hp: 5000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 3898,
		});
		assertAbilityDamage(fiendhunter, 'passive', 'FourthShotDamage', { floor: 674, round: 674 }, '17-28 Fiendhunter 4th shot');
	});

	await t.test('17C | R Curtain Call missing-HP scaling and 4th shot crit (17-10 to 17-20)', async () => {
		const { damageSource: bare, damageTarget: bareTarget } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy');
		assertAbilityDamage(bare, 'r', 'DamageCalc', { floor: 244, round: 245 }, '17-10 R DamageCalc full HP');
		assertAbilityDamage(bare, 'r', 'ShotDamage', { floor: 244, round: 245 }, '17-10 R shot 1 full HP');
		assertAbilityDamage(bare, 'r', 'FourthShotDamage', { floor: 489, round: 490 }, '17-12 R shot 4 full HP');

		bareTarget.currentHealth.value = 685;
		assertAbilityDamage(bare, 'r', 'ShotDamage', { floor: 476, round: 476 }, '17-11 R shot 1 685/1000');

		const { damageSource: bare4000, damageTarget: bare4000Target } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy', {
			internalData: { hp: 4000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 3756,
		});
		assertAbilityDamage(bare4000, 'r', 'FourthShotDamage', { floor: 579, round: 579 }, '17-13 R shot 4 3756/4000');
		bare4000Target.currentHealth.value = 3123;
		assertAbilityDamage(bare4000, 'r', 'FourthShotDamage', { round: 812 }, '17-13b R shot 4 3123/4000');

		const { damageSource: ie4000, damageTarget: ie4000Target } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', {
			internalData: { hp: 4000 } as IOverrides<'TargetDummy'>['internalData'],
			currentHealth: 4000,
		});
		assertAbilityDamage(ie4000, 'r', 'FourthShotDamage', { floor: 636, round: 636 }, '17-14 IE R shot 4 full 4000 HP');
		ie4000Target.currentHealth.value = 2987;
		assertAbilityDamage(ie4000, 'r', 'FourthShotDamage', { round: 1120 }, '17-14b IE R shot 4 2987/4000');

		const { damageSource: ieRanduin } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(ieRanduin, 'r', 'FourthShotDamage', { floor: 254, round: 254 }, '17-16 IE R shot 4 vs Randuin 1350 full');

		const { damageSource: ieRanduin4350, damageTarget: ieRanduin4350Target } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuin4000Dummy);
		assertAbilityDamage(ieRanduin4350, 'r', 'FourthShotDamage', { floor: 254, round: 254 }, '17-17 IE R shot 4 vs Randuin 4350 full');
		ieRanduin4350Target.currentHealth.value = 3823;
		assertAbilityDamage(ieRanduin4350, 'r', 'FourthShotDamage', { round: 347 }, '17-18 IE R shot 4 vs Randuin 3823/4350');

		const stackedItems = [ITEMS_BY_NAME.infinityEdge, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.riftmaker];
		const stackedData = { fWill: 4, corruption: 4 } satisfies IInternalItemDataOf<'shojin' | 'riftmaker'>;

		const { damageSource: stackedRanduin } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: stackedItems, internalItemData: stackedData }, 'TargetDummy', randuinDummy);
		assertAbilityDamage(stackedRanduin, 'r', 'FourthShotDamage', { floor: 324, round: 324 }, '17-19 IE + Shojin 4 + Riftmaker R shot 4 vs Randuin 1350 full');

		const { damageSource: stackedRanduin4350 } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: stackedItems, internalItemData: stackedData }, 'TargetDummy', {
			...randuin4000Dummy,
			currentHealth: 3658,
		});
		assertAbilityDamage(stackedRanduin4350, 'r', 'FourthShotDamage', { floor: 479, round: 479 }, '17-20 IE + Shojin 4 + Riftmaker R shot 4 vs Randuin 3658/4350');
	});

	await t.test('17D | Q Dancing Grenade additive bounce kill amp (17-21 to 17-23)', async () => {
		const { damageSource: bare } = await setupDamagePair(fixture, 'Jhin', jhinBase, 'TargetDummy');
		assertAbilityDamage(bare, 'q', 'TotalDamage', { floor: 300, round: 300 }, '17-21 Q 0 kills');
		assertRoundedHit(abilityVar(bare, 'q', 'TotalDamage') + abilityVar(bare, 'q', 'BonusPerBounceDamage'), { floor: 405 }, bare, '17-22 Q 1 kill');
		assertRoundedHit(abilityVar(bare, 'q', 'TotalDamage') + 2 * abilityVar(bare, 'q', 'BonusPerBounceDamage'), { floor: 510, round: 510 }, bare, '17-22 Q 2 kills');

		const { damageSource: shojin4 } = await setupDamagePair(fixture, 'Jhin', { ...jhinBase, items: [ITEMS_BY_NAME.shojin], internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'> }, 'TargetDummy');
		assertAbilityDamage(shojin4, 'q', 'TotalDamage', { floor: 389 }, '17-23 Q Shojin 4 0 kills');
		assertRoundedHit(abilityVar(shojin4, 'q', 'TotalDamage') + abilityVar(shojin4, 'q', 'BonusPerBounceDamage'), { floor: 526 }, shojin4, '17-23 Q Shojin 4 1 kill');
		assertRoundedHit(abilityVar(shojin4, 'q', 'TotalDamage') + 2 * abilityVar(shojin4, 'q', 'BonusPerBounceDamage'), { floor: 662 }, shojin4, '17-23 Q Shojin 4 2 kills');
		assertAbilityDamage(shojin4, 'q', 'MaxDamage', { floor: 799, round: 799 }, '17-23 Q Shojin 4 3 kills');
	});
});
