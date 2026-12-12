/* the `dmg mults block X` tests in this file refer to the blocks from `@lolcalc/core/docs/damage_mults.md` */
import test from 'node:test';
import type { DamageSource, IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { AbilityType, EffectObjectName, ITEM_NAME_TO_ID } from '@lolcalc/shared';
import fixture from '../fixtures/26.23.1.fixture.json' with { type: 'json' };
import { overridesAppliedEffect, setupDamageSource, setupPatchFixture } from '../utils.ts';
import type { IDamageHitExpectation } from './utils.ts';
import { assertAbilityDamage, assertBasicAttackDamage, assertDragonSoulDamage, assertEffectDamage, assertItemDamage, assertRoundedHit, setupDamagePair } from './utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

const ezrealBase: IOverrides<'Ezreal'> = {
	level: 18,
	abilityLevels: {
		e: 5,
		r: 1,
	},
};

/** 900 + 600 = 1500 bonus HP (0 armor / 0 MR) to max LDR's +15% bonus damage */
const bonusHpDummy: IOverrides<'TargetDummy'> = {
	level: 1,
	items: [ITEMS_BY_NAME.heartsteel, ITEMS_BY_NAME.titanicHydra],
};

test('dmg mults block 0 | rounding baseline', async (t) => {
	await t.test('0.1 / 0.5 / 0.8 | base (0 bonus AD)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Ezreal', ezrealBase, 'TargetDummy');

		assertBasicAttackDamage(damageSource, { floor: { total: 123, physical: 123 }, round: { total: 124, physical: 124 } }, '0.1 AA');
		assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 280, round: 280 }, '0.5 E');
		assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 350, round: 350 }, '0.8 R');
	});

	await t.test("0.2 / 0.6 / 0.9 | +14 bonus AD (Cull + Doran's Bow)", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				...ezrealBase,
				items: [ITEMS_BY_NAME.cull, ITEMS_BY_NAME.doransBow],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 137, physical: 137 }, round: { total: 138, physical: 138 } }, '0.2 AA');
		assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 288, round: 288 }, '0.6 E');
		assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 365, round: 365 }, '0.9 R');
	});

	await t.test("0.3 / 0.7 / 0.10 | +39 bonus AD (Cull + Doran's Bow + Pickaxe)", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				...ezrealBase,
				items: [ITEMS_BY_NAME.cull, ITEMS_BY_NAME.doransBow, ITEMS_BY_NAME.pickaxe],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 162, physical: 162 }, round: { total: 163, physical: 163 } }, '0.3 AA');
		assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 303, round: 303 }, '0.7 E');
		assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 392, round: 393 }, '0.10 R');
	});

	await t.test('0.4 | +55 bonus AD (Guardian Angel)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				...ezrealBase,
				items: [ITEMS_BY_NAME.ga],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 178, physical: 178 }, round: { total: 179, physical: 179 } }, '0.4 AA');
	});
});

