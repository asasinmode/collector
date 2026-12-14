/* the `dmg mults block x` tests in this file refer to test blocks from `@lolcalc/core/docs/damage_mults.md` */
import assert from 'node:assert';
import test from 'node:test';
import type { DamageSource, IOverrides } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import type { IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { AbilityType, EffectObjectName, VariableType } from '@lolcalc/shared';
import { assertRoundedHit, setupDamagePair } from '../damage/utils.ts';
import fixture from '../fixtures/26.24.fixture.json' with { type: 'json' };
import { setupDamageSource, setupPatchFixture } from '../utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

const block9Shards: NonNullable<IOverrides['runes']> = {
	shards: {
		offensive: 'adaptive',
		flex: 'adaptive',
		defensive: 'health',
	},
};

const actualizerActive = {
	empowered: 1,
} satisfies IInternalItemDataOf<'actualizer'>;

async function setupResultsSource<T extends IChampionId>(champion: T, overrides: IOverrides<T> = {}): Promise<DamageSource<T>> {
	const damageSource = await setupDamageSource(fixture, champion, overrides);
	damageSource.isResultsCopy = true;
	return damageSource;
}

function assertAbilityHeal(damageSource: DamageSource, abilityKey: IChampionAbilityKey, variable: string, expected: number, message = '', variantIndex = 0) {
	assertRoundedHit(damageSource.computed.abilities.value[abilityKey][variantIndex]?.variables.get(variable)?.value as number, { round: expected }, damageSource, message || `${abilityKey}.${variable}`);
}

function calculateCustomIncomingHeal(receiver: DamageSource, baseHeal: number): number {
	return receiver.modifyVariableFunctions.value[VariableType.heal]?.reduce((acc, modify) => modify(acc, { source: 'custom' }) as number, baseHeal) ?? baseHeal;
}

function calculateOutgoingAbilityHeal(caster: DamageSource, abilityKey: IChampionAbilityKey, variable: string, variantIndex = 0): number {
	const raw = caster.computed.abilities.value[abilityKey][variantIndex]?.variables.get(variable)?.value as number;
	return raw * (1 + caster.stats.value.total.healShieldPower) * caster.stats.value.variables.healShieldMults.outgoing.heal;
}

test('dmg mults block 9 | actualizer and heal multipliers', async (t) => {
	await t.test('9A: Nami W self-heal and stacking', async (t) => {
		const namiBase: IOverrides<'Nami'> = {
			level: 18,
			abilityLevels: { w: 5 },
			runes: block9Shards,
		};

		const namiMidQuest: IOverrides<'Nami'> = {
			...namiBase,
			roleQuest: 'mid',
		};

		await t.test('9A-0 / 9A-1 | Actualizer (inactive / active)', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiBase,
				items: [ITEMS_BY_NAME.actualizer],
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 198, '9A-0 Nami W');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 231, '9A-1 Nami W');
		});

		await t.test('9A-2 / 9A-3 | Actualizer + Forbidden Idol', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol],
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 214, '9A-2 Nami W');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 249, '9A-3 Nami W');
		});

		await t.test('9A-4 / 9A-5 | Actualizer + Spirit Visage', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage],
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 248, '9A-4 Nami W');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 289, '9A-5 Nami W');
		});

		await t.test('9A-6 / 9A-7 | Actualizer + Forbidden Idol + Spirit Visage', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol, ITEMS_BY_NAME.spiritVisage],
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 268, '9A-6 Nami W');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 312, '9A-7 Nami W');
		});

		await t.test('9A-8 / 9A-9 / 9A-10 / 9A-11 | Actualizer + Immortal Path (mid quest)', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiMidQuest,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.immortalPath],
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 202, '9A-8 Nami W (> 50% HP, inactive)');

			damageSource.currentHealth.value = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 226, '9A-9 Nami W (< 50% HP, inactive)');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 263, '9A-11 Nami W (< 50% HP, active)');

			damageSource.currentHealth.value = damageSource.maxHealth.value;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 235, '9A-10 Nami W (> 50% HP, active)');
		});

		await t.test('9A-12 / 9A-13 | Actualizer + Immortal Path + Spirit Visage + Forbidden Idol (< 50% HP)', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiMidQuest,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol],
				currentHealth: 1,
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 305, '9A-12 Nami W');

			(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 355, '9A-13 Nami W');
		});

		await t.test('9A-14 | Actualizer (active) + Sapphire Crystal (mid quest)', async () => {
			const damageSource = await setupResultsSource('Nami', {
				...namiMidQuest,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.sapphireCrystal],
				internalItemData: { ...actualizerActive },
			});

			assertAbilityHeal(damageSource, 'w', 'TotalHeal', 238, '9A-14 Nami W');
		});
	});

	await t.test('9B: Non-empowered Vladimir Q (manaless)', async (t) => {
		const vladimirBase: IOverrides<'Vladimir'> = {
			level: 18,
			abilityLevels: { q: 5 },
			runes: block9Shards,
			internalItemData: { ...actualizerActive },
		};

		await t.test('9B-0 | Actualizer (unusable on manaless)', async () => {
			const damageSource = await setupResultsSource('Vladimir', {
				...vladimirBase,
				items: [ITEMS_BY_NAME.actualizer],
			});

			assert.strictEqual(damageSource.stats.value.variables.actualizerBuffPercent, undefined, '9B-0 actualizer disabled on manaless');
			assert.strictEqual(damageSource.damageIOVars.value.dealt.additiveAmp.abilityAndPassive, 0, '9B-0 no ability damage amp from actualizer');
			assertAbilityHeal(damageSource, 'q', 'BaseHealTooltip', 79, '9B-0 Vladimir Q');
		});

		await t.test('9B-1 | Actualizer (unusable) + Spirit Visage', async () => {
			const damageSource = await setupResultsSource('Vladimir', {
				...vladimirBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage],
			});

			assertAbilityHeal(damageSource, 'q', 'BaseHealTooltip', 104, '9B-1 Vladimir Q');
		});

		await t.test('9B-2 | Actualizer (unusable) + Forbidden Idol', async () => {
			const damageSource = await setupResultsSource('Vladimir', {
				...vladimirBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol],
			});

			assertAbilityHeal(damageSource, 'q', 'BaseHealTooltip', 85, '9B-2 Vladimir Q');
		});

		await t.test('9B-3 | Actualizer (unusable) + Forbidden Idol + Spirit Visage', async () => {
			const damageSource = await setupResultsSource('Vladimir', {
				...vladimirBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol, ITEMS_BY_NAME.spiritVisage],
			});

			assertAbilityHeal(damageSource, 'q', 'BaseHealTooltip', 112, '9B-3 Vladimir Q');
		});
	});

	await t.test('9C: Briar E self-heal (manaless + Briar passive)', async (t) => {
		const briarBase: IOverrides<'Briar'> = {
			level: 18,
			abilityLevels: { e: 5 },
			runes: block9Shards,
			internalItemData: { ...actualizerActive },
		};

		function assertBriarETicks(damageSource: DamageSource<'Briar'>, startHp: number, expectedMaxHp: number, expectedEndHp: number, expectedTicks: [number, number, number, number, number], label: string) {
			assert.strictEqual(damageSource.stats.value.variables.actualizerBuffPercent, undefined, `${label} actualizer disabled on manaless`);
			assert.strictEqual(damageSource.stats.value.total.hp, expectedMaxHp, `${label} max HP`);

			const cost = startHp * 0.05;
			let hp = startHp - cost;

			for (let i = 0; i < 5; i++) {
				damageSource.currentHealth.value = hp;
				const tickHeal = (damageSource.computed.abilities.value.e[0]?.variables.get('PercentMaxHPHeal')?.value as number) / 5;
				const displayedTick = i === 0 ? tickHeal - cost : tickHeal;
				assertRoundedHit(displayedTick, { round: expectedTicks[i] }, damageSource, `${label} tick ${i + 1}`);
				hp += tickHeal;
			}

			assertRoundedHit(hp, { round: expectedEndHp }, damageSource, `${label} final HP`);
		}

		await t.test('9C-0 | Actualizer (unusable)', async () => {
			const damageSource = await setupResultsSource('Briar', {
				...briarBase,
				items: [ITEMS_BY_NAME.actualizer],
			});

			assertBriarETicks(damageSource, 982, 2305, 1381, [43, 91, 90, 88, 87], '9C-0');
		});

		await t.test('9C-1 | Actualizer (unusable) + Spirit Visage', async () => {
			const damageSource = await setupResultsSource('Briar', {
				...briarBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage],
			});

			assertBriarETicks(damageSource, 1382, 2705, 1948, [62, 129, 127, 125, 123], '9C-1');
		});

		await t.test('9C-2 | Actualizer (unusable) + Forbidden Idol', async () => {
			const damageSource = await setupResultsSource('Briar', {
				...briarBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol],
			});

			assertBriarETicks(damageSource, 982, 2305, 1416, [50, 98, 97, 95, 94], '9C-2');
		});

		await t.test('9C-3 | Actualizer (unusable) + Spirit Visage + Forbidden Idol', async () => {
			const damageSource = await setupResultsSource('Briar', {
				...briarBase,
				items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol],
			});

			assertBriarETicks(damageSource, 1254, 2705, 1885, [81, 141, 139, 136, 134], '9C-3');
		});

		await t.test('9C-4..8 | Immortal Path multiplies separately with Briar passive + Spirit Visage + HSP', async () => {
			const briarNoHpShards: IOverrides<'Briar'> = {
				level: 18,
				abilityLevels: { e: 5 },
				runes: {
					shards: {
						offensive: 'cdrscaling',
						flex: 'movementspeed',
						defensive: 'tenacity',
					},
				},
			};

			function assertBriarEEndHp(damageSource: DamageSource<'Briar'>, startHp: number, expectedEndHp: number, label: string) {
				const cost = startHp * 0.05;
				let hp = startHp - cost;
				for (let i = 0; i < 5; i++) {
					damageSource.currentHealth.value = hp;
					hp += (damageSource.computed.abilities.value.e[0]?.variables.get('PercentMaxHPHeal')?.value as number) / 5;
				}
				assertRoundedHit(hp, { round: expectedEndHp }, damageSource, `${label} final HP`);
			}

			assertBriarEEndHp(await setupResultsSource('Briar', briarNoHpShards), 444, 885, '9C-4 bare');
			assertBriarEEndHp(await setupResultsSource('Briar', { ...briarNoHpShards, items: [ITEMS_BY_NAME.spiritVisage] }), 372, 1042, '9C-5 SV');
			assertBriarEEndHp(await setupResultsSource('Briar', { ...briarNoHpShards, items: [ITEMS_BY_NAME.forbiddenIdol] }), 444, 921, '9C-6 Idol');
			assertBriarEEndHp(await setupResultsSource('Briar', { ...briarNoHpShards, roleQuest: 'mid', items: [ITEMS_BY_NAME.immortalPath] }), 444, 939, '9C-7 Immortal Path');
			assertBriarEEndHp(
				await setupResultsSource('Briar', {
					...briarNoHpShards,
					roleQuest: 'mid',
					items: [ITEMS_BY_NAME.immortalPath, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol],
				}),
				372,
				1181,
				'9C-8 Immortal Path + SV + Idol',
			);
		});
	});
});

