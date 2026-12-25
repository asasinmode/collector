import assert from 'node:assert';
import test from 'node:test';
import type { DamageSource } from '@lolcalc/core/DamageSource.ts';
import { calculateDynamicVariables, defineVariables, specificKnownVariables } from '@lolcalc/core/specifics/index.ts';
import { ITEM_SPECIFICS } from '@lolcalc/core/specifics/item.ts';
import type { IReplaceGameVariablesRV } from '@lolcalc/core/variables/game.ts';
import { championAbilityVariableValue, itemVariableValue, replaceGameVariables, runeVariableValue } from '@lolcalc/core/variables/game.ts';
import { replaceStringtableVariables } from '@lolcalc/core/variables/stringtable.ts';
import type { TText } from '@lolcalc/data';
import { ITEMS_BY_NAME, TEXT } from '@lolcalc/data';
import type { IChampionAbilityKey } from '@lolcalc/shared';
import { ITEM_NAME_TO_ID, VariableType } from '@lolcalc/shared';
import fixture from '../fixtures/16.12.fixture.json' with { type: 'json' };
import { setupDamageSource, setupPatchFixture } from '../utils.ts';

test.before(() => {
	setupPatchFixture(fixture);
});

test('extended equals', async (t) => {
	const kayle = await setupDamageSource(fixture, 'Kayle', {
		items: [ITEMS_BY_NAME.ravenousHydra],
	});
	const rangedDamageSource = await setupDamageSource(fixture, 'Ahri', {
		items: [ITEMS_BY_NAME.eclipse, ITEMS_BY_NAME.stridebreaker],
	});

	t.test('single stat scaling', () => {
		const runaan = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.runaan].tooltipShop[0]![2]!, 'item', { item: ITEMS_BY_NAME.runaan }, undefined, { isExtended: true });
		assertMetaSuffix('BoltDamage', '<scalead>55%</scalead>%i:scalead%', runaan);

		const manamune = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.manamune].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.manamune }, undefined, { isExtended: true });
		assertMetaSuffix('BonusADFromMana', '<scalemana>2%</scalemana>%i:scalemana%', manamune);

		const unendingDespair = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.unendingDespair].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.unendingDespair }, undefined, { isExtended: true });
		assertMetaSuffix('DrainCalc', '<scalehealth>3% bonus</scalehealth> %i:scalehealth%', unendingDespair);

		const icebornGauntlet = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.icebornGauntlet].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.icebornGauntlet }, undefined, { isExtended: true });
		assertMetaSuffix('SpellbladeDamage', '<scalead>150% base</scalead> %i:scalead%', icebornGauntlet);
	});

	t.test('const + single stat scaling', () => {
		const zazzak = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.zazZakRealmspike].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.zazZakRealmspike }, undefined, { isExtended: true });
		assertMetaSuffix('TooltipDamage', '<const>10</const> <scaleap>+ 15%</scaleap>%i:scaleap%', zazzak);

		const thornmail = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.thornmail].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.thornmail }, undefined, { isExtended: true });
		assertMetaSuffix('TotalDamage', '<const>20</const> <scalearmor>+ 10% bonus</scalearmor> %i:scalearmor%', thornmail);

		const sunfireAegis = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.sunfireAegis].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.sunfireAegis }, undefined, { isExtended: true });
		assertMetaSuffix('DPS', '<const>20</const> <scalehealth>+ 1% bonus</scalehealth> %i:scalehealth%', sunfireAegis);

		const axiomArc = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.axiomArc].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.axiomArc }, undefined, { isExtended: true });
		assertMetaSuffix('UltimateRefund', '<const>10</const> <scalelethality>+ 25%</scalelethality>%i:scaleapen%', axiomArc);

		const deadMansPlate = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.deadMansPlate].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.deadMansPlate }, undefined, { isExtended: true });
		assertMetaSuffix('MaxDamageCalc', '<const>40</const> <scalead>+ 100% base</scalead> %i:scalead%', deadMansPlate);

		const actualizer = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.actualizer].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.actualizer }, undefined, { isExtended: true });
		assertMetaSuffix('ManaCalc', '<const>15</const> <scalemana>+ 0.005% bonus</scalemana> %i:scalemana%', actualizer);
	});

	t.test('level', () => {
		const dreamMaker = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.dreamMaker].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.dreamMaker }, undefined, { isExtended: true });
		assertMetaSuffix('ProcDmg', '<scalelevel>40 - 160</scalelevel>%i:scalelevel%', dreamMaker);

		const solariLocket = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.solariLocket].tooltipInventory[0]![1]!, 'item', { item: ITEMS_BY_NAME.solariLocket }, undefined, { isExtended: true });
		assertMetaSuffix('ShieldAmount', '<scalelevel>290 - 360</scalelevel>%i:scalelevel%', solariLocket);

		const statikkShiv = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.statikkShiv].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.statikkShiv }, undefined, { isExtended: true });
		assertMetaSuffix('BounceCount', '<scalelevel>4 - 7</scalelevel>%i:scalelevel%', statikkShiv);

		const hextechGunblade = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hextechGunblade].tooltipShop[0]![2]!, 'item', { item: ITEMS_BY_NAME.hextechGunblade }, undefined, { isExtended: true });
		assertMetaSuffix('ActiveDamage', '<scalelevel>175 - 253%i:scalelevel%</scalelevel> <scaleap>+ 30%%i:scaleap%</scaleap>', hextechGunblade);

		const terminus = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.terminus].tooltipShop[1]![1]!, 'item', { item: ITEMS_BY_NAME.terminus }, undefined, { isExtended: true });
		assertMetaSuffix('ARMRPerHitScaling', '<scalelevel>6 - 8</scalelevel>%i:scalelevel%', terminus);

		const bloodthirster = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.bloodthirster].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.bloodthirster }, undefined, { isExtended: true });
		assertMetaSuffix('OvershieldCalc', '<scalelevel>165 - 315</scalelevel>%i:scalelevel%', bloodthirster);
	});

	t.test('multiple stats', () => {
		const duskAndDawn = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.duskAndDawn].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.duskAndDawn }, undefined, { isExtended: true });
		assertMetaSuffix('SpellbladeDamage', '<scalead>75% base %i:scalead%</scalead> <scaleap>+ 10%%i:scaleap%</scaleap>', duskAndDawn);
		assertMetaSuffix('SpellbladeHealing', '<scaleap>10%%i:scaleap%</scaleap> <scalehealth>+ 3% bonus %i:scalehealth%</scalehealth>', duskAndDawn);

		const essenceReaver = replaceGameVariables(
			(TEXT as unknown as TText).items[ITEM_NAME_TO_ID.essenceReaver].tooltipShop[0]![1]!,
			'item',
			{
				item: ITEMS_BY_NAME.essenceReaver,
				dynamicVariables: specificKnownVariables(ITEM_SPECIFICS[ITEM_NAME_TO_ID.essenceReaver].variables),
			},
			undefined,
			{ isExtended: true },
		);
		assertMetaSuffix('SpellbladeDamage', '<scalead>125% base %i:scalead%</scalead> <scalecrit>+ 50%%i:scalecrit%</scalecrit>', essenceReaver);
		assertMetaSuffix('TotalManaRefund', '50% <var>Spellblade damage</var>', essenceReaver);

		const lichBane = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.lichBane].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.lichBane }, undefined, { isExtended: true });
		assertMetaSuffix('SpellbladeDamage', '<scalead>75% base %i:scalead%</scalead> <scaleap>+ 45%%i:scaleap%</scaleap>', lichBane);
	});

	t.test('melee', () => {
		const hexdrinker = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hexdrinker].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.hexdrinker, isRanged: false }, undefined, { isExtended: true });
		assertMetaSuffix('MeleeRangedSplit', '<scalelevel>110 - 280</scalelevel>%i:scalelevel%', hexdrinker);

		const bastionBreaker = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.bastionBreaker].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.bastionBreaker, isRanged: false }, undefined, { isExtended: true });
		assertMetaSuffix('AbilityDamageCalc', '<const>30</const> <scalelethality>+ 150%%i:scaleapen%</scalelethality>', bastionBreaker);

		const krakenSlayer = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.krakenSlayer].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.krakenSlayer, isRanged: false }, undefined, { isExtended: true });
		assertMetaSuffix('DamageAmount', '<scalelevel>150 - 200</scalelevel>%i:scalelevel%', krakenSlayer);

		const endlessHunger = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.endlessHunger].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.endlessHunger, isRanged: false }, undefined, { isExtended: true });
		assertMetaSuffix('HasteFromAD', '<const>5</const> <scalead>+ 13% bonus</scalead> %i:scalead%', endlessHunger);

		const ravenousHydra = replaceGameVariables(
			(TEXT as unknown as TText).items[ITEM_NAME_TO_ID.ravenousHydra].tooltipShop[0]![1]!,
			'item',
			{
				item: ITEMS_BY_NAME.ravenousHydra,
				isRanged: false,
				dynamicVariables: kayle.computed.variables.value.items[ITEM_NAME_TO_ID.ravenousHydra],
			},
			undefined,
			{ isExtended: true },
		);
		assertMetaSuffix('lolcalcChampRange', '<scalead>40%</scalead>%i:scalead%', ravenousHydra);
	});

	t.test('ranged', () => {
		const profaneHydra = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.profaneHydra].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.profaneHydra, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('CleaveDamage', '<scalead>20%</scalead>%i:scalead%', profaneHydra);

		const eclipse = replaceGameVariables(
			(TEXT as unknown as TText).items[ITEM_NAME_TO_ID.eclipse].tooltipShop[0]![1]!,
			'item',
			{
				item: ITEMS_BY_NAME.eclipse,
				isRanged: true,
				dynamicVariables: rangedDamageSource.computed.variables.value.items[ITEM_NAME_TO_ID.eclipse],
			},
			undefined,
			{ isExtended: true },
		);
		assertMetaSuffix('ShieldSplit', '<const>80</const> <scalead>+ 20% bonus %i:scalead%</scalead>', eclipse);

		const hullbreaker1 = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hullbreaker].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.hullbreaker, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('MaxStackDamage', '<scalead>84% base %i:scalead%</scalead> <scalehealth>+ 3.5%%i:scalehealth%</scalehealth>', hullbreaker1);
		const hullbreaker2 = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hullbreaker].tooltipShop[1]![1]!, 'item', { item: ITEMS_BY_NAME.hullbreaker, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('BonusMinionResists', '<scalelevel>35 - 65</scalelevel>%i:scalelevel%', hullbreaker2);

		const immortalShieldbow = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.immortalShieldbow].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.immortalShieldbow, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('ShieldAmount', '<scalelevel>320 - 560</scalelevel>%i:scalelevel%', immortalShieldbow);

		const titanicHydra = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.titanicHydra].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.titanicHydra, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('OnHitDamageCalc', '<scalehealth>0.5%</scalehealth>%i:scalehealth%', titanicHydra);

		const stridebreaker = replaceGameVariables(
			(TEXT as unknown as TText).items[ITEM_NAME_TO_ID.stridebreaker].tooltipShop[0]![1]!,
			'item',
			{
				item: ITEMS_BY_NAME.stridebreaker,
				isRanged: true,
				dynamicVariables: rangedDamageSource.computed.variables.value.items[ITEM_NAME_TO_ID.stridebreaker],
			},
			undefined,
			{ isExtended: true },
		);
		assertMetaSuffix('lolcalcChampRange', '<scalead>20%</scalead>%i:scalead%', stridebreaker);
	});

	t.test('melee ranged', () => {
		const bastionBreaker = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.bastionBreaker].tooltipShop[1]![1]!, 'item', { item: ITEMS_BY_NAME.bastionBreaker }, undefined, { isExtended: true });
		assertMetaSuffix('DamageCalc', '<const>300</const> <scalelethality>+ 2500%%i:scaleapen%</scalelethality> <const>|</const> <const>240</const> <scalelethality>+ 2000%%i:scaleapen%</scalelethality>', bastionBreaker);

		const krakenSlayer = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.krakenSlayer].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.krakenSlayer }, undefined, { isExtended: true });
		assertMetaSuffix('MaximumDamage', '<scalelevel>263 - 350</scalelevel> <const>|</const> <scalelevel>210 - 280</scalelevel>%i:scalelevel%', krakenSlayer);

		const eclipse = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.eclipse].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.eclipse }, undefined, { isExtended: true });
		assertMetaSuffix('ShieldSplit', '<const>160</const> <scalead>+ 40% bonus %i:scalead%</scalead> <const>|</const> <const>80</const> <scalead>+ 20% bonus %i:scalead%</scalead>', eclipse);

		const hullbreaker1 = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hullbreaker].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.hullbreaker }, undefined, { isExtended: true });
		assertMetaSuffix(
			'MaxStackDamageVSStructures',
			'<scalead>300% base %i:scalead%</scalead> <scalehealth>+ 10%%i:scalehealth%</scalehealth> <const>|</const> <scalead>210% base %i:scalead%</scalead> <scalehealth>+ 7%%i:scalehealth%</scalehealth>',
			hullbreaker1,
		);
		const hullbreaker2 = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.hullbreaker].tooltipShop[1]![1]!, 'item', { item: ITEMS_BY_NAME.hullbreaker }, undefined, { isExtended: true });
		assertMetaSuffix('BonusMinionResists', '<scalelevel>70 - 130</scalelevel> <const>|</const> <scalelevel>35 - 65</scalelevel>%i:scalelevel%', hullbreaker2);

		const titanicHydra = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.titanicHydra].tooltipShop[1]![1]!, 'item', { item: ITEMS_BY_NAME.titanicHydra, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('CalcValueD', '<scalehealth>4.5%</scalehealth>%i:scalehealth%', titanicHydra);
	});

	await t.test('misc', async () => {
		const protoplasmHarness = replaceGameVariables((TEXT as unknown as TText).items[ITEM_NAME_TO_ID.protoplasmHarness].tooltipShop[0]![1]!, 'item', { item: ITEMS_BY_NAME.protoplasmHarness, isRanged: true }, undefined, { isExtended: true });
		assertMetaSuffix('TotalHealthRegen', '<scalelevel>200 - 400%i:scalelevel%</scalelevel> <scalearmor>+ 175% bonus %i:scalearmor%</scalearmor> <scalemr>+ 175% bonus %i:scalemr%</scalemr>', protoplasmHarness);

		const kaylePassive = extendedChampionAbilityDescription(kayle, 'tooltip', 'passive');
		assertMetaSuffix('PassiveWaveDamage', '<scalelevel>20 - 41%i:scalelevel%</scalelevel> <scaleap>+ 25%%i:scaleap%</scaleap> <scalead>+ 10% bonus %i:scalead%</scalead>', kaylePassive);

		const jax = await setupDamageSource(fixture, 'Jax', { level: 4 });
		const jaxPassive = extendedChampionAbilityDescription(jax, 'tooltip', 'passive');
		assert.strictEqual(jaxPassive.anyExtendedVariables, true);
		assertMetaSuffix('MaxBonusAttackSpeed', '<scalelevel>40% - 100%</scalelevel>%i:scalelevel%', jaxPassive);

		const amumu = await setupDamageSource(fixture, 'Amumu', { abilityLevels: { w: 2 } });
		const amumuW = extendedChampionAbilityDescription(amumu, 'tooltip', 'w');
		assertMetaSuffix('TotalHealthDamage', '<const>1.25</const> <scaleap>+ 0.5%</scaleap>%i:scaleap%', amumuW);

		const kSante = await setupDamageSource(fixture, 'KSante');
		const kSantePassive = extendedChampionAbilityDescription(kSante, 'tooltip', 'passive');
		assertMetaSuffix('MaxHealthDamagePercent', '<const>1</const> <scalearmor>+ 0.01% bonus %i:scalearmor%</scalearmor> <scalemr>+ 0.01% bonus %i:scalemr%</scalemr>', kSantePassive);

		const rell = await setupDamageSource(fixture, 'Rell');
		const rellPassive = extendedChampionAbilityDescription(rell, 'tooltipExtended', 'passive');
		assertMetaSuffix('StealFloor', '<scalelevel>1.5 - 3</scalelevel>%i:scalelevel%', rellPassive);

		const sivir = await setupDamageSource(fixture, 'Sivir', {
			items: [ITEMS_BY_NAME.cloakOfAgility, ITEMS_BY_NAME.infinityEdge],
		});
		const sivirQ = extendedChampionAbilityDescription(sivir, 'tooltip', 'q');
		assertMetaSuffix('TotalDamage', '<const>72.48</const> <scalead>+ 84.56% bonus %i:scalead%</scalead> <scaleap>+ 72.48%%i:scaleap%</scaleap>', sivirQ);

		const ashe = await setupDamageSource(fixture, 'Ashe');
		const ashePassive = extendedChampionAbilityDescription(ashe, 'tooltip', 'passive');
		assertMetaSuffix('DamageBonus', '<const>100</const> <scalecrit>+ 100%</scalecrit>%i:scalecrit%', ashePassive);
		ashe.addItem(ITEMS_BY_NAME.infinityEdge);
		const ashePassiveIE = extendedChampionAbilityDescription(ashe, 'tooltip', 'passive');
		assertMetaSuffix('DamageBonus', '<const>100</const> <scalecrit>+ 130%</scalecrit>%i:scalecrit%', ashePassiveIE);

		const jhin = await setupDamageSource(fixture, 'Jhin');
		const jhinPassive = extendedChampionAbilityDescription(jhin, 'tooltip', 'passive');
		assertMetaSuffix('TotalADPercent', '<scalelevel>4% - 44%%i:scalelevel%</scalelevel> <scalecrit>+ 35%%i:scalecrit%</scalecrit> <attackspeed>+ 30% bonus %i:scaleas%</attackspeed>', jhinPassive);

		const senna = await setupDamageSource(fixture, 'Senna');
		const sennaPassive = extendedChampionAbilityDescription(senna, 'tooltip', 'r');
		assertMetaSuffix('TotalShield', "<const>120</const> <scaleap>+ 50%%i:scaleap%</scaleap> <font color='#0bf7de'>+ 150%%i:sennaScalingIcon%</font>", sennaPassive);
	});
});