test('dmg mults block 1 | attacker damage boosts', async (t) => {
	const ezrealMidQuest: IOverrides<'Ezreal'> = {
		...ezrealBase,
		roleQuest: 'mid',
	};

	await t.test('1A: AP ladder', async (t) => {
		await t.test('1A-0 | Immortal Path', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath],
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 128, physical: 128 }, round: { total: 129, physical: 129 } }, '1A-0 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 291, round: 291 }, '1A-0 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 364, round: 364 }, '1A-0 R');
		});

		await t.test('1A-1 | + Riftmaker', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker],
					internalItemData: {
						corruption: 4,
					} satisfies IInternalItemDataOf<'riftmaker'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 138, physical: 138 }, round: { total: 139, physical: 139 } }, '1A-1 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 383, round: 383 }, '1A-1 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 503, round: 504 }, '1A-1 R');
		});

		await t.test('1A-2 | + Liandry', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.liandry],
					internalItemData: {
						corruption: 4,
						madness: 3,
					} satisfies IInternalItemDataOf<'riftmaker' | 'liandry'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 146, physical: 146 }, round: { total: 146, physical: 146 } }, '1A-2 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 467, round: 467 }, '1A-2 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 631, round: 632 }, '1A-2 R');
		});

		await t.test('1A-3 | + Haunting Guise', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.hauntingGuise],
					internalItemData: {
						corruption: 4,
						madness: 3,
					} satisfies IInternalItemDataOf<'riftmaker' | 'liandry' | 'hauntingGuise'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 153, physical: 153 }, round: { total: 153, physical: 153 } }, '1A-3 AA');
			// 423.37 * 1.24 = 524.9788; dummy "last hit" read 524 instead of 525 (see Display and Rounding Quirks), while HP lost (floor) matches 524
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 524 }, '1A-3 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 718, round: 718 }, '1A-3 R');
		});
	});

	await t.test('1B: AD ladder', async (t) => {
		await t.test('1B-0 | Pickaxe + Immortal Path', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.pickaxe],
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 156, physical: 156 }, round: { total: 157, physical: 157 } }, '1B-0 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 308, round: 308 }, '1B-0 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 394, round: 395 }, '1B-0 R');
		});

		await t.test('1B-1 | + Shojin', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.shojin],
					internalItemData: {
						fWill: 4,
					} satisfies IInternalItemDataOf<'shojin'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 207, physical: 207 }, round: { total: 207, physical: 207 } }, '1B-1 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 377, round: 377 }, '1B-1 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 502, round: 502 }, '1B-1 R');
		});

		await t.test('1B-2 | + LDR', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.ldr],
					internalItemData: {
						fWill: 4,
					} satisfies IInternalItemDataOf<'shojin'>,
				},
				'TargetDummy',
				bonusHpDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 282, physical: 282 }, round: { total: 282, physical: 282 } }, '1B-2 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 455, round: 456 }, '1B-2 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 621, round: 622 }, '1B-2 R');
		});

		await t.test('1B-3 | + Hexoptics', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.ldr, ITEMS_BY_NAME.hexoptics],
					internalItemData: {
						fWill: 4,
						magnification: 500,
					} satisfies IInternalItemDataOf<'shojin' | 'hexoptics'>,
				},
				'TargetDummy',
				bonusHpDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 388, physical: 388 }, round: { total: 388, physical: 388 } }, '1B-3 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 502, round: 503 }, '1B-3 E');
			assertAbilityDamage(damageSource, 'r', 'Damage', { floor: 707, round: 708 }, '1B-3 R');
		});
	});

	await t.test('1C: active effects and chemtech soul', async (t) => {
		await t.test('1C-0 | Immortal Path', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath],
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 128, physical: 128 }, round: { total: 129, physical: 129 } }, '1C-0 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 291, round: 291 }, '1C-0 E');
		});

		await t.test('1C-1 | + Horizon Focus', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.horizonFocus],
					internalItemData: {
						hypershot: 1,
					} satisfies IInternalItemDataOf<'horizonFocus'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 141, physical: 141 }, round: { total: 141, physical: 141 } }, '1C-1 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 388, round: 388 }, '1C-1 E');
		});

		await t.test('1C-2 | + Actualizer', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.actualizer],
					internalItemData: {
						hypershot: 1,
						empowered: 1,
					} satisfies IInternalItemDataOf<'horizonFocus' | 'actualizer'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 141, physical: 141 }, round: { total: 141, physical: 141 } }, '1C-2 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 539, round: 540 }, '1C-2 E');
		});

		await t.test('1C-3 | + Chemtech Soul', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealBase,
					items: [ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.actualizer],
					dragonSoul: 'Chemtech',
					currentHealth: 1,
					internalItemData: {
						hypershot: 1,
						empowered: 1,
					} satisfies IInternalItemDataOf<'horizonFocus' | 'actualizer'>,
				},
				'TargetDummy',
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 152, physical: 152 }, round: { total: 152, physical: 152 } }, '1C-3 AA');
			assertAbilityDamage(damageSource, 'e', 'Damage', { floor: 563, round: 563 }, '1C-3 E');
		});
	});

	await t.test('1E: hexoptics check', async (t) => {
		await t.test('1E-1 | + Hexoptics', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.ldr, ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.horizonFocus],
					internalItemData: {
						fWill: 4,
						magnification: 500,
						hypershot: 1,
					} satisfies IInternalItemDataOf<'shojin' | 'hexoptics' | 'horizonFocus'>,
				},
				'TargetDummy',
				bonusHpDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 382, physical: 382 }, round: { total: 382, physical: 382 } }, '1E-1 AA');
		});

		await t.test('1E-2 | without Hexoptics', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.ldr, ITEMS_BY_NAME.horizonFocus],
					internalItemData: {
						fWill: 4,
						hypershot: 1,
					} satisfies IInternalItemDataOf<'shojin' | 'horizonFocus'>,
				},
				'TargetDummy',
				bonusHpDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 271, physical: 271 }, round: { total: 271, physical: 271 } }, '1E-2 AA');
		});

		await t.test("1E-3 | + Hexoptics + Wit's End", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Ezreal',
				{
					...ezrealMidQuest,
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.ldr, ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.witsEnd],
					internalItemData: {
						fWill: 4,
						magnification: 500,
						hypershot: 1,
					} satisfies IInternalItemDataOf<'shojin' | 'hexoptics' | 'horizonFocus'>,
				},
				'TargetDummy',
				bonusHpDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 440, physical: 382, magic: 58 }, round: { total: 441 } }, '1E-3 AA');
			assertBasicAttackDamage(damageSource, { floor: { total: 58, magic: 58 } }, '1E-3 onHit', 'onHit');
		});
	});
});

const neekoBase: IOverrides<'Neeko'> = {
	level: 18,
	abilityLevels: {
		e: 5,
	},
};

/** 1000 base + 4000 bonus = 5000 max HP (0 armor / 0 MR) */
const hp5000Dummy: IOverrides<'TargetDummy'> = {
	level: 1,
	internalData: {
		imitateInGame: 1,
		hp: 4000,
	} as IOverrides<'TargetDummy'>['internalData'],
};

const celestialActiveData = {
	mbReduction: 1,
	mbSlow: 0,
} satisfies IInternalItemDataOf<'celestialOpposition'>;

function assertLiandryTickDamage(damageSource: DamageSource, expected: IDamageHitExpectation, message = '') {
	const perSecond = damageSource.computed.items.value.find((item) => item?.item.id === ITEM_NAME_TO_ID.liandry)?.variables.get('PerSecondBurn')?.value as number;
	/* deliberately not getting ticks number from liandry item specifics */
	assertRoundedHit(perSecond / 2, expected, damageSource, message || 'liandry.tick');
}