test('dmg mults block 10 | Warwick passive heal', async (t) => {
	const warwickLowHp: IOverrides<'Warwick'> = {
		level: 18,
		currentHealth: 900,
	};

	const dummy100Resists: IOverrides<'TargetDummy'> = {
		internalData: { armor: 100, magicResist: 100 } as IOverrides<'TargetDummy'>['internalData'],
	};

	const dummyLowHp: IOverrides<'TargetDummy'> = {
		currentHealth: 300,
	};

	await t.test('10A-0 / 10A-1 | baseline (< 50% and < 25% HP)', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy');

		assertAbilityHeal(damageSource, 'passive', 'Healing', 55, '10A-0 Healing');
		assertRoundedHit(damageSource.computed.abilities.value.passive[0]?.variables.get('EmpoweredHealing')?.value as number, { floor: 137, round: 138 }, damageSource, '10A-1 EmpoweredHealing');
	});

	await t.test('10A-2 | 100 MR dummy', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy', dummy100Resists);

		assertAbilityHeal(damageSource, 'passive', 'Healing', 28, '10A-2 Healing');
	});

	await t.test('10A-3 / 10A-4 | Haunting Guise + Riftmaker (passive heal + 10% melee omnivamp)', async () => {
		const guiseRiftmaker: IOverrides<'Warwick'> = {
			...warwickLowHp,
			items: [ITEMS_BY_NAME.hauntingGuise, ITEMS_BY_NAME.riftmaker],
			internalItemData: { madness: 3, corruption: 4 } satisfies IInternalItemDataOf<'hauntingGuise' | 'riftmaker'>,
		};

		const { damageSource } = await setupDamagePair(fixture, 'Warwick', guiseRiftmaker, 'TargetDummy');
		const heal10A3 = (damageSource.computed.abilities.value.passive[0]?.variables.get('Healing')?.value as number) + damageSource.basicAttackVars.value.normal.total * damageSource.stats.value.total.omnivamp;
		assertRoundedHit(heal10A3, { round: 95 }, damageSource, '10A-3 passive heal + omnivamp');

		const { damageSource: vs100 } = await setupDamagePair(fixture, 'Warwick', guiseRiftmaker, 'TargetDummy', dummy100Resists);
		const heal10A4 = (vs100.computed.abilities.value.passive[0]?.variables.get('EmpoweredHealing')?.value as number) + vs100.basicAttackVars.value.normal.total * vs100.stats.value.total.omnivamp;
		assertRoundedHit(heal10A4, { round: 104 }, vs100, '10A-4 empowered passive heal + omnivamp');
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

		assertAbilityHeal(damageSource, 'passive', 'Healing', 62, '10A-5 Healing');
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

		assertAbilityHeal(damageSource, 'passive', 'Healing', 79, '10A-6 Healing');
	});

	await t.test('10A-7 | Celestial Opposition on dummy', async () => {
		const { damageSource } = await setupDamagePair(fixture, 'Warwick', warwickLowHp, 'TargetDummy', {
			roleQuest: 'support',
			items: [ITEMS_BY_NAME.celestialOpposition],
			internalItemData: { mbReduction: 1, mbSlow: 0 } satisfies IInternalItemDataOf<'celestialOpposition'>,
		});

		assertAbilityHeal(damageSource, 'passive', 'Healing', 36, '10A-7 Healing');
	});

	await t.test('10A-8 / 10A-9 | Shojin 4 stacks (+ Spirit Visage)', async () => {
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

		assertAbilityHeal(damageSource, 'passive', 'Healing', 69, '10A-8 Healing');

		damageSource.items.value = [ITEMS_BY_NAME.shojin, ITEMS_BY_NAME.spiritVisage];
		assertAbilityHeal(damageSource, 'passive', 'Healing', 86, '10A-9 Healing');
	});

	await t.test('10B-0 / 10B-1 | Spirit Visage and Forbidden Idol', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.spiritVisage],
			},
			'TargetDummy',
		);
		assertAbilityHeal(damageSource, 'passive', 'Healing', 69, '10B-0 Spirit Visage');

		damageSource.items.value = [ITEMS_BY_NAME.forbiddenIdol];
		assertAbilityHeal(damageSource, 'passive', 'Healing', 59, '10B-1 Forbidden Idol');
	});

	await t.test('10B-2 / 10B-3 / 10B-4 | Actualizer (inactive / active / + SV + Idol)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				items: [ITEMS_BY_NAME.actualizer],
			},
			'TargetDummy',
		);

		assertAbilityHeal(damageSource, 'passive', 'Healing', 64, '10B-2 Actualizer inactive');

		(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		assertAbilityHeal(damageSource, 'passive', 'Healing', 75, '10B-3 Actualizer active');

		damageSource.items.value = [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol];
		assertAbilityHeal(damageSource, 'passive', 'Healing', 101, '10B-4 Actualizer active + SV + Idol');
	});

	await t.test('10B-5 / 10B-6 / 10B-7 / 10B-8 | Chemtech Soul (+ Actualizer + SV + Idol)', async () => {
		const { damageSource } = await setupDamagePair(
			fixture,
			'Warwick',
			{
				...warwickLowHp,
				dragonSoul: 'Chemtech',
			},
			'TargetDummy',
		);

		assertAbilityHeal(damageSource, 'passive', 'Healing', 62, '10B-5 Chemtech < 50%');
		assertAbilityHeal(damageSource, 'passive', 'EmpoweredHealing', 155, '10B-6 Chemtech < 25%');

		damageSource.items.value = [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.forbiddenIdol];
		assertAbilityHeal(damageSource, 'passive', 'Healing', 98, '10B-7 Chemtech + Actualizer inactive + SV + Idol');

		(damageSource.internalItemData.value as IInternalItemDataOf<'actualizer'>).empowered = 1;
		assertAbilityHeal(damageSource, 'passive', 'Healing', 114, '10B-8 Chemtech + Actualizer active + SV + Idol');
	});
});

