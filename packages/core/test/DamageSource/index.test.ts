import assert from 'node:assert';
import test from 'node:test';
import { DamageSource, resolveAbilitySpecific } from '@lolcalc/core/DamageSource.ts';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId.ts';
import { getLoadedChampionSpecific, hasLoadedChampionSpecific, useChampionSpecific } from '@lolcalc/core/specifics/championLoader.ts';
import { applyEffectsFromTo } from '@lolcalc/core/specifics/effect.ts';
import { calculateItemDiscount, consumeItemComponents, itemBuyability } from '@lolcalc/core/specifics/item.ts';
import { CHAMPIONS, getLoadedChampion, ITEMS_BY_NAME, useChampion } from '@lolcalc/data';
import { AbilityType, EFFECT_STRINGIFY_IDS, EffectObjectName } from '@lolcalc/shared';
import { computed, isProxy, isReactive, isRef, nextTick, watch } from 'vue';

test('maxHealth/maxAbilityResource watch', async (t) => {
	const champion = await useChampion('Ahri');
	const championHp = champion.stats.hp;
	const championMp = champion.stats.mp;
	const hpItem = ITEMS_BY_NAME.rubyCrystal;
	const mpItem = ITEMS_BY_NAME.sapphireCrystal;
	const itemHp = hpItem.stats.FlatHPPoolMod;
	const itemMp = mpItem.stats.FlatMPPoolMod;
	const partialHp = 100;
	const partialMp = 100;

	if (partialHp >= itemHp || partialMp >= itemMp) {
		throw new Error('invalid partial values');
	}

	await t.test('no champion | no items', async () => {
		const damageSource = new DamageSource();
		await nextTick();

		assert.equal(damageSource.maxHealth.value, 0);
		assert.equal(damageSource.maxAbilityResource.value, 0);
		assert.equal(damageSource.currentHealth.value, 0);
		assert.equal(damageSource.currentAbilityResource.value, 0);
	});

	await t.test('no champion | items', async () => {
		const damageSource = new DamageSource({ items: [hpItem, mpItem] });
		await nextTick();

		assert.equal(damageSource.maxHealth.value, itemHp);
		assert.equal(damageSource.maxAbilityResource.value, itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('no champion | items | current 0', async () => {
		const damageSource = new DamageSource({
			items: [hpItem, mpItem],
			currentHealth: 0,
			currentAbilityResource: 0,
		});
		await nextTick();

		assert.equal(damageSource.maxHealth.value, itemHp);
		assert.equal(damageSource.maxAbilityResource.value, itemMp);
		assert.equal(damageSource.currentHealth.value, 0);
		assert.equal(damageSource.currentAbilityResource.value, 0);
	});

	await t.test('no champion | item added | current full', async () => {
		const damageSource = new DamageSource({ items: [hpItem, mpItem] });
		await nextTick();

		damageSource.currentHealth.value = damageSource.maxHealth.value;
		damageSource.currentAbilityResource.value = damageSource.maxAbilityResource.value;
		damageSource.addItem(hpItem);
		damageSource.addItem(mpItem);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, 2 * itemHp);
		assert.equal(damageSource.maxAbilityResource.value, 2 * itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('no champion | item added | current partial', async () => {
		const damageSource = new DamageSource({ items: [hpItem, mpItem] });
		await nextTick();

		damageSource.currentHealth.value = partialHp;
		damageSource.currentAbilityResource.value = partialMp;
		damageSource.addItem(hpItem);
		damageSource.addItem(mpItem);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, 2 * itemHp);
		assert.equal(damageSource.maxAbilityResource.value, 2 * itemMp);
		assert.equal(damageSource.currentHealth.value, partialHp);
		assert.equal(damageSource.currentAbilityResource.value, partialMp);
	});

	await t.test('no champion | item removed | current full', async () => {
		const damageSource = new DamageSource({ items: [hpItem, hpItem, mpItem, mpItem] });
		await nextTick();

		damageSource.currentHealth.value = damageSource.maxHealth.value;
		damageSource.currentAbilityResource.value = damageSource.maxAbilityResource.value;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, itemHp);
		assert.equal(damageSource.maxAbilityResource.value, itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('no champion | item removed | current partial, less than diff', async () => {
		const damageSource = new DamageSource({ items: [hpItem, hpItem, mpItem, mpItem] });
		await nextTick();

		damageSource.currentHealth.value = partialHp;
		damageSource.currentAbilityResource.value = partialMp;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, itemHp);
		assert.equal(damageSource.maxAbilityResource.value, itemMp);
		assert.equal(damageSource.currentHealth.value, partialHp);
		assert.equal(damageSource.currentAbilityResource.value, partialMp);
	});

	await t.test('no champion | item removed | current partial, more than diff', async () => {
		const damageSource = new DamageSource({ items: [hpItem, hpItem, mpItem, mpItem] });
		await nextTick();

		damageSource.currentHealth.value = partialHp + itemHp;
		damageSource.currentAbilityResource.value = partialMp + itemMp;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, itemHp);
		assert.equal(damageSource.maxAbilityResource.value, itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('champion | no items', async () => {
		const damageSource = await new DamageSource({ champion: CHAMPIONS[champion.id] }).await();
		await nextTick();

		assert.equal(damageSource.maxHealth.value, champion.stats.hp);
		assert.equal(damageSource.maxAbilityResource.value, champion.stats.mp);
		assert.equal(damageSource.currentHealth.value, damageSource.currentHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.currentAbilityResource.value);
	});

	await t.test('champion | items', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, mpItem],
		}).await();
		await nextTick();

		assert.equal(damageSource.maxHealth.value, champion.stats.hp + itemHp);
		assert.equal(damageSource.maxAbilityResource.value, champion.stats.mp + itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.currentHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.currentAbilityResource.value);
	});

	await t.test('champion | items | current 0', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, mpItem],
			currentHealth: 0,
			currentAbilityResource: 0,
		}).await();
		await nextTick();

		assert.equal(damageSource.maxHealth.value, champion.stats.hp + itemHp);
		assert.equal(damageSource.maxAbilityResource.value, champion.stats.mp + itemMp);
		assert.equal(damageSource.currentHealth.value, 0);
		assert.equal(damageSource.currentAbilityResource.value, 0);
	});

	await t.test('champion | item added | current full', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, mpItem],
		}).await();
		await nextTick();

		damageSource.addItem(hpItem);
		damageSource.addItem(mpItem);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, championHp + 2 * itemHp);
		assert.equal(damageSource.maxAbilityResource.value, championMp + 2 * itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('champion | item added | current partial', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, mpItem],
		}).await();
		await nextTick();

		damageSource.currentHealth.value = partialHp;
		damageSource.currentAbilityResource.value = partialMp;
		damageSource.addItem(hpItem);
		damageSource.addItem(mpItem);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, championHp + 2 * itemHp);
		assert.equal(damageSource.maxAbilityResource.value, championMp + 2 * itemMp);
		assert.equal(damageSource.currentHealth.value, partialHp);
		assert.equal(damageSource.currentAbilityResource.value, partialMp);
	});

	await t.test('champion | item removed | current full', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, hpItem, mpItem, mpItem],
		}).await();
		await nextTick();

		damageSource.currentHealth.value = damageSource.maxHealth.value;
		damageSource.currentAbilityResource.value = damageSource.maxAbilityResource.value;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, championHp + itemHp);
		assert.equal(damageSource.maxAbilityResource.value, championMp + itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('champion | item removed | current partial, less than diff', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, hpItem, mpItem, mpItem],
		}).await();
		await nextTick();

		damageSource.currentHealth.value = partialHp;
		damageSource.currentAbilityResource.value = partialMp;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, championHp + itemHp);
		assert.equal(damageSource.maxAbilityResource.value, championMp + itemMp);
		assert.equal(damageSource.currentHealth.value, partialHp);
		assert.equal(damageSource.currentAbilityResource.value, partialMp);
	});

	await t.test('champion | item removed | current partial, more than diff', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			items: [hpItem, hpItem, mpItem, mpItem],
		}).await();
		await nextTick();

		damageSource.currentHealth.value = partialHp + itemHp + championHp;
		damageSource.currentAbilityResource.value = partialMp + itemMp + championMp;
		damageSource.removeItem(3);
		damageSource.removeItem(1);

		await nextTick();
		assert.equal(damageSource.maxHealth.value, championHp + itemHp);
		assert.equal(damageSource.maxAbilityResource.value, championMp + itemMp);
		assert.equal(damageSource.currentHealth.value, damageSource.maxHealth.value);
		assert.equal(damageSource.currentAbilityResource.value, damageSource.maxAbilityResource.value);
	});

	await t.test('override, update then change max', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS[champion.id],
			currentHealth: partialHp,
			currentAbilityResource: partialMp,
		}).await();
		await nextTick();

		damageSource.currentHealth.value += partialHp / 2;
		damageSource.currentAbilityResource.value += partialMp / 2;
		damageSource.addItem(hpItem);
		damageSource.addItem(mpItem);
		await nextTick();

		assert.equal(damageSource.currentHealth.value, partialHp * 1.5);
		assert.equal(damageSource.currentAbilityResource.value, partialMp * 1.5);
	});

	await t.test('no champion from stringified', async () => {
		const damageSource = DamageSource.fromStringifiedData('_1_1028-1027_0___1_1');
		await nextTick();

		assert.equal(damageSource.currentHealth.value, 1);
		assert.equal(damageSource.currentAbilityResource.value, 1);
	});

	await t.test('champion from stringified', async () => {
		const damageSource = await DamageSource.fromStringifiedData(`${champion.key}_1__0___0_0`).await();
		await nextTick();

		assert.equal(damageSource.currentHealth.value, 0);
		assert.equal(damageSource.currentAbilityResource.value, 0);
	});

	await t.test('respects abilityResourceStartAt', async () => {
		const belveth = await new DamageSource({ champion: CHAMPIONS.Belveth }).await();
		await nextTick();
		assert.equal(belveth.currentAbilityResource.value, 0);
		assert.ok(belveth.maxAbilityResource.value > 0);

		const vladimir = await new DamageSource({ champion: CHAMPIONS.Vladimir }).await();
		await nextTick();
		assert.equal(vladimir.currentAbilityResource.value, 0);
		assert.equal(vladimir.maxAbilityResource.value, 2);

		const switched = await new DamageSource({ champion: CHAMPIONS.Ahri }).await();
		await nextTick();
		assert.equal(switched.currentAbilityResource.value, switched.maxAbilityResource.value);
		switched.listedChampion.value = CHAMPIONS.Vladimir;
		await switched.await();
		await nextTick();
		assert.equal(switched.currentAbilityResource.value, 0, 'switch from another champion');

		const vladimirOverride = await new DamageSource({ champion: CHAMPIONS.Vladimir, currentAbilityResource: 1 }).await();
		await nextTick();
		assert.equal(vladimirOverride.currentAbilityResource.value, 1, 'explicit override');

		const restored = await DamageSource.fromStringifiedData(vladimirOverride.stringifiedData.value).await();
		await nextTick();
		assert.equal(restored.currentAbilityResource.value, 1, 'from stringified data');
	});
});