test('dmg mults block 2 | target amplifiers', async (t) => {
	const neekoBlock2Base: IOverrides<'Neeko'> = {
		...neekoBase,
		roleQuest: 'support',
		items: [ITEMS_BY_NAME.ldr, ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.horizonFocus],
		internalItemData: {
			magnification: 500,
			hypershot: 1,
		} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus'>,
	};

	await t.test('2-0 | baseline', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBlock2Base, 'TargetDummy', bonusHpDummy);

		assertBasicAttackDamage(damageSource, { floor: { total: 248, physical: 248 }, round: { total: 248, physical: 248 } }, '2-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 335, round: 336 }, '2-0 E');
	});

	await t.test('2-1 | + Mandate', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBlock2Base,
				items: [...neekoBlock2Base.items!, ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					...neekoBlock2Base.internalItemData,
					command: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus' | 'imperialMandate'>,
			},
			'TargetDummy',
			bonusHpDummy,
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 265, physical: 265 }, round: { total: 266, physical: 266 } }, '2-1 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 411, round: 412 }, '2-1 E');
	});

	await t.test('2-2 | + Mandate + Bloodsong', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBlock2Base,
				items: [...neekoBlock2Base.items!, ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.bloodsong],
				internalItemData: {
					...neekoBlock2Base.internalItemData,
					command: 1,
					bloodsonged: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus' | 'imperialMandate' | 'bloodsong'>,
			},
			'TargetDummy',
			bonusHpDummy,
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 278, physical: 278 }, round: { total: 279, physical: 279 } }, '2-2 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 432, round: 432 }, '2-2 E');
	});

	await t.test('2-3 | + Mandate + Bloodsong + Abyssal', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBlock2Base,
				items: [...neekoBlock2Base.items!, ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					...neekoBlock2Base.internalItemData,
					command: 1,
					bloodsonged: 1,
					unmake: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus' | 'imperialMandate' | 'bloodsong' | 'abyssalMask'>,
			},
			'TargetDummy',
			bonusHpDummy,
		);

		assertBasicAttackDamage(damageSource, { round: { total: 279, physical: 279 } }, '2-3 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 484, round: 484 }, '2-3 E');
	});

	await t.test('2-5 / 2-6 | Bloodsong alone', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBlock2Base,
				items: [...neekoBlock2Base.items!, ITEMS_BY_NAME.bloodsong],
				internalItemData: {
					...neekoBlock2Base.internalItemData,
					bloodsonged: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus' | 'bloodsong'>,
			},
			'TargetDummy',
			bonusHpDummy,
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 260, physical: 260 }, round: { total: 261, physical: 261 } }, '2-5 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 352, round: 353 }, '2-6 E');
	});

	await t.test('2-7 | Abyssal alone', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBlock2Base,
				items: [...neekoBlock2Base.items!, ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					...neekoBlock2Base.internalItemData,
					unmake: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus' | 'abyssalMask'>,
			},
			'TargetDummy',
			bonusHpDummy,
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 376, round: 376 }, '2-7 E');
	});
});

test('dmg mults block 3 | steelcaps and celestial on basic attacks', async (t) => {
	await t.test('3-0 | baseline', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy');

		assertBasicAttackDamage(damageSource, { floor: { total: 90, physical: 90 }, round: { total: 91, physical: 91 } }, '3-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 220, round: 220 }, '3-0 E');
	});

	await t.test('3-1 | Steelcaps', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			items: [ITEMS_BY_NAME.platedSteelcaps],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 65, physical: 65 }, round: { total: 65, physical: 65 } }, '3-1 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 220, round: 220 }, '3-1 E');
	});

	await t.test('3-2 | Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 58, physical: 58 }, round: { total: 59, physical: 59 } }, '3-2 AA');
	});

	await t.test('3-3 | Celestial + Steelcaps', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition, ITEMS_BY_NAME.platedSteelcaps],
			internalItemData: celestialActiveData,
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 42, physical: 42 }, round: { total: 42, physical: 42 } }, '3-3 AA');
	});
});

test("dmg mults block 4 | crits, randuin's, and warden's mail", async (t) => {
	await t.test('4-0 / 4-1 | baseline AA and crit', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy');

		assertBasicAttackDamage(damageSource, { floor: { total: 90, physical: 90 }, round: { total: 91, physical: 91 } }, '4-0 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 181, physical: 181 } }, '4-1 AA crit', 'crit');
	});

	await t.test('4-2 / 4-3 | Randuin', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			items: [ITEMS_BY_NAME.randuinsOmen],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 51, physical: 51 }, round: { total: 52, physical: 52 } }, '4-2 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 72, physical: 72 } }, '4-3 AA crit', 'crit');
	});

	await t.test('4-4 | Randuin + Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertBasicAttackDamage(damageSource, { round: { total: 47, physical: 47 } }, '4-4 AA crit', 'crit');
	});

	await t.test('4-6 / 4-7 | Randuin + Warden', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.wardensMail],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 33, physical: 33 }, round: { total: 34, physical: 34 } }, '4-7 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 48, physical: 48 } }, '4-6 AA crit', 'crit');
	});

	await t.test('4-8 / 4-9 | Randuin + Warden + Steelcaps', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.platedSteelcaps],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 27, physical: 27 }, round: { total: 27, physical: 27 } }, '4-8 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 38, physical: 38 } }, '4-9 AA crit', 'crit');
	});

	await t.test('4-10 / 4-11 | Randuin + Warden + Steelcaps + Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.platedSteelcaps, ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 17, physical: 17 }, round: { total: 18, physical: 18 } }, '4-10 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 25, physical: 25 } }, '4-11 AA crit', 'crit');
	});

	await t.test('4-13 | Hexoptics + Horizon crit vs plain dummy', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					magnification: 500,
					hypershot: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus'>,
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { round: { total: 352, physical: 352 } }, '4-13 AA crit', 'crit');
	});

	await t.test('4-14 | Hexoptics + Horizon crit vs Randuin + Warden + Steelcaps + Celestial', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.hexoptics, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					magnification: 500,
					hypershot: 1,
				} satisfies IInternalItemDataOf<'hexoptics' | 'horizonFocus'>,
			},
			'TargetDummy',
			{
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.platedSteelcaps, ITEMS_BY_NAME.celestialOpposition],
				internalItemData: celestialActiveData,
			},
		);

		assertBasicAttackDamage(damageSource, { round: { total: 50, physical: 50 } }, '4-14 AA crit', 'crit');
	});
});