test('case-insensitive meta and uninteresting lookups', () => {
	const itemResult = itemVariableValue('TestValue', {
		item: { id: '0', name: 'Synthetic', dataValues: { TestValue: 5 } } as any,
		dynamicVariables: {
			meta: { testvalue: { displayedName: 'Renamed' } },
			uninteresting: ['testvalue'],
		},
	});
	assert.strictEqual(itemResult.meta?.displayedName, 'Renamed');
	assert.strictEqual(itemResult.isDynamic, true);
	assert.strictEqual(itemResult.isUninteresting, true);

	const otherVariant = {
		objectName: 'TestOtherSpell',
		dataValues: { CrossVar: [0, 3] },
	} as any;
	const baseVariant = {
		objectName: 'TestMainSpell',
		dataValues: { DirectVar: [0, 7] },
	} as any;
	const champResult = championAbilityVariableValue('directvar', {
		abilityKey: 'q',
		abilityVariant: baseVariant,
		dynamicVariables: {
			meta: { DirectVar: { displayedName: 'DirectRenamed' } },
			uninteresting: ['DirectVar'],
		},
	});
	assert.strictEqual(champResult.meta?.displayedName, 'DirectRenamed');
	assert.strictEqual(champResult.isUninteresting, true);

	const crossResult = championAbilityVariableValue('spell.TestOtherSpell:crossvar', {
		abilityKey: 'q',
		abilityVariant: baseVariant,
		allAbilitiesVariants: [
			[baseVariant, 'q', 0],
			[otherVariant, 'r', 0],
		],
		dynamicVariables: {
			meta: { 'TestOtherSpell:CrossVar': { displayedName: 'CrossRenamed' } },
			uninteresting: ['TestOtherSpell:CrossVar'],
		},
	});
	assert.strictEqual(crossResult.meta?.displayedName, 'CrossRenamed');
	assert.strictEqual(crossResult.isUninteresting, true);
});