test('granular computed invalidation and lazy reactivity', async (t) => {
	await t.test('changing one ability level only invalidates that ability', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS.Ahri,
			level: 11,
			abilityLevels: { q: 1, w: 1, e: 1, r: 1 },
			items: [ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.ga],
		}).await();

		const qVarsBefore = damageSource.computed.abilities.value.q[0]!.variables;
		const wVarsBefore = damageSource.computed.abilities.value.w[0]!.variables;
		const item0VarsBefore = damageSource.computed.items.value[0]!.variables;

		damageSource.abilityLevels.value.q = 5;

		assert.notStrictEqual(damageSource.computed.abilities.value.q[0]!.variables, qVarsBefore);
		assert.strictEqual(damageSource.computed.abilities.value.w[0]!.variables, wVarsBefore);
		assert.strictEqual(damageSource.computed.items.value[0]!.variables, item0VarsBefore);
	});

	await t.test('changing an item slot does not invalidate unaffected item slots', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS.Ahri,
			level: 11,
			items: [ITEMS_BY_NAME.zhonya, ITEMS_BY_NAME.rubyCrystal],
		}).await();

		const slot0DescBefore = damageSource.computed.items.value[0]!;
		const slot0VarsBefore = slot0DescBefore.variables;

		damageSource.items.value[1] = ITEMS_BY_NAME.sapphireCrystal;

		assert.strictEqual(damageSource.computed.items.value[0], slot0DescBefore);
		assert.strictEqual(damageSource.computed.items.value[0]!.variables, slot0VarsBefore);
		assert.strictEqual(damageSource.computed.items.value[1]?.item.id, ITEMS_BY_NAME.sapphireCrystal.id);
	});

	await t.test('lazy tooltip getters remain reactive to watchers and preserve enumerable keys', async () => {
		const damageSource = await new DamageSource({
			champion: CHAMPIONS.Ahri,
			level: 1,
			abilityLevels: { q: 1, w: 1, e: 1, r: 1 },
			items: [ITEMS_BY_NAME.rabadon],
		}).await();

		const qDesc = damageSource.computed.abilities.value.q[0]!;
		assert.ok(Object.keys(qDesc).includes('tooltip'));
		assert.ok(Object.keys(qDesc).includes('tooltipExtended'));
		assert.ok(Object.keys(qDesc).includes('variables'));

		const seenTooltips: string[] = [];
		const stop = watch(
			() => damageSource.computed.abilities.value.q[0]!.tooltip,
			(v) => seenTooltips.push(v),
			{ immediate: true },
		);

		damageSource.abilityLevels.value.q = 5;
		await nextTick();
		stop();

		assert.equal(seenTooltips.length, 2);
		assert.notEqual(seenTooltips[0], seenTooltips[1]);

		const itemVarsProxy = damageSource.computed.variables.value.items;
		assert.ok(ITEMS_BY_NAME.rabadon.id in itemVarsProxy);
		assert.deepEqual(Object.keys(itemVarsProxy), [ITEMS_BY_NAME.rabadon.id]);
	});
});