test("dmg mults block 5 | warden's mail, wit's end, shadowflame, and infinity edge", async (t) => {
	const wardenDummy: IOverrides<'TargetDummy'> = {
		items: [ITEMS_BY_NAME.wardensMail],
	};

	await t.test("5A: warden's mail with abilities, mandate, and bloodsong", async (t) => {
		await t.test('5-0 / 5-1 | no attacker items (20% cap)', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'TargetDummy', wardenDummy);

			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 220, round: 220 }, '5-0 E');
			assertBasicAttackDamage(damageSource, { floor: { total: 51, physical: 51 }, round: { total: 52, physical: 52 } }, '5-1 AA');
		});

		await t.test('5-2 | Pickaxe (flat 15 cap)', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.pickaxe],
				},
				'TargetDummy',
				wardenDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 67, physical: 67 }, round: { total: 68, physical: 68 } }, '5-2 AA');
		});

		await t.test('5-4 | Pickaxe + Mandate + Bloodsong', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					roleQuest: 'support',
					items: [ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.bloodsong],
					internalItemData: {
						command: 1,
						bloodsonged: 1,
					} satisfies IInternalItemDataOf<'imperialMandate' | 'bloodsong'>,
				},
				'TargetDummy',
				wardenDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { total: 77, physical: 77 }, round: { total: 78, physical: 78 } }, '5-4 AA');
		});
	});

	await t.test("5B: magic on-hit (wit's end), shadowflame, and infinity edge", async (t) => {
		await t.test("5-5 / 5-6 | Wit's End vs Warden", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd],
				},
				'TargetDummy',
				wardenDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 51, magic: 45 }, round: { total: 97 } }, '5-5 AA');
			assertBasicAttackDamage(damageSource, { floor: { magic: 45 }, round: { physical: 114, total: 159 } }, '5-6 AA crit', 'crit');
		});

		await t.test("5-7 / 5-8 | Wit's End + IE vs Warden", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.infinityEdge],
				},
				'TargetDummy',
				wardenDummy,
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 103, magic: 45 }, round: { total: 148 } }, '5-7 AA');
			assertBasicAttackDamage(damageSource, { floor: { magic: 45 }, round: { physical: 257, total: 302 } }, '5-8 AA crit', 'crit');
		});

		await t.test("5-9 | Wit's End + Shadowflame vs Warden (<40% HP)", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.shadowflame],
				},
				'TargetDummy',
				{
					...wardenDummy,
					currentHealth: 1,
				},
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 51 }, round: { magic: 54, total: 106 } }, '5-9 AA');
		});

		await t.test("5-10 / 5-11 | Wit's End + Shadowflame vs Warden + Randuin (<40% HP)", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.shadowflame],
				},
				'TargetDummy',
				{
					currentHealth: 1,
					items: [ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.randuinsOmen],
				},
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 33 }, round: { magic: 51, total: 85 } }, '5-10 AA');
			assertBasicAttackDamage(damageSource, { round: { physical: 48, magic: 51 } }, '5-11 AA crit', 'crit');
		});

		await t.test("5-12 / 5-13 | Wit's End + Shadowflame + IE vs Warden + Randuin (<40% HP)", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge],
				},
				'TargetDummy',
				{
					currentHealth: 1,
					items: [ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.randuinsOmen],
				},
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 61 }, round: { magic: 53, total: 115 } }, '5-12 AA');
			assertBasicAttackDamage(damageSource, { round: { physical: 113, magic: 53 } }, '5-13 AA crit', 'crit');
		});

		await t.test("5-16 / 5-17 | Wit's End + Shadowflame + IE vs Warden + Randuin + Steelcaps (<40% HP)", async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.witsEnd, ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge],
				},
				'TargetDummy',
				{
					currentHealth: 1,
					items: [ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.platedSteelcaps],
				},
			);

			assertBasicAttackDamage(damageSource, { floor: { physical: 49 }, round: { magic: 53, total: 103 } }, '5-16 AA');
			assertBasicAttackDamage(damageSource, { round: { physical: 89, magic: 53 } }, '5-17 AA crit', 'crit');
		});

		await t.test('5-18 / 5-19 | Shadowflame (+ IE) E vs Warden + Randuin + Steelcaps (<40% HP)', async () => {
			const dummy: IOverrides<'TargetDummy'> = {
				currentHealth: 1,
				items: [ITEMS_BY_NAME.wardensMail, ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.platedSteelcaps],
			};

			const { damageSource: noIe } = await setupDamagePair(fixture, 'Neeko', { ...neekoBase, items: [ITEMS_BY_NAME.shadowflame] }, 'TargetDummy', dummy);
			assertAbilityDamage(noIe, 'e', 'BaseDamage', { round: 332 }, '5-18 E');

			const { damageSource: withIe } = await setupDamagePair(fixture, 'Neeko', { ...neekoBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', dummy);
			assertAbilityDamage(withIe, 'e', 'BaseDamage', { round: 345 }, '5-19 E');
		});

		await t.test('5-20 / 5-21 | Shadowflame (+ IE) E vs plain dummy (<40% HP)', async () => {
			const lowHpDummy: IOverrides<'TargetDummy'> = { currentHealth: 1 };

			const { damageSource: noIe } = await setupDamagePair(fixture, 'Neeko', { ...neekoBase, items: [ITEMS_BY_NAME.shadowflame] }, 'TargetDummy', lowHpDummy);
			assertAbilityDamage(noIe, 'e', 'BaseDamage', { round: 350 }, '5-20 E');

			const { damageSource: withIe } = await setupDamagePair(fixture, 'Neeko', { ...neekoBase, items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', lowHpDummy);
			assertAbilityDamage(withIe, 'e', 'BaseDamage', { round: 367 }, '5-21 E');
		});
	});
});

test("dmg mults block 6 | damage over time (liandry's burn)", async (t) => {
	const neekoLiandry: IOverrides<'Neeko'> = {
		...neekoBase,
		items: [ITEMS_BY_NAME.liandry],
		internalItemData: {
			madness: 3,
		} satisfies IInternalItemDataOf<'liandry'>,
	};

	await t.test('6-0 | burn only', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoLiandry, 'TargetDummy', hp5000Dummy);

		assertLiandryTickDamage(damageSource, { round: 53 }, '6-0 tick');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 274 }, '6-0 E');
	});

	await t.test('6-1 | + Abyssal', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoLiandry,
				items: [ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					madness: 3,
					unmake: 1,
				} satisfies IInternalItemDataOf<'liandry' | 'abyssalMask'>,
			},
			'TargetDummy',
			hp5000Dummy,
		);

		assertLiandryTickDamage(damageSource, { floor: 59, round: 59 }, '6-1 tick');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 307 }, '6-1 E');
	});

	await t.test('6-3 / 6-4 | + Celestial (off vs active)', async () => {
		const { damageSource: off } = await setupDamagePair(fixture, 'Neeko', neekoLiandry, 'TargetDummy', {
			...hp5000Dummy,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
		});
		assertLiandryTickDamage(off, { floor: 55, round: 55 }, '6-3 tick');
		assertAbilityDamage(off, 'e', 'BaseDamage', { floor: 274 }, '6-3 E');

		const { damageSource: active } = await setupDamagePair(fixture, 'Neeko', neekoLiandry, 'TargetDummy', {
			...hp5000Dummy,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});
		assertLiandryTickDamage(active, { floor: 35, round: 36 }, '6-4 tick');
	});

	await t.test('6-5 | + Horizon', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoLiandry,
				items: [ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					madness: 3,
					hypershot: 1,
				} satisfies IInternalItemDataOf<'liandry' | 'horizonFocus'>,
			},
			'TargetDummy',
			hp5000Dummy,
		);

		assertLiandryTickDamage(damageSource, { floor: 58, round: 58 }, '6-5 tick');
	});

	await t.test('6-6 | + LDR', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoLiandry,
				items: [ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.ldr],
			},
			'TargetDummy',
			hp5000Dummy,
		);

		assertLiandryTickDamage(damageSource, { floor: 60, round: 61 }, '6-6 tick');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 313 }, '6-6 E');
	});
});

