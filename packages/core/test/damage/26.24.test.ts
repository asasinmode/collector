import test from 'node:test';
import type { IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS, ITEMS_BY_NAME } from '@lolcalc/data';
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
	});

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

		t.test('shojin', async () => {
			const { damageSource: neeko } = await setupDamagePair(fixture, 'Neeko', neekoCommon, 'TargetDummy');
			const ivern = await setupDamageSource(fixture, 'Ivern', ivernCommon);

			assertBasicAttackDamage(neeko, { floor: { physical: 156 } }, 'raw basic attack, no effects');

			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
			await ivernWEffect.newDataPromise;

			assertBasicAttackDamage(neeko, { floor: { magic: 30, total: 186 } }, 'basic attack + brushmaker');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 30 }, 'brushmaker');

			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { magic: 34, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + ivern 4 shojin');

			/* 4 stacks on self instead of source ivern - still applies to the brushmaker effect */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { magic: 34, total: 190 } }, 'basic attack + brushmaker + self 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + self 4 shojin');

			/* 4 stacks on both, only 1 shojin amp is applied to the damage */
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			assertBasicAttackDamage(neeko, { floor: { magic: 34, total: 190 } }, 'basic attack + brushmaker + both 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 34 }, 'brushmaker + both 4 shojin');
		});

		t.test('actualizer', async () => {
			const { damageSource: neeko } = await setupDamagePair(fixture, 'Neeko', { ...neekoCommon, items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] }, 'TargetDummy');
			const ivern = await setupDamageSource(fixture, 'Ivern', { ...ivernCommon, items: [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.actualizer] });

			assertBasicAttackDamage(neeko, { floor: { physical: 144 } }, 'raw basic attack, no effects');

			const ivernWEffect = neeko.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
			await ivernWEffect.newDataPromise;

			/* basic attack showed 144, last hit on dummy 145, then dummy lost 185 hp */
			assertBasicAttackDamage(neeko, { floor: { magic: 42 }, round: { total: 185 } }, 'basic attack + brushmaker');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 42 }, 'brushmaker');

			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;

			/* total unknown, dummy was already 0 hp due to stacking shojin */
			assertBasicAttackDamage(neeko, { floor: { magic: 47, physical: 144 } }, 'basic attack + brushmaker + self 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + self 4 shojin');

			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 4;
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;

			/* dummy hp lost was 190 */
			assertBasicAttackDamage(neeko, { floor: { magic: 47, physical: 144, total: 190 } }, 'basic attack + brushmaker + ivern 4 shojin');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + ivern 4 shojin');

			(neeko.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(ivern.internalItemData.value as IInternalItemDataOf<'shojin'>).fWill = 0;
			(neeko.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			(ivern.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;

			/* actualizer on either does nothing */
			assertBasicAttackDamage(neeko, { floor: { magic: 47, physical: 144, total: 190 } }, 'basic attack + brushmaker + self 4 shojin + both actualizer');
			assertEffectDamage(neeko, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 47 }, 'brushmaker + self 4 shojin + both actualizer');
		});
	});
});