test('item shop helpers (discount, component consumption, buyability, reactivity)', async (t) => {
	const { dagger, longSword, rubyCrystal, phage, phantomDancer, blackCleaver, archangelsStaff, manamune, tear, platedSteelcaps, crimsonLucidity, runaan, bloodsong } = ITEMS_BY_NAME;

	await t.test('calculateItemDiscount handles empty inventory, nested components, and duplicate components', () => {
		assert.equal(calculateItemDiscount(longSword.id, [dagger, rubyCrystal]), 0);
		assert.equal(calculateItemDiscount(phantomDancer.id, [undefined, undefined]), 0);
		assert.equal(calculateItemDiscount(phantomDancer.id, [dagger]), dagger.gold.total);
		assert.equal(calculateItemDiscount(phantomDancer.id, [dagger, dagger]), dagger.gold.total * 2);
		assert.equal(calculateItemDiscount(blackCleaver.id, [phage, rubyCrystal, longSword]), phage.gold.total + rubyCrystal.gold.total);
	});

	await t.test('consumeItemComponents consumes each matching slot once', () => {
		assert.deepEqual(consumeItemComponents(longSword.id, [dagger, longSword]), []);
		assert.deepEqual(consumeItemComponents(phantomDancer.id, [undefined, dagger, undefined, dagger]), [1, 3]);
		assert.deepEqual(consumeItemComponents(phantomDancer.id, [dagger]), [0]);
		assert.deepEqual(consumeItemComponents(blackCleaver.id, [rubyCrystal, phage, longSword]), [1, 0]);
	});

	await t.test('itemBuyability checks ranged, roleQuest, itemGroups, consumed components, and slot capacity', async () => {
		const meleeChamp = await new DamageSource({ champion: CHAMPIONS.Garen }).await();
		assert.equal(itemBuyability(runaan, meleeChamp), -1);

		const jayce = await new DamageSource({ champion: CHAMPIONS.Jayce }).await();
		assert.equal(itemBuyability(runaan, jayce), 1);

		const rangedChamp = await new DamageSource({ champion: CHAMPIONS.Ashe }).await();
		assert.equal(itemBuyability(runaan, rangedChamp), 1);

		assert.equal(itemBuyability(crimsonLucidity, meleeChamp), -1);
		meleeChamp.roleQuest.value = 'mid';
		assert.equal(itemBuyability(crimsonLucidity, meleeChamp), 1);

		assert.equal(itemBuyability(bloodsong, meleeChamp), -1);
		meleeChamp.roleQuest.value = 'support';
		assert.equal(itemBuyability(bloodsong, meleeChamp), 1);

		const tearSource = new DamageSource({ items: [tear] });
		assert.equal(itemBuyability(archangelsStaff, tearSource), 1);
		assert.equal(itemBuyability(manamune, tearSource, false), -1);
		tearSource.items.value[0] = manamune;
		assert.equal(itemBuyability(archangelsStaff, tearSource), -1);

		const fullInventory = new DamageSource({
			items: [longSword, longSword, longSword, longSword, longSword, dagger],
		});
		assert.equal(itemBuyability(rubyCrystal, fullInventory), 0);
		assert.equal(itemBuyability(rubyCrystal, fullInventory, true, false, true), 1);
		assert.equal(itemBuyability(phantomDancer, fullInventory), 1);

		fullInventory.roleQuest.value = 'bot';
		assert.equal(itemBuyability(platedSteelcaps, fullInventory), 1);
		fullInventory.items.value[6] = platedSteelcaps;
		assert.equal(itemBuyability(rubyCrystal, fullInventory), 0);
	});

	await t.test('calculateItemDiscount and itemBuyability stay reactive inside Vue computed()', () => {
		const damageSource = new DamageSource();
		const discount = computed(() => calculateItemDiscount(phantomDancer.id, damageSource.items.value));
		const buyability = computed(() => itemBuyability(archangelsStaff, damageSource));

		assert.equal(discount.value, 0);
		assert.equal(buyability.value, 1);

		damageSource.addItem(dagger);
		assert.equal(discount.value, dagger.gold.total);

		damageSource.addItem(dagger);
		assert.equal(discount.value, dagger.gold.total * 2);

		damageSource.removeItem(0);
		assert.equal(discount.value, dagger.gold.total);

		damageSource.items.value[2] = manamune;
		assert.equal(buyability.value, -1);

		damageSource.items.value = Array.from({ length: 7 }, () => undefined);
		assert.equal(discount.value, 0);
		assert.equal(buyability.value, 1);
	});
});