test("dmg mults block 7 | amumu's curse", async (t) => {
	await t.test("7-7 | Curse + Wit's End AA", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Amumu',
			{
				level: 18,
				items: [ITEMS_BY_NAME.witsEnd],
				internalData: {
					applyPassive: 1,
				},
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { magic: 45, true: 4 }, round: { total: 171 } }, '7-7 AA');
	});
});

test('dmg mults block 8 | shadowflame follow-up', async (t) => {
	const lowHpDummy: IOverrides<'TargetDummy'> = {
		currentHealth: 1,
	};

	await t.test('8A: shadowflame with multipliers', async (t) => {
		await t.test('8-0 | Shadowflame + Horizon', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.horizonFocus],
					internalItemData: {
						hypershot: 1,
					} satisfies IInternalItemDataOf<'horizonFocus'>,
				},
				'TargetDummy',
				lowHpDummy,
			);

			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 449 }, '8-0 E');
		});

		await t.test('8-1 | Shadowflame + Abyssal', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.abyssalMask],
					internalItemData: {
						unmake: 1,
					} satisfies IInternalItemDataOf<'abyssalMask'>,
				},
				'TargetDummy',
				lowHpDummy,
			);

			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 392 }, '8-1 E');
		});

		await t.test('8-2 | Shadowflame + Celestial', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoBase,
					items: [ITEMS_BY_NAME.shadowflame],
				},
				'TargetDummy',
				{
					...lowHpDummy,
					roleQuest: 'support',
					items: [ITEMS_BY_NAME.celestialOpposition],
					internalItemData: celestialActiveData,
				},
			);

			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 227 }, '8-2 E');
		});
	});

	await t.test("8B: shadowflame on liandry's burn", async (t) => {
		const neekoSfLiandry: IOverrides<'Neeko'> = {
			...neekoBase,
			items: [ITEMS_BY_NAME.shadowflame, ITEMS_BY_NAME.liandry],
			internalItemData: {
				madness: 3,
			} satisfies IInternalItemDataOf<'liandry'>,
		};
		const lowHp5000Dummy: IOverrides<'TargetDummy'> = {
			...hp5000Dummy,
			currentHealth: 1,
		};

		await t.test('8-3 | Shadowflame + Liandry', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoSfLiandry, 'TargetDummy', lowHp5000Dummy);

			assertLiandryTickDamage(damageSource, { round: 64 }, '8-3 tick');
			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 420 }, '8-3 E');
		});

		await t.test('8-4 | Shadowflame + Liandry + IE', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoSfLiandry,
					items: [...neekoSfLiandry.items!, ITEMS_BY_NAME.infinityEdge],
				},
				'TargetDummy',
				lowHp5000Dummy,
			);

			assertLiandryTickDamage(damageSource, { round: 67 }, '8-4 tick');
			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 441 }, '8-4 E');
		});

		await t.test('8-5 | Shadowflame + Liandry + Randuin', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoSfLiandry, 'TargetDummy', {
				...lowHp5000Dummy,
				items: [ITEMS_BY_NAME.randuinsOmen],
			});

			assertLiandryTickDamage(damageSource, { round: 65 }, '8-5 tick');
			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 399 }, '8-5 E');
		});

		await t.test('8-6 | Shadowflame + Liandry + IE + Randuin', async () => {
			const { damageSource } = await setupDamagePair(
				fixture,
				'Neeko',
				{
					...neekoSfLiandry,
					items: [...neekoSfLiandry.items!, ITEMS_BY_NAME.infinityEdge],
				},
				'TargetDummy',
				{
					...lowHp5000Dummy,
					items: [ITEMS_BY_NAME.randuinsOmen],
				},
			);

			assertLiandryTickDamage(damageSource, { round: 67 }, '8-6 tick');
			assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 414 }, '8-6 E');
		});
	});

	await t.test("8C: native ability crit vs randuin's (miss fortune R)", async (t) => {
		const mfBase: IOverrides<'MissFortune'> = {
			level: 18,
			abilityLevels: {
				r: 3,
			},
		};
		const mf75AdItems = [ITEMS_BY_NAME.bfSword, ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.longSword];
		const armor75Dummy: IOverrides<'TargetDummy'> = {
			level: 1,
			internalData: {
				imitateInGame: 1,
				armor: 75,
			} as IOverrides<'TargetDummy'>['internalData'],
		};
		const randuinDummy: IOverrides<'TargetDummy'> = {
			items: [ITEMS_BY_NAME.randuinsOmen],
		};

		await t.test('8-7 | 75 armor baseline', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'MissFortune', { ...mfBase, items: mf75AdItems }, 'TargetDummy', armor75Dummy);

			assertAbilityDamage(damageSource, 'r', 'CritDamagePerWave', { round: 118 }, '8-7 R crit');
		});

		await t.test('8-8 | Randuin (75 armor)', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'MissFortune', { ...mfBase, items: mf75AdItems }, 'TargetDummy', randuinDummy);

			assertAbilityDamage(damageSource, 'r', 'CritDamagePerWave', { round: 83 }, '8-8 R crit');
		});

		await t.test('8-9 | IE + 75 armor baseline', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'MissFortune', { ...mfBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', armor75Dummy);

			assertAbilityDamage(damageSource, 'r', 'CritDamagePerWave', { round: 129 }, '8-9 R crit');
		});

		await t.test('8-10 | IE + Randuin (75 armor)', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'MissFortune', { ...mfBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy', randuinDummy);

			assertAbilityDamage(damageSource, 'r', 'CritDamagePerWave', { round: 90 }, '8-10 R crit');
		});

		await t.test('8-11 | IE + plain dummy (0 armor)', async () => {
			const { damageSource } = await setupDamagePair(fixture, 'MissFortune', { ...mfBase, items: [ITEMS_BY_NAME.infinityEdge] }, 'TargetDummy');

			assertAbilityDamage(damageSource, 'r', 'CritDamagePerWave', { round: 226 }, '8-11 R crit');
		});
	});
});