test('defineVariables staticKnown merging, defaults, and mutation safety', () => {
	const staticOnly = defineVariables({
		staticKnown: {
			Empty: [],
			Constant: [42],
			lolcalcChampRange: [0.1, 0.08],
		},
	});
	assert.deepStrictEqual(Object.keys(staticOnly.known ?? {}), ['Empty', 'Constant', 'lolcalcChampRange']);
	assert.deepStrictEqual(specificKnownVariables(staticOnly)?.values, {
		Empty: { value: 0 },
		Constant: { value: 42 },
		lolcalcChampRange: { value: [0.1, 0.08] },
	});

	const dummySource = {} as DamageSource;
	const firstStatic = calculateDynamicVariables(dummySource, undefined, staticOnly);
	assert.deepStrictEqual(firstStatic?.values, {
		Empty: { value: 0 },
		Constant: { value: 42 },
		lolcalcChampRange: { value: [0.1, 0.08] },
	});

	/* mutating returned entries or arrays must not corrupt subsequent calls */
	(firstStatic!.values!.Constant as any).value = 999;
	((firstStatic!.values!.lolcalcChampRange as any).value as number[])[0] = 999;

	const secondStatic = calculateDynamicVariables(dummySource, undefined, staticOnly);
	assert.deepStrictEqual(secondStatic?.values, {
		Empty: { value: 0 },
		Constant: { value: 42 },
		lolcalcChampRange: { value: [0.1, 0.08] },
	});

	const combined = defineVariables({
		staticKnown: { StaticVal: [7], Overridden: [1] },
		known: { DynamicVal: [] },
		calculate() {
			return {
				DynamicVal: { value: 12 },
			};
		},
	});
	assert.deepStrictEqual(Object.keys(combined.known ?? {}), ['StaticVal', 'Overridden', 'DynamicVal']);
	assert.deepStrictEqual(calculateDynamicVariables(dummySource, undefined, combined)?.values, {
		StaticVal: { value: 7 },
		Overridden: { value: 1 },
		DynamicVal: { value: 12 },
	});
});