test('champion & specific lazy loading + synchronous cache', async (t) => {
	await t.test('getLoadedChampion and getLoadedChampionSpecific cache after load', async () => {
		assert.equal(getLoadedChampion('Veigar'), undefined);
		assert.equal(hasLoadedChampionSpecific('Veigar'), false);
		assert.equal(getLoadedChampionSpecific('Veigar'), undefined);

		const [veigar, veigarSpecific] = await Promise.all([useChampion('Veigar'), useChampionSpecific('Veigar')]);
		assert.equal(getLoadedChampion('Veigar'), veigar);
		assert.equal(hasLoadedChampionSpecific('Veigar'), true);
		assert.equal(getLoadedChampionSpecific('Veigar'), veigarSpecific);
		assert.ok(veigarSpecific?.setupData);
	});

	await t.test('switching to an already-loaded champion does not blank champion, flicker isLoading, or leak internalData', async () => {
		await Promise.all([useChampion('Veigar'), useChampionSpecific('Veigar'), useChampion('Syndra'), useChampionSpecific('Syndra')]);

		const damageSource = await new DamageSource({
			champion: CHAMPIONS.Veigar,
			internalData: { passiveStacks: 100 },
		}).await();

		assert.equal(damageSource.champion.value?.id, 'Veigar');
		assert.equal(damageSource.isLoading.value, false);
		assert.equal(damageSource.internalData.value.passiveStacks, 100);

		const seenChampionIds: (string | undefined)[] = [];
		const seenLoadingStates: boolean[] = [];
		const stopChampionWatch = watch(
			damageSource.champion,
			(c) => {
				seenChampionIds.push(c?.id);
			},
			{ flush: 'sync' },
		);
		const stopLoadingWatch = watch(
			damageSource.isLoading,
			(loading) => {
				seenLoadingStates.push(loading);
			},
			{ flush: 'sync' },
		);

		damageSource.listedChampion.value = CHAMPIONS.Syndra;
		assert.equal(damageSource.champion.value?.id, 'Syndra');
		assert.equal(damageSource.isLoading.value, false);
		await nextTick();

		stopChampionWatch();
		stopLoadingWatch();

		assert.equal(damageSource.champion.value?.id, 'Syndra');
		assert.equal(damageSource.isLoading.value, false);
		assert.deepEqual(seenChampionIds, ['Syndra']);
		assert.equal(seenLoadingStates.includes(true), false);
		assert.equal(damageSource.internalData.value.passiveStacks, 0);
	});

	await t.test('switching from a loaded champion to a cold champion awaits both champion and specific', async () => {
		assert.equal(getLoadedChampion('Zilean'), undefined);
		assert.equal(hasLoadedChampionSpecific('Zilean'), false);

		const damageSource = await new DamageSource({ champion: CHAMPIONS.Veigar }).await();
		damageSource.listedChampion.value = CHAMPIONS.Zilean;
		await damageSource.await();

		assert.equal(damageSource.champion.value?.id, 'Zilean');
		assert.equal(damageSource.isLoading.value, false);
		assert.equal(hasLoadedChampionSpecific('Zilean'), true);
		assert.equal(damageSource.championSpecific.value, getLoadedChampionSpecific('Zilean'));
	});

	await t.test('isResultsCopy clone and resolveAbilitySpecific use loaded specific synchronously', async () => {
		const source = await new DamageSource({ champion: CHAMPIONS.Amumu }).await();
		const resultsCopy = source.clone({}, true);
		resultsCopy.champion.value = source.champion.value;

		assert.equal(resultsCopy.isLoading.value, false);
		assert.equal(resultsCopy.championSpecific.value, getLoadedChampionSpecific('Amumu'));
		assert.ok(resultsCopy.stats.value.total.hp > 0);

		await useChampionSpecific('Nidalee');
		const resolved = resolveAbilitySpecific(GameAbilityId.build(AbilityType.champion, 'Nidalee', 'w', 0));
		assert.ok(resolved);
		assert.equal(resolved, getLoadedChampionSpecific('Nidalee')?.w[0]);
	});

	await t.test('champion-sourced effects lazy-load their champion specific and DamageSource.await() waits for them', async () => {
		assert.equal(hasLoadedChampionSpecific('Corki'), false);
		assert.equal(hasLoadedChampionSpecific('Nunu'), false);

		const withCorkiShred = new DamageSource({ champion: CHAMPIONS.TargetDummy });
		const corkiEffect = withCorkiShred.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.corkiEGatlingGun), [2]);
		assert.equal(withCorkiShred.isLoading.value, true);
		assert.ok(corkiEffect.champion.value instanceof Promise);

		await withCorkiShred.await();
		assert.equal(withCorkiShred.isLoading.value, false);
		assert.equal(hasLoadedChampionSpecific('Corki'), true);
		assert.equal(corkiEffect.newDataPromise, undefined);
		assert.equal(corkiEffect.champion.value?.id, 'Corki');
		assert.ok(withCorkiShred.stats.value.effect.armor < 0);

		const withNunuBuff = await new DamageSource({ champion: CHAMPIONS.TargetDummy }).await();
		withNunuBuff.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.nunuPCallOfFreljord), [1]);
		await withNunuBuff.await();
		assert.equal(hasLoadedChampionSpecific('Nunu'), true);
		assert.ok(withNunuBuff.stats.value.effect.bonusAttackSpeedPercent > 0);

		/* adding an effect whose champion + specific are already cached resolves synchronously without flickering isLoading */
		const hotTarget = await new DamageSource({ champion: CHAMPIONS.TargetDummy }).await();
		const hotEffect = hotTarget.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.nunuPCallOfFreljord), [1]);
		assert.equal(hotTarget.isLoading.value, false);
		assert.equal(hotEffect.champion.value?.id, 'Nunu');
		assert.ok(hotTarget.stats.value.effect.bonusAttackSpeedPercent > 0);

		/* cold champion effect restored from stringified data resolves via await() */
		assert.equal(hasLoadedChampionSpecific('Lissandra'), false);
		const stringifiedWithLissandra = `${CHAMPIONS.TargetDummy.key}_1__0____________${EFFECT_STRINGIFY_IDS[EffectObjectName.lissandraPIcebornSubjugation]}*1_`;

		const restored = await DamageSource.fromStringifiedData(stringifiedWithLissandra).await();
		assert.equal(restored.isLoading.value, false);
		assert.equal(hasLoadedChampionSpecific('Lissandra'), true);
		assert.ok((restored.stats.value.effectVars.lissandraPSlow ?? 0) > 0);
	});
});