const neekoMidShojin: IOverrides<'Neeko'> = {
	...neekoBase,
	roleQuest: 'mid',
	items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.shojin],
	internalItemData: {
		fWill: 4,
	} satisfies IInternalItemDataOf<'shojin'>,
};

const exhaustEffect = () => overridesAppliedEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.exhaust), [1]);
const knightsVowEffect = () => overridesAppliedEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.knightsVowSacrifice), [1]);

test('dmg mults block M1 | exhaust', async (t) => {
	await t.test('M1-0 | Exhaust', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 94, physical: 94 }, round: { total: 94, physical: 94 } }, 'M1-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 165, round: 166 }, 'M1-0 E');
	});

	await t.test('M1-2 | Exhaust + Abyssal', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				items: [...neekoMidShojin.items!, ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					fWill: 4,
					unmake: 1,
				} satisfies IInternalItemDataOf<'shojin' | 'abyssalMask'>,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 185, round: 186 }, 'M1-2 E');
	});

	await t.test('M1-3 | Exhaust + Celestial', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
			{
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.celestialOpposition],
				internalItemData: celestialActiveData,
			},
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 107, round: 108 }, 'M1-3 E');
	});

	await t.test('M1-4 | Exhaust + Abyssal + Celestial', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				items: [...neekoMidShojin.items!, ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					fWill: 4,
					unmake: 1,
				} satisfies IInternalItemDataOf<'shojin' | 'abyssalMask'>,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
			{
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.celestialOpposition],
				internalItemData: celestialActiveData,
			},
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 120, round: 121 }, 'M1-4 E');
	});

	await t.test('M1-5 | Exhaust + Horizon + Celestial', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				items: [...neekoMidShojin.items!, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					fWill: 4,
					hypershot: 1,
				} satisfies IInternalItemDataOf<'shojin' | 'horizonFocus'>,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
			{
				roleQuest: 'support',
				items: [ITEMS_BY_NAME.celestialOpposition],
				internalItemData: celestialActiveData,
			},
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 145, round: 145 }, 'M1-5 E');
	});
});

test("dmg mults block M2 | knight's vow", async (t) => {
	await t.test("M2-0 | Knight's Vow", async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoMidShojin, 'TargetDummy', {
			appliedEffects: [knightsVowEffect()],
		});

		assertBasicAttackDamage(damageSource, { round: { total: 124, physical: 124 } }, 'M2-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 219 }, 'M2-0 E');
	});

	await t.test("M2-1 | Knight's Vow + Exhaust", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoMidShojin,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
			{
				appliedEffects: [knightsVowEffect()],
			},
		);

		assertBasicAttackDamage(damageSource, { floor: { total: 80, physical: 80 }, round: { total: 81, physical: 81 } }, 'M2-1 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 142, round: 143 }, 'M2-1 E');
	});

	await t.test("M2-2 | Knight's Vow + Celestial", async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoMidShojin, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
			appliedEffects: [knightsVowEffect()],
		});

		/* 220 * 1.16 * 0.65 * 0.86 = 142.6568; dummy "last hit" read 142 instead of 143 (see Display and Rounding Quirks), while screen/HP lost (floor) matches 142 */
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 142 }, 'M2-2 E');
	});

	await t.test("M2-3 / M2-4 | Knight's Vow + Abyssal (+ Exhaust)", async () => {
		const neekoAbyssal: IOverrides<'Neeko'> = {
			...neekoMidShojin,
			items: [...neekoMidShojin.items!, ITEMS_BY_NAME.abyssalMask],
			internalItemData: {
				fWill: 4,
				unmake: 1,
			} satisfies IInternalItemDataOf<'shojin' | 'abyssalMask'>,
		};

		const { damageSource: noExh } = await setupDamagePair(fixture, 'Neeko', neekoAbyssal, 'TargetDummy', {
			appliedEffects: [knightsVowEffect()],
		});
		/* 220 * 1.16 * 1.12 * 0.86 = 245.80864; dummy "last hit" read 245 instead of 246 (see Display and Rounding Quirks), while HP lost (floor) matches 245 */
		assertAbilityDamage(noExh, 'e', 'BaseDamage', { floor: 245 }, 'M2-3 E');

		const { damageSource: withExh } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoAbyssal,
				appliedEffects: [exhaustEffect()],
			},
			'TargetDummy',
			{
				appliedEffects: [knightsVowEffect()],
			},
		);
		assertAbilityDamage(withExh, 'e', 'BaseDamage', { floor: 159, round: 160 }, 'M2-4 E');
	});
});

