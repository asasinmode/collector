import test from 'node:test';
import type { IOverrides } from '@lolcalc/core/DamageSource.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import { ITEM_NAME_TO_ID } from '@lolcalc/shared';
import fixture from '../fixtures/26.23.1.fixture.json' with { type: 'json' };
import { setupPatchFixture } from '../utils.ts';
import { assertAbilityDamage, assertBasicAttackDamage, assertDragonSoulDamage, assertItemDamage, setupDamagePair } from './utils.ts';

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

const plainDummy: IOverrides<'TargetDummy'> = {
	level: 1,
};

/** 900 + 600 = 1500 bonus HP (0 armor / 0 MR) to max LDR's +15% bonus damage */
const bonusHpDummy: IOverrides<'TargetDummy'> = {
	level: 1,
	items: [ITEMS_BY_NAME.heartsteel, ITEMS_BY_NAME.titanicHydra],
};

test('dmg mults block 0 | rounding baseline', async (t) => {
	await t.test('0.1 / 0.5 / 0.8 | base (0 bonus AD)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Ezreal', ezrealBase, 'TargetDummy', plainDummy);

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
			plainDummy,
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
			plainDummy,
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
			plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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
				plainDummy,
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

test('actualizer item actives', async (t) => {
	await t.test('gunblade + actualizer (inactive)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				level: 1,
				items: [ITEMS_BY_NAME.hextechGunblade, ITEMS_BY_NAME.actualizer],
			},
			'TargetDummy',
			plainDummy,
		);

		assertItemDamage(damageSource, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 226, round: 226 }, 'gunblade active (actualizer inactive)');
	});

	await t.test('gunblade + actualizer (active)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				level: 1,
				items: [ITEMS_BY_NAME.hextechGunblade, ITEMS_BY_NAME.actualizer],
				internalItemData: {
					empowered: 1,
				} satisfies IInternalItemDataOf<'actualizer'>,
			},
			'TargetDummy',
			plainDummy,
		);

		assertItemDamage(damageSource, ITEM_NAME_TO_ID.hextechGunblade, 'ActiveDamage', { floor: 263, round: 263 }, 'gunblade active (actualizer active)');
	});
});

test('dragons | hextech soul true damage amps', async (t) => {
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
			plainDummy,
		);

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 53 }, 'hextech soul + mandate');
	});

	await t.test('horizon + stacked riftmaker, liandry, haunting guise, shojin (without mandate)', async () => {
		const { damageSource } = await setupDamagePair(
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
			plainDummy,
		);

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 71, round: 71 }, 'hextech soul + stacked amps (no mandate)');
	});

	await t.test('mandate + horizon + stacked riftmaker, liandry, haunting guise, shojin', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Ezreal',
			{
				level: 18,
				dragonSoul: 'Hextech',
				items: [ITEMS_BY_NAME.imperialMandate, ITEMS_BY_NAME.horizonFocus, ITEMS_BY_NAME.riftmaker, ITEMS_BY_NAME.liandry, ITEMS_BY_NAME.hauntingGuise, ITEMS_BY_NAME.shojin],
				internalItemData: {
					command: 1,
					hypershot: 1,
					corruption: 4,
					madness: 3,
					fWill: 4,
				} satisfies IInternalItemDataOf<'imperialMandate' | 'horizonFocus' | 'riftmaker' | 'liandry' | 'hauntingGuise' | 'shojin'>,
			},
			'TargetDummy',
			plainDummy,
		);

		assertDragonSoulDamage(damageSource, 'TotalDamage', { floor: 75 }, 'hextech soul + stacked amps + mandate');
	});
});

test("cho'gath R | true damage amps", async (t) => {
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 374 }, "cho'gath R + mandate");
	});

	await t.test('mandate + bloodsong', async () => {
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 404 }, "cho'gath R + mandate + bloodsong");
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 393 }, "cho'gath R + horizon focus");
	});

	await t.test('horizon focus + bloodsong', async () => {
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 424 }, "cho'gath R + horizon focus + bloodsong");
	});

	await t.test('horizon focus + mandate', async () => {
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 456 }, "cho'gath R + horizon focus + mandate");
	});

	await t.test('horizon focus + mandate + bloodsong', async () => {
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
			plainDummy,
		);

		assertAbilityDamage(damageSource, 'r', 'RDamage', { floor: 492 }, "cho'gath R + horizon focus + mandate + bloodsong");
	});
});