test('defineVariables meta VariableType shorthand and primitive calculate() returns', () => {
	const config = defineVariables({
		known: {
			Zero: [],
			CustomNum: [],
			Label: [],
		},
		calculate() {
			return {
				Zero: 0,
				CustomNum: 42,
				Label: 'ok',
			};
		},
		meta: {
			Zero: VariableType.true,
			CustomNum: { isCustom: true, type: VariableType.magic },
		},
	});
	assert.deepStrictEqual(config.meta, {
		Zero: { type: VariableType.true },
		CustomNum: { isCustom: true, type: VariableType.magic },
	});

	const dummySource = {} as DamageSource;
	const dynamic = calculateDynamicVariables(dummySource, undefined, config)!;
	assert.deepStrictEqual(dynamic.values, {
		Zero: 0,
		CustomNum: 42,
		Label: 'ok',
	});

	const runeZero = runeVariableValue('Zero', { rune: { id: 0, icon: '' }, dynamicVariables: dynamic });
	assert.strictEqual(runeZero.value, 0);
	assert.strictEqual(runeZero.isDynamic, true);
	assert.deepStrictEqual(runeZero.meta, { type: VariableType.true });

	const itemRes = replaceGameVariables('@Zero@ @Label@', 'item', { item: ITEMS_BY_NAME.longSword, dynamicVariables: dynamic });
	assert.strictEqual(itemRes.replaced, '0 ok');
	assert.strictEqual(itemRes.variables.get('Zero')?.value, 0);
	assert.strictEqual(itemRes.variables.get('CustomNum')?.value, 42);

	const strRes = replaceStringtableVariables('{{ test_@Zero@ }}', { test_0: 'zero-entry' }, dynamic);
	assert.strictEqual(strRes.replaced, 'zero-entry');
});

function assertMetaSuffix(variableName: string, expected: string, replaceResult: IReplaceGameVariablesRV) {
	return assert.strictEqual(replaceResult.variables.get(variableName)?.metaSuffix, ` = (${expected})`, variableName);
}

function extendedChampionAbilityDescription(damageSource: DamageSource, tooltipKey: 'tooltip' | 'tooltipExtended', abilityKey: IChampionAbilityKey, abilityVariant = 0): IReplaceGameVariablesRV {
	const stringtabled = replaceStringtableVariables(damageSource.champion.value!.abilities[abilityKey].variants[abilityVariant]![tooltipKey]!, damageSource.champion.value!.stringtable);
	return replaceGameVariables(
		stringtabled.replaced,
		'championAbility',
		{
			abilityKey,
			abilityVariant: damageSource.champion.value!.abilities[abilityKey].variants[abilityVariant]!,
			damageSource,
		},
		undefined,
		{ isExtended: true },
	);
}