test('dmg mults block M3 | chemtech soul damage reduction', async (t) => {
	const briarChemtech: IOverrides<'Briar'> = {
		level: 18,
		dragonSoul: 'Chemtech',
	};
	const briarLowHp: IOverrides<'Briar'> = {
		...briarChemtech,
		currentHealth: 1,
	};
	/** +135 bonus AD (2x BF Sword + Pickaxe + 3x Long Sword) = 225.5 AD on lvl 18 Neeko */
	const neekoPlus135Ad: IOverrides<'Neeko'> = {
		...neekoBase,
		items: [ITEMS_BY_NAME.bfSword, ITEMS_BY_NAME.bfSword, ITEMS_BY_NAME.pickaxe, ITEMS_BY_NAME.longSword, ITEMS_BY_NAME.longSword, ITEMS_BY_NAME.longSword],
	};

	await t.test('M3-0 / M3-5 | above 50% HP baseline', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', briarChemtech);

		assertBasicAttackDamage(damageSource, { floor: { total: 43, physical: 43 } }, 'M3-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 131 }, 'M3-0 E');
		assertBasicAttackDamage(damageSource, { round: { total: 88, physical: 88 } }, 'M3-5 AA crit', 'crit');
	});

	await t.test('M3-1 / M3-6 | below 50% HP', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', briarLowHp);

		assertBasicAttackDamage(damageSource, { floor: { total: 38, physical: 38 } }, 'M3-1 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 114 }, 'M3-1 E');
		assertBasicAttackDamage(damageSource, { round: { total: 76, physical: 76 } }, 'M3-6 AA crit', 'crit');
	});

	await t.test('M3-2 / M3-3 | below 50% HP + Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', {
			...briarLowHp,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 74 }, 'M3-2 E');
		assertBasicAttackDamage(damageSource, { floor: { total: 24, physical: 24 } }, 'M3-3 AA');
	});

	await t.test('M3-4 | below 50% HP + Steelcaps', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', {
			...briarLowHp,
			items: [ITEMS_BY_NAME.platedSteelcaps],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 30, physical: 30 } }, 'M3-4 AA');
	});

	await t.test('M3-7 | below 50% HP + Randuin', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', {
			...briarLowHp,
			items: [ITEMS_BY_NAME.randuinsOmen],
		});

		assertBasicAttackDamage(damageSource, { round: { total: 39, physical: 39 } }, 'M3-7 AA crit', 'crit');
	});

	await t.test('M3-8 | below 50% HP + Randuin + Warden (+135 AD)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoPlus135Ad, 'Briar', {
			...briarLowHp,
			items: [ITEMS_BY_NAME.randuinsOmen, ITEMS_BY_NAME.wardensMail],
		});

		assertBasicAttackDamage(damageSource, { round: { total: 75, physical: 75 } }, 'M3-8 AA crit', 'crit');
	});

	await t.test('M3-9 | below 50% HP + Warden (+135 AD)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoPlus135Ad, 'Briar', {
			...briarLowHp,
			items: [ITEMS_BY_NAME.wardensMail],
		});

		assertBasicAttackDamage(damageSource, { round: { total: 144, physical: 144 } }, 'M3-9 AA crit', 'crit');
	});

	await t.test('M3-10 / M3-11 | below 50% HP + Warden', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Briar', {
			...briarLowHp,
			items: [ITEMS_BY_NAME.wardensMail],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 25, physical: 25 } }, 'M3-10 AA');
		assertBasicAttackDamage(damageSource, { round: { total: 51, physical: 51 } }, 'M3-11 AA crit', 'crit');
	});
});

test('dmg mults block M4 | fizz passive flat reduction', async (t) => {
	const fizzBase: IOverrides<'Fizz'> = {
		level: 18,
	};

	await t.test('M4-0 | baseline', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Fizz', fizzBase);

		assertBasicAttackDamage(damageSource, { floor: { total: 42, physical: 42 } }, 'M4-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 129 }, 'M4-0 E');
	});

	await t.test('M4-1 / M4-2 | + Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Fizz', {
			...fizzBase,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 83 }, 'M4-1 E');
		assertBasicAttackDamage(damageSource, { floor: { total: 26, physical: 26 } }, 'M4-2 AA');
	});

	await t.test('M4-3 / M4-4 | + Chain Vest + Negatron Cloak', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Fizz', {
			...fizzBase,
			items: [ITEMS_BY_NAME.chainVest, ITEMS_BY_NAME.negatronCloak],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 35, physical: 35 } }, 'M4-3 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 101 }, 'M4-4 E');
	});

	await t.test('M4-5 | + Warden', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Fizz', {
			...fizzBase,
			items: [ITEMS_BY_NAME.wardensMail],
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 28, physical: 28 } }, 'M4-5 AA');
	});

	await t.test('M4-6 | + Abyssal (on attacker)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.abyssalMask],
				internalItemData: {
					unmake: 1,
				} satisfies IInternalItemDataOf<'abyssalMask'>,
			},
			'Fizz',
			fizzBase,
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 145 }, 'M4-6 E');
	});

	await t.test('M4-12 | Liandry burn on Fizz (7051 max HP)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.liandry],
				internalItemData: {
					madness: 3,
				} satisfies IInternalItemDataOf<'liandry'>,
			},
			'Fizz',
			{
				...fizzBase,
				items: [ITEMS_BY_NAME.heartsteel],
				internalItemData: {
					cConsumption: 3709,
				} satisfies IInternalItemDataOf<'heartsteel'>,
			},
		);

		assertLiandryTickDamage(damageSource, { floor: 42 }, 'M4-12 tick');
	});

	await t.test('M4-13 | + Randuin AA crit', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Fizz', {
			...fizzBase,
			items: [ITEMS_BY_NAME.randuinsOmen],
		});

		assertBasicAttackDamage(damageSource, { round: { total: 44, physical: 44 } }, 'M4-13 AA crit', 'crit');
	});

	await t.test('M4-14 | + Randuin, Shadowflame on attacker (<40% HP)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.shadowflame],
			},
			'Fizz',
			{
				...fizzBase,
				currentHealth: 1,
				items: [ITEMS_BY_NAME.randuinsOmen],
			},
		);

		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { round: 216 }, 'M4-14 E');
	});
});