test('dmg mults block M6 | outgoing vs incoming heals and Briar passive', async (t) => {
	const namiBase: IOverrides<'Nami'> = {
		level: 18,
		abilityLevels: { w: 5 },
		runes: block9Shards,
	};

	async function assertAllyNamiWHeal(namiOverrides: IOverrides<'Nami'>, receiverChamp: 'KSante' | 'Briar', receiverOverrides: IOverrides<'KSante'> | IOverrides<'Briar'>, expected: number, label: string, grievousWounds = false) {
		const nami = await setupDamageSource(fixture, 'Nami', { ...namiBase, ...namiOverrides });
		const receiver = await setupResultsSource(receiverChamp, receiverOverrides as IOverrides<typeof receiverChamp>);
		if (grievousWounds) {
			receiver.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.grievousWounds), [1], true);
		}
		const outgoing = calculateOutgoingAbilityHeal(nami, 'w', 'TotalHeal');
		const received = calculateCustomIncomingHeal(receiver, outgoing);
		assertRoundedHit(received, { round: expected }, receiver, label);
	}

	await t.test('M6A: Nami W -> ally (K Sante lvl 18)', async () => {
		const ksanteBase: IOverrides<'KSante'> = { level: 18 };

		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer] }, 'KSante', ksanteBase, 198, 'M6-0 Act(off)');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'KSante', ksanteBase, 231, 'M6-1 Act(on)');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol] }, 'KSante', ksanteBase, 214, 'M6-2 Act(off)+Idol');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.forbiddenIdol], internalItemData: { ...actualizerActive } }, 'KSante', ksanteBase, 249, 'M6-3 Act(on)+Idol');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage] }, 'KSante', ksanteBase, 198, 'M6-4 caster SV ignored');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.spiritVisage], internalItemData: { ...actualizerActive } }, 'KSante', ksanteBase, 231, 'M6-5 caster Act(on)+SV');

		await assertAllyNamiWHeal({}, 'KSante', { ...ksanteBase, items: [ITEMS_BY_NAME.forbiddenIdol] }, 162, 'M6-7a receiver Idol ignored');
		await assertAllyNamiWHeal({}, 'KSante', { ...ksanteBase, items: [ITEMS_BY_NAME.forbiddenIdol, ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 162, 'M6-6/7b receiver Act(on)+Idol ignored');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer] }, 'KSante', { ...ksanteBase, items: [ITEMS_BY_NAME.spiritVisage] }, 248, 'M6-7c receiver SV');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'KSante', { ...ksanteBase, items: [ITEMS_BY_NAME.spiritVisage] }, 289, 'M6-7d Act(on) -> receiver SV');

		await assertAllyNamiWHeal({ roleQuest: 'mid', currentHealth: 1, items: [ITEMS_BY_NAME.actualizer, ITEMS_BY_NAME.immortalPath] }, 'KSante', { ...ksanteBase, items: [ITEMS_BY_NAME.spiritVisage] }, 252, 'M6-8b caster IP ignored');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer] }, 'KSante', { ...ksanteBase, roleQuest: 'mid', currentHealth: 1, items: [ITEMS_BY_NAME.immortalPath] }, 222, 'M6-9a receiver IP');
		await assertAllyNamiWHeal(
			{ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } },
			'KSante',
			{ ...ksanteBase, roleQuest: 'mid', currentHealth: 1, items: [ITEMS_BY_NAME.immortalPath] },
			259,
			'M6-9b Act(on) -> receiver IP',
		);

		await assertAllyNamiWHeal({ roleQuest: 'mid', items: [ITEMS_BY_NAME.actualizer] }, 'KSante', ksanteBase, 202, 'M6-10a mid Act(off)');
		await assertAllyNamiWHeal({ roleQuest: 'mid', items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'KSante', ksanteBase, 235, 'M6-10b mid Act(on)');
		await assertAllyNamiWHeal({ roleQuest: 'mid', items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'KSante', ksanteBase, 141, 'M6-10c mid Act(on) -> GW', true);
		await assertAllyNamiWHeal({ roleQuest: 'mid', items: [ITEMS_BY_NAME.actualizer] }, 'KSante', ksanteBase, 121, 'M6-10d mid Act(off) -> GW', true);
	});

	await t.test('M6B: Nami W -> low-HP Briar (passive ignored) & Briar self Mikael (passive applies)', async () => {
		const briarShards: NonNullable<IOverrides['runes']> = {
			shards: {
				offensive: 'attackspeed',
				flex: 'movementspeed',
				defensive: 'tenacity',
			},
		};
		const briarBase: IOverrides<'Briar'> = {
			level: 18,
			runes: briarShards,
		};

		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer] }, 'Briar', { ...briarBase, currentHealth: 317 }, 198, 'M6-19 Briar low HP no passive');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'Briar', { ...briarBase, currentHealth: 746 }, 231, 'M6-20 Act(on) -> Briar');
		await assertAllyNamiWHeal({ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } }, 'Briar', { ...briarBase, currentHealth: 1020, items: [ITEMS_BY_NAME.spiritVisage] }, 289, 'M6-21 Act(on) -> Briar SV');
		await assertAllyNamiWHeal(
			{ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } },
			'Briar',
			{ ...briarBase, roleQuest: 'mid', currentHealth: 499, items: [ITEMS_BY_NAME.immortalPath] },
			259,
			'M6-22 Act(on) -> Briar IP',
		);
		await assertAllyNamiWHeal(
			{ items: [ITEMS_BY_NAME.actualizer], internalItemData: { ...actualizerActive } },
			'Briar',
			{ ...briarBase, roleQuest: 'mid', currentHealth: 785, items: [ITEMS_BY_NAME.spiritVisage, ITEMS_BY_NAME.immortalPath] },
			323,
			'M6-23 Act(on) -> Briar SV+IP',
		);

		const briarMikael = await setupResultsSource('Briar', {
			...briarBase,
			items: [ITEMS_BY_NAME.mikaelsBlessing],
			internalItemData: { aLevel: 18 } satisfies IInternalItemDataOf<'mikaelsBlessing'>,
		});
		assert.strictEqual(briarMikael.stats.value.total.hp, 2490, 'Briar + Mikael max HP');

		for (const [step, hp, expected] of [
			['M6-24', 290, 394],
			['M6-25', 685, 374],
			['M6-26', 1059, 354],
			['M6-27', 1413, 336],
		] as const) {
			briarMikael.currentHealth.value = hp;
			const heal = briarMikael.computed.items.value[0]?.variables.get('AmountToHeal')?.value as number;
			assertRoundedHit(heal, { round: expected }, briarMikael, `${step} Briar self Mikael at ${hp} HP`);
		}
	});
});
