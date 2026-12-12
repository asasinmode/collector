/* the `dmg mults block x` tests in this file refer to test blocks from `@lolcalc/core/docs/damage_mults.md` */
import assert from 'node:assert';
import test from 'node:test';
import type { DamageSource, IOverrides } from '@lolcalc/core/DamageSource.ts';
import type { IInternalItemDataOf } from '@lolcalc/core/specifics/index.ts';
import { ITEMS_BY_NAME } from '@lolcalc/data';
import type { IChampionId } from '@lolcalc/data/types';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { assertRoundedHit } from '../damage/utils.ts';
import fixture from '../fixtures/26.24.1.fixture.json' with { type: 'json' };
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
	});
});