test('fromStringifiedData round-trip restores state', async () => {
	const original = await new DamageSource({
		champion: CHAMPIONS.Ahri,
		level: 11,
		items: [ITEMS_BY_NAME.rabadon, ITEMS_BY_NAME.sorcerersShoes],
		runes: {
			paths: {
				primary: 'Domination',
				primarySlots: ['Electrocute', 'CheapShot', 'GrislyMementos', 'UltimateHunter'],
				secondary: 'Sorcery',
				secondarySlots: ['Transcendence', 'GatheringStorm'],
			},
			shards: {
				offensive: 'adaptive',
				flex: 'adaptive',
				defensive: 'healthscaling',
			},
		},
		abilityLevels: { q: 5, w: 3, e: 1, r: 2 },
		dragonStacks: ['Infernal', 'Mountain', 'Infernal', 'Cloud'],
		dragonSoul: 'Infernal',
		roleQuest: 'mid',
		currentHealth: 500,
		currentAbilityResource: 250,
	}).await();
	original.addEffect(GameAbilityId.build(AbilityType.effect, EffectObjectName.slowPercent), [25]);
	await nextTick();

	const stringified = original.stringifiedData.value;
	const restored = await DamageSource.fromStringifiedData(stringified).await();
	await nextTick();

	assert.equal(restored.stringifiedData.value, stringified);
	assert.equal(restored.level.value, 11);
	assert.equal(restored.roleQuest.value, 'mid');
	assert.equal(restored.items.value[0]?.id, ITEMS_BY_NAME.rabadon.id);
	assert.equal(restored.items.value[1]?.id, ITEMS_BY_NAME.spellslingersShoes.id);
	assert.equal(restored.runes.value.paths.primary, 'Domination');
	assert.deepEqual(restored.runes.value.paths.primarySlots, ['Electrocute', 'CheapShot', 'GrislyMementos', 'UltimateHunter']);
	assert.equal(restored.runes.value.paths.secondary, 'Sorcery');
	assert.deepEqual(restored.runes.value.paths.secondarySlots, ['Transcendence', 'GatheringStorm']);
	assert.deepEqual(restored.runes.value.shards, { offensive: 'adaptive', flex: 'adaptive', defensive: 'healthscaling' });
	assert.deepEqual(restored.abilityLevels.value, { q: 5, w: 3, e: 1, r: 2 });
	assert.deepEqual(restored.dragonStacks.value, ['Infernal', 'Mountain', 'Infernal', 'Cloud']);
	assert.equal(restored.dragonSoul.value, 'Infernal');
	assert.equal(restored.currentHealth.value, 500);
	assert.equal(restored.currentAbilityResource.value, 250);
	assert.equal(restored.appliedEffects.value[0]?.data.value[0], 25);
});