test('dmg mults block M5 | amumu E flat reduction', async (t) => {
	const amumuTarget: IOverrides<'Amumu'> = {
		level: 18,
		abilityLevels: {
			e: 5,
		},
	};

	await t.test('M5-0 / M5-1 | baseline', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Amumu', amumuTarget);

		assertBasicAttackDamage(damageSource, { floor: { total: 38, physical: 38 } }, 'M5-0 AA');
		assertAbilityDamage(damageSource, 'e', 'BaseDamage', { floor: 131 }, 'M5-1 E');
	});

	await t.test('M5-2 | + Celestial', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Neeko', neekoBase, 'Amumu', {
			...amumuTarget,
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: celestialActiveData,
		});

		assertBasicAttackDamage(damageSource, { floor: { total: 22, physical: 22 } }, 'M5-2 AA');
	});

	await t.test("M5-3 | + Wit's End (on attacker)", async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Neeko',
			{
				...neekoBase,
				items: [ITEMS_BY_NAME.witsEnd],
			},
			'Amumu',
			amumuTarget,
		);

		assertBasicAttackDamage(damageSource, { floor: { physical: 38, magic: 26 } }, 'M5-3 AA');
	});
});

test('actualizer amp on item active (gunblade)', async () => {
	const { damageSource } = await setupDamagePair(
		fixture,
		'Ezreal',
		{
			level: 1,
			items: [ITEMS_BY_NAME.hextechGunblade, ITEMS_BY_NAME.actualizer],
		},
		'TargetDummy',
	);

	assertItemDamage(damageSource, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 226, round: 226 }, 'gunblade active (actualizer inactive)');

	(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;

	assertItemDamage(damageSource, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 263, round: 263 }, 'gunblade active (actualizer active)');
});

test('amps on hextech soul true damage', async (t) => {
	await t.test('mandate', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				level: 18,
				dragonSoul: 'Hextech',
				items: [ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					command: 1,
				} satisfies IInternalItemDataOf<'imperialMandate'>,
			},
			'TargetDummy',
		);

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 53 }, 'mandate');
	});

	await t.test('mandate, horizon, riftmaker, liandry, haunting guise, shojin', async () => {
		const { damageSource, refreshTarget } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				level: 18,
				dragonSoul: 'Hextech',
				items: [ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.hauntingGuise, ITEMS_BY_NAME.shojin],
				internalItemData: {
					command: 0,
					hypershot: 1,
					corruption: 4,
					madness: 3,
					fWill: 4,
				} satisfies IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'riftmaker' | 'liandry' | 'hauntingGuise' | 'shojin'>,
			},
			'TargetDummy',
		);

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 71, round: 71 }, 'stacked amps');

		(damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate'>).command = 1;
		refreshTarget();

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 75 }, 'stacked amps + mandate');
	});
});

test('Chogath R | true damage amps', async (t) => {
	const chogathBase: IOverrides<'Chogath'> = {
		level: 6,
		roleQuest: 'support',
		abilityLevels: {
			r: 1,
		},
	};

	await t.test('mandate', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					command: 1,
				} satisfies IInternalItemDataOf<'imperialMandate'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 374 });
	});

	await t.test('mandate, bloodsong', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					command: 1,
					bloodsonged: 1,
				} satisfies IInternalItemDataOf<'imperialMandate' | 'bloodsong'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 404 });
	});

	await t.test('horizon focus', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					hypershot: 1,
				} satisfies IInternalItemDataOf<'horizonFocus'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 393 });
	});

	await t.test('horizon focus, bloodsong', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.horizonFocus],
				internalItemData: {
					hypershot: 1,
					bloodsonged: 1,
				} satisfies IInternalItemDataOf<'horizonFocus' | 'bloodsong'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 424 });
	});

	await t.test('horizon focus, mandate', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					hypershot: 1,
					command: 1,
				} satisfies IInternalItemDataOf<'horizonFocus' | 'imperialMandate'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 456 });
	});

	await t.test('horizon focus, mandate, bloodsong', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Chogath',
			{
				...chogathBase,
				items: [ITEMS_BY_NAME.bloodsong, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.imperialMandate],
				internalItemData: {
					hypershot: 1,
					command: 1,
					bloodsonged: 1,
				} satisfies IInternalItemDataOf<'horizonFocus' | 'imperialMandate' | 'bloodsong'>,
			},
			'TargetDummy',
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 492 });
	});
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
		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 140 }, 'bushmaker, base');
		/* in game shown `54.x nashor + 140.x bushmaker = 195 combined` */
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

		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 157 }, 'bushmaker, shojin 4');
		/* in game shown `54.x nashor + 157.x bushmaker = 212 combined` */
		assertBasicAttackDamage(damageSource, { floor: { physical: 281, magic: 212, total: 493 } }, 'basic attack, shojin 4');

		(damageSource.internalItemData.value as IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'shojin'>) = {
			...damageSource.internalItemData.value,
			command: 1,
			hypershot: 1,
		};
		refreshTarget();

		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { floor: 182 }, 'bushmaker, shojin 4 + horizon + mandate');
		/* in game shown `64.x nashor + 182.x bushmaker = 247 combined` */
		assertBasicAttackDamage(damageSource, { floor: { physical: 329, magic: 247, total: 576 } }, 'basic attack, shojin 4 + horizon + mandate');
	});

	await t.test('externally applied Bushmaker benefits from source damage amps', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ivern',
			{
				...ivernBase,
				internalData: { applyW: 0 },
				items: [ITEMS_BY_NAME.shojin],
				internalItemData: { fWill: 2 } satisfies IInternalItemDataOf<'shojin'>,
			},
			'TargetDummy',
		);

		const ivern = await setupDamageSource(fixture, 'Ivern', {
			...ivernBase,
			internalData: { applyW: 0 },
			items: [ITEMS_BY_NAME.shojin],
			internalItemData: { fWill: 4 } satisfies IInternalItemDataOf<'shojin'>,
		});
		const ivernWEffect = damageSource.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.ivernWBrushmaker), [1], true, ivern, ivern.champion.value!);
		await ivernWEffect.newDataPromise;

		assertBasicAttackDamage(damageSource, { floor: { magic: 67 } }, 'external shojin 4 stacks basic attack');
		assertEffectDamage(damageSource, EffectObjectName.ivernWBrushmaker, 'OnHitDamage', { round: 67 }, 'external shojin 4 stacks effect');
	});
});