test('isResultsCopy uses non-reactive holders and invalidates cached getters on mutation', async () => {
	const slowId = GameAbilityId.build(AbilityType.effect, EffectObjectName.slowPercent);
	const source = await new DamageSource({
		champion: CHAMPIONS.Rell,
		level: 11,
		items: [ITEMS_BY_NAME.blackCleaver, ITEMS_BY_NAME.shadowflame],
		internalData: { passiveStacksOnTarget: 5 } as any,
		internalItemData: { carve: 6 },
	}).await();
	const target = await new DamageSource({
		champion: CHAMPIONS.TargetDummy,
		level: 1,
		items: [ITEMS_BY_NAME.chainVest],
	}).await();
	target.addEffect(slowId, [30]);
	await nextTick();

	const sourceCopy = source.clone({}, true);
	const targetCopy = target.clone({}, true);

	assert.equal(isProxy(sourceCopy.items.value), false);
	assert.equal(isProxy(sourceCopy.runes.value), false);
	assert.equal(isProxy(sourceCopy.abilityLevels.value), false);
	assert.equal(isProxy(sourceCopy.abilityVariantsIndexes.value), false);
	assert.equal(isProxy(sourceCopy.dragonStacks.value), false);
	assert.equal(isProxy(sourceCopy.internalData.value), false);
	assert.equal(isProxy(sourceCopy.internalItemData.value), false);
	assert.equal(isProxy(sourceCopy.internalDragonData.value), false);
	assert.equal(isProxy(sourceCopy.appliedEffects.value), false);
	assert.equal(isProxy(targetCopy.appliedEffects.value[0]!.data.value), false);
	assert.equal(isProxy(targetCopy.computed.effects.value), false);
	assert.equal(isReactive(targetCopy.computed.effects.value), false);
	assert.equal(isRef(sourceCopy.stats), true);
	assert.equal(isRef(sourceCopy.champion), true);

	/* Reading before champion is assigned should invalidate once champion is set */
	const statsWithoutChampion = targetCopy.stats.value;
	targetCopy.champion.value = target.champion.value;
	sourceCopy.champion.value = source.champion.value;
	const statsBeforeEffects = targetCopy.stats.value;
	assert.notEqual(statsBeforeEffects, statsWithoutChampion);
	assert.equal(targetCopy.stats.value, statsBeforeEffects);

	/* applyEffectsFromTo reads targetCopy.stats (Rell passive) before adding effects, then subsequent reads must reflect the new shred */
	applyEffectsFromTo(source, targetCopy);
	const statsAfterEffects = targetCopy.stats.value;
	assert.notEqual(statsAfterEffects, statsBeforeEffects);
	assert.ok(statsAfterEffects.total.armor < statsBeforeEffects.total.armor);

	/* Unwrapped isActive and resultVariables on computed.effects without Vue reactive proxy unwrapping */
	const copiedSlowEffect = targetCopy.computed.effects.value.find((effect) => effect.abilityId.id === EffectObjectName.slowPercent);
	assert.ok(copiedSlowEffect);
	assert.equal(copiedSlowEffect.isActive, 30);
	assert.ok(copiedSlowEffect.resultVariables instanceof Map);
	assert.ok(copiedSlowEffect.resultVariables.has('Slow'));

	/* Replacing effect data invalidates isActive and stats */
	targetCopy.getEffect(EffectObjectName.slowPercent)![0].data.value = [0];
	assert.equal(copiedSlowEffect.isActive, 0);

	/* Setting calculationDamageTarget and mutating target invalidates sourceCopy cached getters */
	const basicAttackWithoutTarget = sourceCopy.basicAttackVars.value;
	targetCopy.calculationDamageTarget.value = source;
	sourceCopy.calculationDamageTarget.value = targetCopy;
	const basicAttackWithTarget = sourceCopy.basicAttackVars.value;
	assert.notEqual(basicAttackWithTarget, basicAttackWithoutTarget);
	assert.equal(sourceCopy.basicAttackVars.value, basicAttackWithTarget);

	const armorWithCleaver = targetCopy.stats.value.total.armor;
	targetCopy.removeEffect(EffectObjectName.blackCleaverCarve);
	assert.ok(targetCopy.stats.value.total.armor > armorWithCleaver);
	const basicAttackAfterRemove = sourceCopy.basicAttackVars.value;
	assert.notEqual(basicAttackAfterRemove, basicAttackWithTarget);
	assert.ok(basicAttackAfterRemove.normal.total < basicAttackWithTarget.normal.total);
});

test('GameAbilityId.isSame distinguishes dragon stack vs soul and parse validates dragon subtype', () => {
	const cloudStack = GameAbilityId.build(AbilityType.dragon, 'Cloud', 'stack');
	const cloudSoul = GameAbilityId.build(AbilityType.dragon, 'Cloud', 'soul');
	assert.strictEqual(GameAbilityId.isSame(cloudStack, cloudSoul), false);
	assert.strictEqual(GameAbilityId.isSame(cloudStack, GameAbilityId.build(AbilityType.dragon, 'Cloud', 'stack')), true);
	assert.strictEqual(GameAbilityId.isSame(cloudSoul, GameAbilityId.build(AbilityType.dragon, 'Cloud', 'soul')), true);
	assert.deepStrictEqual(GameAbilityId.parse(GameAbilityId.stringify(cloudStack)), cloudStack);
	assert.deepStrictEqual(GameAbilityId.parse(GameAbilityId.stringify(cloudSoul)), cloudSoul);
	assert.strictEqual(GameAbilityId.parse('3-1-abc'), undefined);
	assert.strictEqual(GameAbilityId.parse('3-1'), undefined);
	assert.strictEqual(GameAbilityId.parse('3-99-0'), undefined);
});
