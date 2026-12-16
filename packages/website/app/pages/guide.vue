<script setup lang="ts">
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { linkedFormattedItemImage, linkedFormattedChampionImage, simpleFormattingGameAbilityImage, formatImageHtml } from '@lolcalc/core/misc';
import type { IGameImageData } from '@lolcalc/core/misc';
import { STAT_ICON } from '@lolcalc/data/index';
import { AbilityType } from '@lolcalc/shared/index';
import { resetTutorialStep } from '~/utils/tutorial';

const { resultColumns } = useCalculatorState();
const { saveState } = useManageCalculatorState();
useHashTargetHighlighting();

function resetTutorial(event: MouseEvent) {
	const button = event.currentTarget as HTMLElement;
	if (button.hasAttribute('data-clicked')) {
		button.removeAttribute('data-clicked');
	} else {
		button.setAttribute('data-clicked', '');
		button.addEventListener('mouseleave', clearResetTutorialButton);
		button.addEventListener('blur', clearResetTutorialButton);
		resetTutorialStep('all');
	}
}

function clearResetTutorialButton(event: Event) {
	const button = event.currentTarget as HTMLElement;
	button.removeEventListener('mouseleave', clearResetTutorialButton);
	button.removeEventListener('blur', clearResetTutorialButton);
	button.removeAttribute('data-clicked');
}

const definitions = {
	configElSource: useSimpleDescription(
		'ui-config-el-source',
		`Some effects in the <i>effects dialog</i> let you configure their source. For example, ${linkedFormattedChampionImage('Ashe', "Ashe's")} passive effect - ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Ashe', 'passive', 0))}<b>Frost Shot</b> scales with her <scalelevel>%i:${STAT_ICON.level}%level</scalelevel>. You can select an Ashe you've configured and the effect will be applied as if it was from her (using her configured level).`,
	),
	configElSnapshot: useSimpleDescription(
		'ui-config-el-snapshot',
		`Other effects scale with a value that <strong>lolcalc</strong> cannot deterministically calculate. These let you snapshot what they scale off of and <u>must be manually refreshed</u> when its <i>source</i> changes. For example, ${linkedFormattedChampionImage('Nami', "Nami's")} passive effect - ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Nami', 'passive', 0))}<b>Surging Tides</b> scales with her <scaleap>%i:${STAT_ICON.abilityPower}%ability power</scaleap>. When the effect's <i>source</i> is selected, its current <scaleap>AP</scaleap> will be saved and the effect will be calculated using it. If at any point the <scaleap>AP</scaleap> changes, it must be manually refreshed using the <span class="pretend-ui-btn" title="refresh"><span>refresh</span><span class="icon i-ph:arrow-clockwise-bold" aria-hidden="true"></span></span> button in the top right corner. Hovering (or long pressing if using a touch device) the buttons shows the underlying values currently used by the effect.`,
	),
	results: {
		stats: useSimpleDescription(
			'ui-custom-result-sections-stats',
			`Stats of the <i>column source/target</i>. Most of them can be found in the <i>scoreboard item's</i> stats panel, but here you can compare them side by side and, for the <i>target</i>, under the effects of the <i>source</i>. Additionally there are some additional ones, like <b>${formatImageHtml(STAT_ICON.GP10 as IGameImageData)}Inventory Value</b> at the top and <b>${formatImageHtml(STAT_ICON.slowResist as IGameImageData)}Slow Resist</b> and various %i:${STAT_ICON.abilityHaste}%hastes (ultimate, basic ability, etc.) at the bottom.`,
		),
		basicAttack: useSimpleDescription(
			'ui-custom-result-sections-basic-attack',
			`Total damage of the champion's basic attack, including any passives and <onhit>%i:${STAT_ICON.OnHit}%On-Hit</onhit> effects. List of the abilities that are factored into calculations (currently working on implementing the rest of them) can be found in its tooltip, shown when you hover (or long press on touch device) the section's title.`,
		),
		attackTotalDoubleCounting: useSimpleDescription(
			'ui-basic-attack-double-counting',
			`The values shown in them already include some of the variables you could independently sum. For example, if you add to <b>custom total</b> ${linkedFormattedItemImage('witsEnd', "Wit's End's")} <span class="code-like">OnHitDamage</span> and <b>basic attack's</b> total, the <b>Wit's End's</b> damage will be counted twice in the <b>custom total's</b> total row.`,
		),
		averageSetting: useSimpleDescription(
			'ui-basic-attack-average-setting',
			`The <b>"average"</b> basic attack settings is basically: if you have 25% crit chance, your <i>average</i> auto attack damage is 75% normal strike damage and 25% crit strike damage. With 100 <scalead>%i:${STAT_ICON.attackDamage}%AD</scalead> it would be <span class="code-like">100 * 0.75 + 200 * 0.25 = 125</span>. This does not factory the in-game [crit pity system](https://wiki.leagueoflegends.com/en-us/Critical_strike#Algorithm).`,
		),
		customValueBriar: useSimpleDescription(
			'ui-custom-value-briar',
			`Lets you add arbitrary values to be calculated for the <i>column's source</i>. For example, you could check how much <healing>healing</healing> a ${linkedFormattedItemImage('mikaelsBlessing')} from one champion will give another that has ${linkedFormattedItemImage('spiritVisage')} or ${linkedFormattedItemImage('immortalPath')}.`,
		),
		customValueTypeForUnimplementedVar: useSimpleDescription(
			'ui-custom-value-type-for-unimplemented-var',
			`Since at the moment not all champions' abilities are implemented, you could also use it to check a damage value that's not properly assigned a type yet. The ability tooltips in most cases already show the proper calculated damage, but the variables may not be assigned a proper type by <strong>lolcalc</strong> yet.`,
		),
		customValueFizzE: useSimpleDescription(
			'ui-custom-value-fizz-e',
			`In the screenshot below, ${linkedFormattedChampionImage('Fizz', "Fizz's")} E - [${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Fizz', 'e', 0))}Playful Trickster's](https://wiki.leagueoflegends.com/en-us/Fizz#Playful) <var>EDamage</var> is not assigned as <magicdamage>magic damage</magicdamage> (internally in <strong>lolcalc</strong>). The <b>custom value</b> section has a <magicdamage>magic damage</magicdamage> row with a value equal to the damage Fizz's E deals. The number shown in the custom value <magicdamage>magic damage</magicdamage> row, is increased by ${linkedFormattedChampionImage('Fizz', "Fizz's")} ${linkedFormattedItemImage('shadowflame', "Shadowflame's")} [Cinderbloom](https://wiki.leagueoflegends.com/en-us/Named_item_effect#Cinderbloom) and reduced by ${linkedFormattedChampionImage('Galio', "Galio's")} <scalemr>magic resist</scalemr>.`,
		),
	},
};

const tutorialExternalEffect = {
	selectEffect: useSimpleDescription(
		'tutorial-apply-effect-select-effect',
		`Either search for or find ${linkedFormattedItemImage('frozenHeart', "Frozen Heart's")} passive effect - <b>Winter's Caress</b>. Check to apply it, then find ${linkedFormattedItemImage('blackCleaver', "Black Cleaver's")} <b>Carve</b> and set a non-0 number of stacks. Close the dialog and the applied effects' icons will appear above the stats panel.`,
	),
	modifiedStatsVisible: useSimpleDescription(
		'tutorial-external-effect',
		`At this point, the champion's modified <attackspeed>%i:${STAT_ICON.attackSpeed}%attack speed</attackspeed> and <scalearmor>%i:${STAT_ICON.armor}%armor</scalearmor> should already be visible. If you're not sure, toggle the effects on and off or adjust their strength (like number of <b>Carve</b> stacks) and watch for changes. You could also make a copy of the champion you are working with without any effects and put it on the other side of the <i>scoreboard</i> for easier comparison.`,
	),
	extraExample: useSimpleDescription(
		'tutorial-external-effect-extra-example',
		`For example, if you give a champion ${linkedFormattedChampionImage('Ornn', "Ornn's")} passive effect - ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Ornn', 'passive', 0))}<b>Masterwork item slot</b> and set the value to <span class="code-like">1</span>, but then make the champion ${linkedFormattedChampionImage('Ornn')} themselves, changing the slot on his dedicated <i>config element</i> will override the one set from the external effect. If the result values don't look right, make sure no unwanted effect is being applied.`,
	),
};

const tutorialApplyOnTarget = {
	info: useSimpleDescription(
		'tutorial-apply-on-target-info',
		`Some items, like ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")}, can apply effects to every <i>target</i>. These effects are then applied to the values shown in the <i>results</i>. While the results allow you to toggle between displaying values for <i>source</i> or <i>target</i>, it's important to note that`,
	),
	example: useSimpleDescription(
		'tutorial-apply-on-target-example',
		`For example, both ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")} and ${linkedFormattedItemImage('frozenHeart', 'Frozen Heart')} allow for applying their effect to the target. If you were to:`,
	),
	source: useSimpleDescription(
		'tutorial-apply-on-target-source',
		`Configure a <i>damage source</i> with any champion and ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")}, then check the <b>"apply Serpent's Venom on target"</b>.`,
	),
	target: useSimpleDescription(
		'tutorial-apply-on-target-target',
		`Configure a <i>damage target</i> with ${linkedFormattedItemImage('frozenHeart', 'Frozen Heart')} and ${linkedFormattedItemImage('steraksGage', "Sterak's Gage")} (to later see the reduced shield value), then check its <b>"apply Winter's Caress on target"</b>.`,
	),
	columns: useSimpleDescription(
		'tutorial-apply-on-target-columns',
		`In the <i>results table</i>, make sure the <i>results table column</i> has the <i>source</i> set to the one with ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")}, and the <i>target</i> set to the one with ${linkedFormattedItemImage('frozenHeart', 'Frozen Heart')} and ${linkedFormattedItemImage('steraksGage', "Sterak's Gage")}. Additionally, add a second column and set <u>only its target</u> to the same one the first column has.`,
	),
	addSection: useSimpleDescription('tutorial-apply-on-target-add-section', `Use the <i>new section select</i> to add ${linkedFormattedItemImage('steraksGage', "Sterak's Gage")}.`),
	sourceResults: useSimpleDescription(
		'tutorial-apply-on-target-source-results',
		`While the <i>flip results</i> is <u>unchecked</u>, the <span class="code-like">ShieldSize</span> variable's value in the first column will be <span class="code-like">n/a</span>, as the results are being shown for the <i>damage source</i>, which only has ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")}. In the second column, the value will be <span class="code-like">-</span> as it has no <i>source</i> set.`,
	),
	flippedResults: useSimpleDescription(
		'tutorial-apply-on-target-flipped-results',
		`<u>Check</u> the <i>flip results</i> in the top left corner. The value of <span class="code-like">ShieldSize</span> in the first column with ${linkedFormattedItemImage('serpentsFang', "Serpent's Fang")} will be smaller than the one in the second. The first column has a <i>source</i> actively applying <b>Serpent's Venom</b>, the second is the original, unmodified <b>Lifeline</b> shield.`,
	),
	stats: useSimpleDescription(
		'tutorial-apply-on-target-stats',
		`Finally, <u>uncheck</u> the <i>flip results</i> checkbox, then add the <strong>stats</strong> <i>results section</i>. Find the <b>Attack Speed</b> row. The value it shows is the same one the <i>stats panel</i> of the configured <i>damage source</i> has, even though the <i>target</i> has ${linkedFormattedItemImage('frozenHeart', "Frozen Heart's")} passive checked to apply.`,
	),
};

const rellTutorialImg = {
	rell: linkedFormattedChampionImage('Rell'),
	rells: linkedFormattedChampionImage('Rell', "Rell's"),
	rammus: linkedFormattedChampionImage('Rammus'),
	rammuss: linkedFormattedChampionImage('Rammus', "Rammus'"),
	rellP: simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Rell', 'passive', 0)),
	rammusW: simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Rammus', 'w', 0)),
};

const tutorialRellPassive = {
	intro: useSimpleDescription(
		'tutorial-rell-passive-intro',
		`In game, ${rellTutorialImg.rells} passive - ${rellTutorialImg.rellP}<b>Break the Mold</b>, <u>snapshots the target's resists at the moment of first application</u>. From this point, the snapshot values are used to calculate how much <scalearmor>%i:${STAT_ICON.armor}%armor</scalearmor> and <scalemr>%i:${STAT_ICON.magicResist}%magic resist</scalemr> ${rellTutorialImg.rell} Rell steals from her target and gains herself.`,
	),
	tutorialDescription: useSimpleDescription(
		'tutorial-rell-passive-simple-description',
		`This guide shows how to check how much resists ${rellTutorialImg.rell} steals from ${linkedFormattedChampionImage('Rammus')} if she hits him <u>before</u> he uses his ${rellTutorialImg.rammusW}<b>W</b>, <b>Defensive Ball Curl</b>, vs <u>after</u>:`,
	),
	configureRellRammus: useSimpleDescription(
		'tutorial-rell-passive-configure-rell-rammus',
		`Add to your configuration a ${rellTutorialImg.rell} <i>damage source</i> and a ${rellTutorialImg.rammus} <i>target</i>. For ${rellTutorialImg.rell}, keep her level 1 and set her passive's, ${rellTutorialImg.rellP}<b>Break the Mold</b>, <i>stacks on target</i> to 5. For ${rellTutorialImg.rammus}, set his level to 18, his ${rellTutorialImg.rammusW}<b>W</b> rank to 5, then buy some resist items so that the differences in resists will be more noticeable.`,
	),
	addResultSections: useSimpleDescription(
		'tutorial-rell-passive-add-result-sections',
		`In the <i>results table</i> add: the custom <i>stats section</i>, ${rellTutorialImg.rells} ${rellTutorialImg.rellP}<b>Break the Mold</b> and <b>Break the Mold <u>effect</u></b>.`,
	),
	initResults: useSimpleDescription(
		'tutorial-rell-passive-init-results',
		`In the ${rellTutorialImg.rellP}<b>Rell P - Break the Mold</b> section, the <var>StolenArmor</var> and <var>StolenMagicResist</var> rows show how much resists she is stealing from the target ${rellTutorialImg.rammus}. Furthermore, by comparing ${rellTutorialImg.rells} <scalearmor>armor</scalearmor> and <scalemr>magic resist</scalemr> values in the <i>stats section</i> section with those in her <i>stats panel</i>, you can see she gains exactly the amount stolen. The <i>effect's section rows</i> show <span class="code-like">n/a</span>, as the results are for ${rellTutorialImg.rell} and she is not being affected by her own passive's effect.`,
	),
	resultsTipRellOnlyCol: useSimpleDescription(
		'tutorial-rell-passive-results-tip-rell-only-col',
		`To make comparison with the base ${rellTutorialImg.rell} easier, add a second <i>column</i> and set only its <i>source</i> to ${rellTutorialImg.rell}. This lets you compare the base stats to the modified ones right there, next to each other.`,
	),
	initFlip: useSimpleDescription(
		'tutorial-rell-passive-init-flip',
		`To see the ${rellTutorialImg.rammus} stats at this point, with his resists stolen, check the <i>flip target vs source</i> checkbox. Additionally, to have the numbers we will be comparing closer together, move the ${rellTutorialImg.rellP}<b>Break the Mold</b> <i>ability section</i> to the top using the <span title="move up" class="pretend-ui-btn"><span>move up</span><span class="icon i-ph:arrow-up" aria-hidden="true"></span></span> button. It should be first, with its <i>effect's section</i> being second.`,
	),
	flippedInitDescription: useSimpleDescription(
		'tutorial-rell-flipped-init-description',
		`The <i>effect's section</i> now shows the same stolen resist values the <i>ability section rows</i> did. The <b>stats section</b> is now showing ${rellTutorialImg.rammuss} stats. His <scalearmor>armor</scalearmor> and <scalemr>magic resist</scalemr> <i>rows'</i> values are reduced by the amounts stolen (and his <scalead>AD</scalead> is reduced).`,
	),
	duplicateRammus: useSimpleDescription(
		'tutorial-rell-rammus-duplicated',
		`Uncheck the <i>flip target vs source</i>, then scroll back up to the <i>scoreboard</i>. Duplicate the ${rellTutorialImg.rammus} using the <span title="duplicate" class="pretend-ui-btn"><span>duplicate</span><span class="icon i-ph:copy" aria-hidden="true"></span></span> button.`,
	),
	emptyRellEffectToFirst: useSimpleDescription(
		'tutorial-rell-empty-rell-effect-to-first',
		`Open the <u>first</u> ${rellTutorialImg.rammuss} <i>effects dialog</i>, then find and add ${rellTutorialImg.rells} ${rellTutorialImg.rellP}<b>Break the Mold</b> effect. Add it either with the <span title="refresh" class="pretend-ui-btn"><span>refresh</span><span class="icon i-ph:arrow-clockwise-bold" aria-hidden="true"></span></span> button, or by changing its value. Once its at the top of the dialog, <b>set its value to 0</b>. Again, the effect should be, without any stacks, <i>added</i> to the first ${rellTutorialImg.rammus}.`,
	),
	emptyEffectExplanation: useSimpleDescription(
		'tutorial-rell-empty-effect-explanation',
		`This part is a bit unintuitive, but as mentioned in the <NuxtLink to="#config-element">config element's UI guide</NuxtLink>, some effects <b>snapshot the values at the moment of application</b>. ${rellTutorialImg.rells} ${rellTutorialImg.rellP}<b>Break the Mold</b> is one of them. When you add that effect to a <i>target</i>, the <i>source</i> ${rellTutorialImg.rell} will use the stats it has snapshot when calculating the stolen resists. You can see the snapshot values when you hover (or long press if using a touch device) over the <span title="refresh" class="pretend-ui-btn"><span>refresh</span><span class="icon i-ph:arrow-clockwise-bold" aria-hidden="true"></span></span> button.`,
	),
	configure2ndCol: useSimpleDescription(
		'tutorial-rell-configure-2nd-col',
		`Go down to the <i>results table</i> and configure a second <i>result column</i>. Set its <i>source</i> to ${rellTutorialImg.rell} and its target to <u>the second</u> ${rellTutorialImg.rammus}. The values in both columns should be the same.`,
	),
	toggleRammusW: useSimpleDescription(
		'tutorial-rell-toggle-rammus-w',
		`Finally, in the <i>scoreboard</i>, toggle either ${rellTutorialImg.rammuss} ${rellTutorialImg.rammusW}<b>[W] apply Defensive Curl</b> and watch the changes in result values. If you <i>flip the results</i> again (so that they are checked), you can see the <i>effect's section</i> stolen resists and the ${rellTutorialImg.rammuss} stats changing next to each other.`,
	),
	firstRammusToggleExplanation: useSimpleDescription(
		'tutorial-rell-first-rammus-toggle-explanation',
		`Applying the first ${rellTutorialImg.rammuss} <b>W</b> (image above, he is the one whos resists ${rellTutorialImg.rell} has snapshot <u>before</u> he uses W):`,
	),
	firstToggleList: useSimpleDescription(
		'tutorial-rell-first-toggle-list',
		`<li class="game-description"><span class="cmp">lowers</span> the ${rellTutorialImg.rellP}<b>Rell P - Break the Mold</b> <i>ability section's</i> <var>OnHitDamage</var> row's value because the ${rellTutorialImg.rammus} gains more resists.</li>
<li class="game-description"><span class="cmp">doesn't change</span> the <var>StolenArmor</var> and <var>StolenMagicResist</var> rows in both the <i>ability</i> and <i>effect sections</i>. This ${rellTutorialImg.rammus} has his resists snapshot with pre-W values. To update them later on, you must open the <i>effects dialog</i> and use the <span title="refresh" class="pretend-ui-btn"><span>refresh</span><span class="icon i-ph:arrow-clockwise-bold" aria-hidden="true"></span></span> button.</li>
<li class="game-description"><span class="cmp">doesn't change</span> ${rellTutorialImg.rells} resists. The steal base is snapshot and must be manually refreshed when necessary.</li>
<li class="game-description">changes ${rellTutorialImg.rammuss} resists by a <span class="cmp">normal amount</span>. Make sure the results are <i>flipped</i> to see the stats change as you toggle the W.</li>`,
	),
	secondRammusToggleExplanation: useSimpleDescription(
		'tutorial-rell-second-rammus-toggle-explanation',
		`Applying the second ${rellTutorialImg.rammuss} <b>W</b> (image below, he is the one whos resists ${rellTutorialImg.rell} steals <u>after</u> he uses W):`,
	),
	secondToggleList: useSimpleDescription(
		'tutorial-rell-second-toggle-list',
		`<li class="game-description"><span class="cmp">slightly lowers</span>  the ${rellTutorialImg.rellP}<b>Rell P - Break the Mold</b> <i>ability section's</i> <var>OnHitDamage</var> row's value. The second ${rellTutorialImg.rammus} gains a lot less resists from ${rellTutorialImg.rammusW}<b>Defensive Ball Curl</b>. For him, ${rellTutorialImg.rell} calculates the steal percentage off of his increased <scalearmor>armor</scalearmor> and <scalemr>magic resist</scalemr>.</li>
<li class="game-description"><span class="cmp">changes</span> the <var>StolenArmor</var> and <var>StolenMagicResist</var> in both the <i>ability</i> and <i>effect sections</i>. They are always calculated off of the current ${rellTutorialImg.rammus} resists and when he uses his <b>W</b>, it's as if she attacked him and snapshot those values while it was active.</li>
<li class="game-description"><span class="cmp">increases</span> ${rellTutorialImg.rells} resists. Steal base is dynamic, always using the current value - the same one shown in the second ${rellTutorialImg.rammuss} <i>scoreboard stat panel</i>.</li>
<li class="game-description">changes ${rellTutorialImg.rammuss} resists <span class="cmp">by a smaller value</span> than it does for the first ${rellTutorialImg.rammus}. Make sure the results are <i>flipped</i> to see the stats change as you toggle the W.</li>`,
	),
};

const example = {
	spellCrit: useSimpleDescription(
		'example-shadowflame-ie-randuin',
		`showcasing the interaction between ${linkedFormattedItemImage('shadowflame')}, ${linkedFormattedItemImage('infinityEdge')} and ${linkedFormattedItemImage('randuinsOmen')}`,
	),
	worldsAkali2026: useSimpleDescription(
		'example-2026-worlds-akali',
		`during his costream (<a href="https://youtu.be/TfdHzkOyQ7w?t=25001" target="_blank" rel="noopener noreferrer">VOD</a>), LS asked which 4th item would deal more damage on Akali - ${linkedFormattedItemImage('voidStaff')} (which Chovy chose) or ${linkedFormattedItemImage('rabadon')}. The configuration has champion builds from this moment of the game and 2 ${linkedFormattedChampionImage('Akali')} builds for comparison. <a href="https://gol.gg/game/stats/83725/page-game/" target="_blank" rel="noopener noreferrer">game's gol.gg</a>. <rules>Neither runes nor dragons are set, but none of them should be impactful (no Mountain/Conditioning was in the game)</rules>`,
	),
	ivernWOnHitMults: useSimpleDescription(
		'example-ivern-w-on-hit-mults',
		`basic attack damage with on-hit effects from: ${linkedFormattedItemImage('nashorsTooth')}, ${linkedFormattedItemImage('muramana')} and ${linkedFormattedChampionImage('Ivern', "Ivern's")} ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Ivern', 'w', 0))}<b>Brushmaker</b>; affected by various damage dealt and taken modifiers.`,
	),
	corkiPassive: useSimpleDescription(
		'example-corki-passive',
		`a few builds illustrating ${linkedFormattedChampionImage('Corki', "Corki's")} passive ${simpleFormattingGameAbilityImage(GameAbilityId.build(AbilityType.champion, 'Corki', 'passive', 0))}<b>Hextech Munitions</b> interaction with ${linkedFormattedItemImage('runaan')}, ${linkedFormattedItemImage('trinity')} and ${linkedFormattedItemImage('hexoptics')} vs various damage reduction items on a ${linkedFormattedChampionImage('TargetDummy')}`,
	),
	corkiWorlds2026BlgGeng4Items: useSimpleDescription(
		'example-corki-worlds-2026-blg-geng-4-items',
		`The first ${linkedFormattedChampionImage('Corki')} is the build Ruler went for, the second is a more crit-oriented one I think makes sense. The results <b>custom total section</b> has ${linkedFormattedChampionImage('Corki', "Corki's")} damage variables added.`,
	),
};

const qaItemsScalingWithLevels = useSimpleDescription(
	'qa-items-scaling-with-levels',
	`Some items, like ${linkedFormattedItemImage('solariLocket')}, ${linkedFormattedItemImage('immortalShieldbow')} or ${linkedFormattedItemImage('redemption')}, in their description show their current value and the min/max it goes to depending on the champion level. As of patch 26.17, all of them have been tested to scale up to level 20 (that can be reached with the top lane role quest). If you see something like <span class="code-like">Restore <healing>374 = (<scalelevel>150 - 350</scalelevel>) (ally %i:${STAT_ICON.level}%) Health</healing></span>, while it looks weird, it's normal.`,
);

const applyExternalEffectsStepConfigs = {
	sourceWithEffects: '/?v=1&src=31_1__0___644_270_0000_00000___0___0f*1l0m*2_',
	targetForComparison: '/?v=1&src=31_1__0___644_270_0000_00000___0___0f*1l0m*2_&tgt=31_1__0___644_270_0000_00000___0____',
	effectResultSections: '/?v=1&src=31_1__0___644_270_0000_00000___0___0f*1l0m*2_&tgt=31_1__0___644_270_0000_00000___0____&tblSct=2-0f_1&tblSct=2-0m_1',
};

const applyXOnTargetStepConfigs = {
	serpentSource: '/?v=1&src=799_1_6695_0___650_0_0000_00000____sVenom-1___',
	configuredTarget: '/?v=1&src=799_1_6695_0___630_200_0000_00000___0_sVenom-1___&tgt=_1_3110-3053_0___400_400_0000_00000____wCaress-1___',
	configuredColumns: '/?v=1&src=799_1_6695_0___630_200_0000_00000___0_sVenom-1___&tgt=_1_3110-3053_0___400_400_0000_00000____wCaress-1___&tblCol=0-0&tblCol=-0',
	addedSterakSection: '/?v=1&src=799_1_6695_0___630_200_0000_00000___0_sVenom-1___&tgt=_1_3110-3053_0___400_400_0000_00000____wCaress-1___&tblCol=0-0&tblCol=-0&tblSct=1-3053_1',
	resultsFlipped: '/?v=1&src=799_1_6695_0___630_200_0000_00000___0_sVenom-1___&tgt=_1_3110-3053_0___400_400_0000_00000____wCaress-1___&flpTbl=&tblCol=0-0&tblCol=-0&tblSct=1-3053_1',
	sourceStatsAttackSpeed: '/?v=1&src=799_1_6695_0___630_200_0000_00000___0_sVenom-1___&tgt=_1_3110-3053_0___400_400_0000_00000____wCaress-1___&tblSct=a-stats_1',
};

const rellPassiveStepConfigs = {
	rellRammusConfigured: '/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____',
	resultSectionsAdded: '/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tblSct=2-0G_&tblSct=0-526-0-0_&tblSct=a-stats_',
	tipRellOnlyCol: '/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tblCol=0-0&tblCol=0-&tblSct=2-0G_1&tblSct=0-526-0-0_1&tblSct=a-stats_1',
	initFlipped: '/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&flpTbl=&tblCol=0-0&tblCol=-0&tblSct=0-526-0-0_1&tblSct=2-0G_1&tblSct=a-stats_1',
	rammusDuplicated:
		'/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tblCol=0-0&tblCol=0-&tblSct=0-526-0-0_1&tblSct=2-0G_1&tblSct=a-stats_1',
	rellEffectOnFirst:
		'/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0___0G*0*231.5*201.85_&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tblCol=0-0&tblCol=0-&tblSct=0-526-0-0_1&tblSct=2-0G_1&tblSct=a-stats_1',
	secondColConfigured:
		'/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0___0G*0*231.5*201.85_&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0____&tblCol=0-0&tblCol=0-1&tblSct=0-526-0-0_1&tblSct=2-0G_1&tblSct=a-stats_1',
	secondRammusWToggled:
		'/?v=1&src=526_1__0___620_320_0000_00000___5____&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___0___0G*0*231.5*201.85_&tgt=33_18_1057-1057-1057-1031-1031-1031_0___2345_871_0500_00000___1____&flpTbl=&tblCol=0-0&tblCol=0-1&tblSct=0-526-0-0_1&tblSct=2-0G_1&tblSct=a-stats_1',
};

interface IHintStep {
	hintText: string;
	hintHtml?: string;
	buttonText: string;
}

const hintStepDeletedColumn: IHintStep = {
	hintText: 'Done.',
	buttonText: 'thanks. I wish there was a video tutorial',
};

const hintStepSingleColumn: IHintStep = {
	hintText: 'You only have 1 column. Come back with more.',
	buttonText: 'alright. I wish there was a video tutorial',
};

const baseHintSteps: readonly [IHintStep, ...IHintStep[]] = [
	{ hintText: "It's a puzzle.", buttonText: 'hint' },
	{ hintText: 'Only the last column can be deleted.', buttonText: "that doesn't help me" },
	{ hintText: 'Move the column you want to delete out of the last spot.', buttonText: 'huh?' },
	{ hintText: 'A different, filled, column must be in the last spot.', buttonText: 'then what?' },
	{
		hintText: 'Using the remove button, you can remove it (the column that was last).',
		hintHtml: 'Using the <span class="pretend-ui-btn" title="remove"><span>remove</span><span class="icon i-ph:trash" aria-hidden="true"></span></span> button, you can remove it (the column that was last).',
		buttonText: "can't you just do it for me?",
	},
];

const LAST_HINT_MEDIA_ALT = 'Tutorial showing how to move the last results column out of the last spot and remove it';
const RESET_HINT_BUTTON_TEXT = "wow, sick cursor. I still don't get it though";

const hintIndex = ref(0);
const didDeleteLastColumn = ref(false);
const hintLiveAnnouncement = ref('');
const hintSteps = computed<readonly [IHintStep, ...IHintStep[]]>(() => [...baseHintSteps, didDeleteLastColumn.value ? hintStepDeletedColumn : hintStepSingleColumn]);
const isOnLastHint = computed(() => hintIndex.value === hintSteps.value.length);
const shownHintCount = computed(() => Math.min(hintIndex.value + 1, hintSteps.value.length));
const shownHintTexts = computed(() => hintSteps.value.slice(0, shownHintCount.value));

const hintAnswerEl = useTemplateRef('hintAnswer');

function nextHint() {
	if (isOnLastHint.value) {
		hintIndex.value = 0;
		hintLiveAnnouncement.value = `Hints reset. ${baseHintSteps[0].hintText}`;
		const firstHintEl = hintAnswerEl.value?.querySelector<HTMLElement>('p > span');
		if (firstHintEl) {
			firstHintEl.classList.remove('highlight-el');
			void firstHintEl.offsetWidth;
			firstHintEl.classList.add('highlight-el');
			firstHintEl.scrollIntoView({ block: 'center' });
			firstHintEl.addEventListener('animationend', () => firstHintEl.classList.remove('highlight-el'), { once: true });
		}
		return;
	}

	hintIndex.value += 1;
	if (hintIndex.value === baseHintSteps.length) {
		if (resultColumns.length > 1) {
			resultColumns.splice(resultColumns.length - 1, 1);
			saveState();
			didDeleteLastColumn.value = true;
		} else {
			didDeleteLastColumn.value = false;
		}
	}

	hintLiveAnnouncement.value = hintSteps.value[hintIndex.value]?.hintText ?? LAST_HINT_MEDIA_ALT;
}
</script>

<template>
	<main id="guide">
		<h1>guide</h1>
		<p>
			Instructions on how to use it, for info about what it is, check the <NuxtLink to="/about">about page</NuxtLink>. I recommend using <strong>lolcalc</strong> on PC. I tried to make it usable on small screens, but it's really hard to fit
			everything.
		</p>

		<TextPageToc>
			<li><NuxtLink to="#qol-tips">qol tips</NuxtLink></li>
			<li>
				<NuxtLink to="#ui-guide">UI guide</NuxtLink>
				<ul>
					<li><NuxtLink to="#configuration-scoreboard">configuration scoreboard</NuxtLink></li>
					<li><NuxtLink to="#scoreboard-item">scoreboard item</NuxtLink></li>
					<li><NuxtLink to="#config-element">config element</NuxtLink></li>
					<li><NuxtLink to="#guide-results">results table</NuxtLink></li>
					<li><NuxtLink to="#custom-result-sections">custom result sections</NuxtLink></li>
					<li><NuxtLink to="#game-dialogs">champ select, item shop, runes</NuxtLink></li>
					<li><NuxtLink to="#effects-dialog">effects dialog</NuxtLink></li>
				</ul>
			</li>
			<li>
				<NuxtLink to="#tutorials">tutorials</NuxtLink>
				<ul>
					<li><NuxtLink to="#apply-external-effect">apply external effects</NuxtLink></li>
					<li><NuxtLink to="#apply-x-on-target">apply X on target, flip results</NuxtLink></li>
					<li><NuxtLink to="#rell-passive">Rell passive, snapshotting stats</NuxtLink></li>
				</ul>
			</li>
			<li><NuxtLink to="#example-configurations">example configurations</NuxtLink></li>
			<li>
				<NuxtLink to="#q-a">q&a</NuxtLink>
				<ul>
					<li><NuxtLink to="#saving-configurations">saving multiple configurations</NuxtLink></li>
					<li><NuxtLink to="#missing-ability-slows">missing ability slows</NuxtLink></li>
					<li><NuxtLink to="#ability-levels">Azir/Zeri/Xayah ability levels</NuxtLink></li>
					<li><NuxtLink to="#delete-last-column">deleting last results column</NuxtLink></li>
					<li><NuxtLink to="#stun-slow-in-results">stun/slow values in the results</NuxtLink></li>
					<li><NuxtLink to="#item-level-scaling">items scaling with levels</NuxtLink></li>
				</ul>
			</li>
		</TextPageToc>

		<TextPageHeading id="qol-tips" text="qol tips" />
		<ul>
			<li>pin a tooltip by pressing [<kbd>K</kbd>] when it's visible.</li>
			<li><i>scoreboard items</i> can be expanded/collapsed by double clicking the background. The same works for the <i>result sections</i> but you need to click on their header row.</li>
			<li class="game-description">
				in/decrement an effect's value from scoreboard by left/right clicking its icon. Holding [<kbd>Ctrl</kbd>] while doing so changes the value by 10 (when possible). Press the mouse wheel to refresh the effect (if it snapshots any
				stats). <rules>The text that's displayed on some effect icons might not always update 1:1 with the value. If uncertain, click more</rules>
			</li>
			<li>drag <i>scoreboard items</i> by their champion images or manipulate buttons (the arrows for moving it). <i>Result sections</i> and <i>columns</i> can be dragged too, but only by their buttons.</li>
			<li>items can be dragged between <i>damage sources</i>.</li>
			<li>hold alt while dragging an item or a <i>scoreboard item</i> to duplicate it when dropped.</li>
			<li>right click an item, dragon stack/soul, role quest or ability levels to clear them.</li>
		</ul>

		<TextPageHeading id="ui-guide" text="UI guide" />
		<p>
			List of the <strong>lolcalc</strong> UI elements with short descriptions. Throughout the website, they will be referred to by the names used here. The next section, <b>tutorials</b>, has more hands-on guides that showcase their usage.
		</p>
		<dl>
			<dt id="configuration-scoreboard">configuration scoreboard <TextPageSectionLink target="configuration-scoreboard" text="configuration scoreboard" /></dt>
			<dd>
				<p>
					The first section of the calculator where you can configure <i>damage sources</i> and <i>damage targets</i>. If you want to change something, do it here. The <i>results</i> (described below) should be thought of as
					<b>"view only"</b> - no changes to champions can be made in them.
				</p>
				<img src="~/assets/guide_image/configuration_scoreboard.webp" width="2520" height="700" loading="lazy" decoding="async" alt="lolcalc's configuration scoreboard" class="content" />
				<p>The <i>scoreboard</i> has an alternative layout that can be switched to with the <b>"mirror layout"</b> checkbox located in its top right corner.</p>
			</dd>
			<dt id="scoreboard-item">scoreboard item (damage source/target) <TextPageSectionLink target="scoreboard-item" text="scoreboard item" /></dt>
			<dd>
				<p>
					The elements inside the <i>scoreboard</i>. They have everything pertaining to a champion - their level, abilities, items, runes, active effects, dragons and the role quest. A whole of champion and everything they can have
					configured might be referred to as a <i>damage source/target</i>.
				</p>
				<img src="~/assets/guide_image/scoreboard_item.webp" width="1813" height="750" loading="lazy" decoding="async" alt="lolcalc's scoreboard item" class="content" />
				<p>Note that the layout shifts considerably on small screens to fit everything.</p>
			</dd>
			<dt id="config-element">
				config element
				<TextPageSectionLink target="config-element" text="config element" />
			</dt>
			<dd>
				<p>
					These appear both in <i>scoreboard items</i> and the <i>effects dialog</i>. If an ability, item or an effect can be configured (and is implemented, beware that most champion abilities are not as of now), a dedicated
					<i>config element</i> will appear at the bottom of a <i>scoreboard item</i>. These could be grouped into 2 categories. Ones that directly affect the <i>source</i> they are on, and ones that affect the <i>target</i> the source will
					be hitting. For the latter, the effects will be visible in the <i>results</i>. Read the <NuxtLink to="#apply-x-on-target">"apply X on target"</NuxtLink> tutorial for more details.
				</p>
				<img src="~/assets/guide_image/config_els.webp" width="1757" height="372" loading="lazy" decoding="async" alt="lolcalc's config elements" class="content" />
				<p v-html="definitions.configElSource.value" class="game-description" />
				<p v-html="definitions.configElSnapshot.value" class="game-description" />
				<img src="~/assets/guide_image/source_config_els.webp" width="2308" height="417" loading="lazy" decoding="async" alt="lolcalc's config elements with source configuration" class="content" />
			</dd>
			<dt id="guide-results">
				results table (results)
				<TextPageSectionLink target="guide-results" text="results table" />
			</dt>
			<dd>
				The table found below the <i>configuration scoreboard</i> where you can see and compare most of the calculated values
				<img src="~/assets/guide_image/results_table.webp" width="2100" height="1050" loading="lazy" decoding="async" alt="lolcalc's results table" class="content" />
				<dl>
					<dt>results table column (results column)</dt>
					<dd>
						The <i>results table</i> lets you add any number of columns. Each one has a <i>damage source</i> and a <i>damage target</i>. The values in the columns are displayed for the respective column's <i>source</i> vs (hitting)
						<i>target</i>
					</dd>
					<dt>results table section (results section)</dt>
					<dd>
						In the table you can compare variables found in a number of thing: <b>items</b>, <b>champion abilities</b>, <b>effects</b> and <b>runes</b> <i>(coming soon)</i>. These can be added by selecting a section in the
						<i>new section select</i> and pressing the <b>"add"</b> button in the top left corner of the table. Additionally there are 4
						<details>
							<summary id="custom-result-sections">
								custom result sections
								<TextPageSectionLink target="custom-result-sections" text="custom result sections" />
							</summary>
							<p>Besides champion ability, item or effect <i>result sections</i>, you can view the following custom ones</p>
							<img src="~/assets/guide_image/custom_sections_select.webp" width="1600" height="864" loading="lazy" decoding="async" alt="lolcalc's results section select with the 4 custom ones highlighted" class="content" />
							<dl>
								<dt>stats</dt>
								<dd>
									<p v-html="definitions.results.stats.value" class="game-description" />
									<img src="~/assets/guide_image/custom_section_stats.webp" width="1600" height="1152" loading="lazy" decoding="async" alt="lolcalc's results custom stats section" class="content" />
								</dd>
								<dt id="custom-section-basic-attack">basic attack</dt>
								<dd>
									<p class="game-description" v-html="definitions.results.basicAttack.value" />
									<img src="~/assets/guide_image/custom_section_basic_attack.webp" width="1600" height="852" loading="lazy" decoding="async" alt="lolcalc's results custom basic attack section" class="content" />
									<p class="alert warning">
										Adding basic attack rows to the next custom section, <b>custom total</b> might not always make sense
										<Icon class="i-ph:warning" />
									</p>
									<p class="game-description" v-html="definitions.results.attackTotalDoubleCounting.value" />
									<img src="~/assets/guide_image/basic_attack_total_double_count.webp" width="1460" height="1136" loading="lazy" decoding="async" alt="lolcalc's results custom basic attack section" class="content" />
									<p class="game-description" v-html="definitions.results.averageSetting.value" />
								</dd>
								<dt>custom total</dt>
								<dd>
									<p>
										Lets you sum any of the other sections' rows. After seeing this section for the first time, a checkbox will appear on the left side of almost all <i>result rows</i>. Checking it will include that row in your custom sum.
									</p>
									<img src="~/assets/guide_image/custom_section_custom_total.webp" width="1724" height="755" loading="lazy" decoding="async" alt="lolcalc's results custom total section" class="content" />
									<p>
										Useful for when you want to see how much total (some would call it <i>potential</i>) damage a champion's rotation deals. It's especially helpful if a champion's abilities have different scalings. One ability can benefit
										more from penetration than it can from a raw stat. Or an ability finds useful a stat that another ability doesn't scale with. The <NuxtLink to="#example-2026-worlds-akali">worlds 2026 Akali example</NuxtLink> makes use
										of it.
									</p>
									<p class="alert info">
										While <strong>lolcalc</strong> does not have a "combo" support (like <span class="code-like">Q + AA + E + R + AA</span>), you might find this <i>custom total</i> to be capable enough. The goal of this tool is to help you
										find and compare builds. If you know that build A has more basic attack DPS, but its spells (summed) deal X less than those of build B, you should be able to make an informed decision on which one suits you better.
										<Icon class="i-ph:info" />
									</p>
								</dd>
								<dt>custom value</dt>
								<dd>
									<p v-html="definitions.results.customValueBriar.value" class="game-description" />
									<img
										src="~/assets/guide_image/custom_section_custom_value.webp"
										width="1815"
										height="1630"
										loading="lazy"
										decoding="async"
										alt="At the top there are 4 lolcalc damage sources. Lulu with Mikael's blessing, then 3 Amumus. First one with no items, second with Immortal Path, third with Spirit Visage. Below that is the results table with a custom value section with an added row. Custom row has 215.29 heal value. That value is shown for the next 4 columns, one for each source (Lulu + 3 Amumus). There is another section below, for Mikael's Blessing, showing the heal Lulu using it on an ally would give. The same 215.29 number that's in the custom row is highlighted and a line pointing from it towards the custom value one is drawn. Back to that custom value row, it shows the biggest heal for the last column with third Amumu (spirit visage one). Each other column's value is red, with a smaller red number comparing it to that largest one. Finally, all of the 3 Amumu columns' heal values are highlighted and a line is drawn between each of them, to the items the respective Amumus hold."
										class="content"
									/>
									<p v-html="definitions.results.customValueTypeForUnimplementedVar.value" class="game-description" />
									<p v-html="definitions.results.customValueFizzE.value" class="game-description" />
									<img
										src="~/assets/guide_image/custom_value_not_implemented_var.webp"
										width="2413"
										height="1270"
										loading="lazy"
										decoding="async"
										alt="At the top a Fizz damage source with Dark Seal and Shadowflame, and a Galio damage target with Doran's Ring and Hollow Radiance. Below is the results table with custom value section and a row 215.85 magic damage. There's 1 more results section, Fizz E - Playful / Trickster. There is a line going from Fizz damage source, to his E ability section 'EDamage' variable's value - 215.85. This value then has a line pointing to the custom row value with the same number, from which there's another line pointing to this 215 magic damage becoming 121.82 for the Fizz vs Galio column. From the other side of that 128.82 number, there's a line pointing to the target Galio's items. Everything but the scoreboard items at the top, the lines and the values they point to is dimmed."
										class="content"
									/>
								</dd>
							</dl>
						</details>
					</dd>
					<dt>flip target vs source (flip results)</dt>
					<dd>
						In the top left corner of the table there's a checkbox saying <b>"flip target vs source"</b>. It can be very useful, but might be a bit unintuitive. Make sure to read the
						<NuxtLink to="#apply-x-on-target">"apply X on target"</NuxtLink> guide that showcases using it.
					</dd>
				</dl>
			</dd>
			<dt id="game-dialogs">
				champ select, item shop, runes dialog
				<TextPageSectionLink target="game-dialogs" text="game dialogs" />
			</dt>
			<dd>
				All of these function roughly the same way their in-game counterparts do, with item tooltips having an additional functionality. For some of them, the following text is visible in the footer:
				<b>"Press [<kbd>Ctrl</kbd>] to switch to Shop/Inventory view"</b>. As the text suggests, in game the tooltips are slightly different based on whether you are hovering them from the scoreboard or your inventory, vs when you look at
				them in the item shop. <strong>lolcalc</strong> lets you swap between them whenever.
				<img src="~/assets/guide_image/item_tooltip_views.webp" width="2564" height="756" loading="lazy" decoding="async" alt="side by side of the 2 views of an item tooltip" class="content" />
			</dd>
			<dt id="effects-dialog">
				effects dialog
				<TextPageSectionLink target="effects-dialog" text="effects dialog" />
			</dt>
			<dd>
				All effects currently implemented in <strong>lolcalc</strong> can be applied in the <i>effects dialog</i>, opened with the <b>"effects"</b> button found next to the <i>stats panel</i>. Inside, you will find
				<i><NuxtLink to="#config-element">config elements</NuxtLink></i> of every effect. Effects that have been configured will be duplicated at the top of the dialog for quicker access
				<img src="~/assets/guide_image/effects_dialog.webp" width="1717" height="775" loading="lazy" decoding="async" alt="lolcalc effects dialog" class="content" />
			</dd>
		</dl>

		<TextPageHeading id="tutorials" text="tutorials" />
		<p>A few step by step guides to doing things in <strong>lolcalc</strong>.</p>
		<details>
			<summary id="apply-external-effect">
				applying external effects
				<TextPageSectionLink target="apply-external-effect" text="apply external effects" />
			</summary>
			<ol>
				<li>Select a champion, then press the <b>"effects"</b> button to open the <i>effects dialog</i>.</li>
				<li>
					<span class="game-description" v-html="tutorialExternalEffect.selectEffect.value" /> <NuxtLink :to="applyExternalEffectsStepConfigs.sourceWithEffects" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_external_effect/source_with_effects.webp"
						width="2365"
						height="562"
						loading="lazy"
						decoding="async"
						alt="the effects dialog with the effects configuration described in the step"
						class="content"
					/>
				</li>
				<li>
					<p><span v-html="tutorialExternalEffect.modifiedStatsVisible.value" class="game-description" /> <NuxtLink :to="applyExternalEffectsStepConfigs.targetForComparison" target="_blank">config</NuxtLink></p>
					<p class="alert info">
						The effects can be quickly (but in limited manner) modified by clicking on their icons above the <i>stat panel</i>. Left click increments the effect's value, right click decrements it. Holding [<kbd>Ctrl</kbd>] while clicking
						changes the value by +/- 10 (if possible).
						<Icon class="i-ph:info" />
					</p>
				</li>
				<li>
					A few effects have their own <i>result sections</i>. If you scroll down to the <i>results table</i>, you should be able to find both <b>Winter's Caress</b> and <b>Carve</b> in the <i>new section select</i>. Add them to see how
					much of their corresponding stats they reduce on your configured champion. <NuxtLink :to="applyExternalEffectsStepConfigs.effectResultSections" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_external_effect/effect_result_sections.webp"
						width="1706"
						height="1034"
						loading="lazy"
						decoding="async"
						alt="the result sections with Winter Caress and Carve effects. Winter Caress shows '0.13' attack speed reduced on the source Cho'Gath. Carve shows 12% shred and '4.56' armor shredded."
						class="content"
					/>
				</li>
			</ol>
			<p class="alert warning">
				An effect set with its dedicated <i>config element</i> will override that same effect applied through the <i>effects dialog</i>, if it's set to a non-empty value.
				<Icon class="i-ph:warning-light" />
			</p>
			<p v-html="tutorialExternalEffect.extraExample.value" class="game-description" />
			<img
				src="~/assets/guide_image/tutorial_external_effect/champion_overrides_external.webp"
				width="1781"
				height="877"
				loading="lazy"
				decoding="async"
				alt="Ornn scoreboard item with his masterwork passive set to slot 2 and an external effect set to 5. His inventory and the config element setting it to 2 are highlighted and there's a line connecting them. The masterwork is on the second slot. The external effect slot 5 is circled with a red border."
				class="content"
			/>
		</details>
		<details>
			<summary id="apply-x-on-target">
				"apply X on target" items or abilities and "flip results"
				<TextPageSectionLink target="apply-x-on-target" text="apply x on target" />
			</summary>
			<p class="game-description" v-html="tutorialApplyOnTarget.info.value" />
			<p class="alert info">
				<strong>applying an effect works only in one direction</strong>. Checking "apply to target" on a <i>scoreboard damage target</i> won't apply that effect onto the source, regardless of if the results are flipped
				<Icon class="i-ph:info" />
			</p>
			<p class="game-description" v-html="tutorialApplyOnTarget.example.value" />
			<ol>
				<li>
					<span class="game-description" v-html="tutorialApplyOnTarget.source.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.serpentSource" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_apply_on_target/source_configured.webp"
						width="1813"
						height="944"
						loading="lazy"
						decoding="async"
						alt="Ambessa damage source with Serpent's Fang. Its config element, 'apply Serpent's Venom on target' is checked."
						class="content"
					/>
				</li>
				<li>
					<span class="game-description" v-html="tutorialApplyOnTarget.target.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.configuredTarget" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_apply_on_target/target_configured.webp"
						width="1813"
						height="944"
						loading="lazy"
						decoding="async"
						alt="damage target without a champion, but with Frozen Heart and Sterak's Gage. Frozen Heart config element has 'apply Winter's Caress on target' checked."
						class="content"
					/>
				</li>
				<li><span class="game-description" v-html="tutorialApplyOnTarget.columns.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.configuredColumns" target="_blank">config</NuxtLink></li>
				<li>
					<span class="game-description" v-html="tutorialApplyOnTarget.addSection.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.addedSterakSection" target="_blank">config</NuxtLink>
					<img src="~/assets/guide_image/tutorial_apply_on_target/results_sterak_section.webp" width="2021" height="701" loading="lazy" decoding="async" alt="the results table with the described configuration" class="content" />
					<p class="game-description" v-html="tutorialApplyOnTarget.sourceResults.value" />
				</li>
				<li>
					<span class="game-description" v-html="tutorialApplyOnTarget.flippedResults.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.resultsFlipped" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_apply_on_target/results_sterak_flipped.webp"
						width="2022"
						height="704"
						loading="lazy"
						decoding="async"
						alt="the results Sterak's Gage section, with the 'flip target vs source' checked. The 'ShieldSize' row is highlighted, showing the 120 shield difference between the target that's affected by source's Serpent's Venom in the first column and the unaffected, full value second column."
						class="content"
					/>
				</li>
				<li>
					<span class="game-description" v-html="tutorialApplyOnTarget.stats.value" /> <NuxtLink :to="applyXOnTargetStepConfigs.sourceStatsAttackSpeed" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_apply_on_target/results_stats_attack_speed.webp"
						width="2205"
						height="731"
						loading="lazy"
						decoding="async"
						alt="results section of the source attack speed with the fragment of source stats panel next to it. Both results and stats panel attack speed is the same and they are highlighted."
						class="content"
					/>
				</li>
			</ol>
			<p>
				Again, this is because <span class="error-margin">applying an effect on target works only in one direction</span>. A <i>source</i> can apply its items' and abilities' effects to every <i>target</i> it's being calculated against.
				<i>Target's</i> "apply X to target" are ignored, even with <i>table results</i> flipped.
			</p>
			<p class="alert info">
				<span id="tutorial-apply-x-takeaway">Think of <i>flip target vs source</i> as a quick look into what the target looks like while being hit by the source.</span>
				For example if your <i>source</i> applies <b>Winter's Caress</b>, flip the results and check the <b>stats</b> section to see the <i>target's</i> reduced attack speed
				<Icon class="i-ph:info" />
			</p>
		</details>
		<details>
			<summary id="rell-passive">
				Rell passive resists drain and snapshotting stats
				<TextPageSectionLink target="rell-passive" text="Rell passive resists drain" />
			</summary>
			<p v-html="tutorialRellPassive.intro.value" class="game-description" />
			<p>
				<strong>lolcalc</strong> can replicate this mechanic, letting you choose the moment of application, but it's <i><s>complicated</s></i> <b>really easy and intuitive</b> once you read this tutorial.
				<i>I believe you can do it. Lock in.</i>
			</p>
			<p v-html="tutorialRellPassive.tutorialDescription.value" class="game-description" />
			<ol>
				<li>
					<span v-html="tutorialRellPassive.configureRellRammus.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.rellRammusConfigured" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/rell_rammus_configured.webp"
						width="2487"
						height="621"
						loading="lazy"
						decoding="async"
						alt="Rell damage source and Rammus damage target with the described configuration"
						class="content"
					/>
				</li>
				<li>
					<span v-html="tutorialRellPassive.addResultSections.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.resultSectionsAdded" target="_blank">config</NuxtLink>
					<img src="~/assets/guide_image/tutorial_rell_rammus/result_sections_added.webp" width="1462" height="835" loading="lazy" decoding="async" alt="the results table with the 3 added sections. They are collapsed" class="content" />
					<p v-html="tutorialRellPassive.initResults.value" class="game-description" />
					<p class="alert tip">
						<span v-html="tutorialRellPassive.resultsTipRellOnlyCol.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.tipRellOnlyCol" target="_blank">config</NuxtLink>
						<Icon class="i-ph:lightbulb" />
					</p>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/second_rell_armor_comparison.webp"
						width="1726"
						height="913"
						loading="lazy"
						decoding="async"
						alt="the results table with 2 columns, second one having only Rell. The stats section armor row is being hovered, highlighting the difference of almost 35 armor between the 2 columns"
						class="content"
					/>
				</li>
				<li>
					<span v-html="tutorialRellPassive.initFlip.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.initFlipped" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/flipped_rammus_resists_stolen.webp"
						width="1440"
						height="1123"
						loading="lazy"
						decoding="async"
						alt="the results table with the Rell Break the Mold effect and the stats section. The results are flipped, showing Rammus' stats. The effect armor and magic resist stolen values; stats attack damage, armor and magic resist rows are highlighted. Magic resist row is being hovered, showing -30.28 magic resist red comparison number next to it. This number and the same one shown in Rell passive effect stolen armor row are circled, and there's a line connecting them."
						class="content"
					/>
					<p v-html="tutorialRellPassive.flippedInitDescription.value" class="game-description" />
				</li>
				<li>
					<span v-html="tutorialRellPassive.duplicateRammus.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.rammusDuplicated" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/rammus_duplicated.webp"
						width="2412"
						height="324"
						loading="lazy"
						decoding="async"
						alt="configuration scoreboard showing collapsed Rell damage source and 2 identical, also collapsed, Rammus damage targets (after the first one has been copied)"
						class="content"
					/>
				</li>
				<li>
					<span v-html="tutorialRellPassive.emptyRellEffectToFirst.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.rellEffectOnFirst" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/rammus_rell_effect_added.webp"
						width="2366"
						height="564"
						loading="lazy"
						decoding="async"
						alt="the effects dialog showing Rell passive effect with the value 0 at the top of it, meaning it's been added to the first Rammus"
						class="content"
					/>
					<p v-html="tutorialRellPassive.emptyEffectExplanation.value" class="game-description" />
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/rammus_rell_effect_snapshot.webp"
						width="2366"
						height="564"
						loading="lazy"
						decoding="async"
						alt="the effects dialog showing Rell passive effect config element being hovered. Its hover tooltip is shown with its text saying 'stealing from: 231.5 armor icon | 201.85 magic resist icon'"
						class="content"
					/>
					<p>
						The number of stacks you set on the effect here (or its <i>source</i>) doesn't matter. In the <i>results</i>, the effect applied from the <i>source</i> overrides the same one <i>external</i> one. You can see that regardless of
						what numbers of stacks you set here, despite the resists changing in the <i>stats panel</i>, the <i>results table</i> <i>stats section</i> values stay the same.
					</p>
				</li>
				<li>
					<span v-html="tutorialRellPassive.configure2ndCol.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.secondColConfigured" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/results_2_columns_same_values.webp"
						width="1726"
						height="1102"
						loading="lazy"
						decoding="async"
						alt="the results section with 2 columns. Both have Rell set as their source, but different Rammus set as the target. The shown section's (Rell's passive Break the Mold) values are the same in both columns."
						class="content"
					/>
				</li>
				<li id="rell-final-comp">
					<span v-html="tutorialRellPassive.toggleRammusW.value" class="game-description" /> <NuxtLink :to="rellPassiveStepConfigs.secondRammusWToggled" target="_blank">config</NuxtLink>
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/first_rammus_w_toggled_results.webp"
						width="1690"
						height="2129"
						loading="lazy"
						decoding="async"
						alt="the results section showing 2 columns, with the first one highlighted. The stats armor row is being hovered, showing +165.89 armor on the column with the first Rammus"
						class="content"
					/>
					<p v-html="tutorialRellPassive.firstRammusToggleExplanation.value" class="game-description" />
					<ul v-html="tutorialRellPassive.firstToggleList.value" />
					<p v-html="tutorialRellPassive.secondRammusToggleExplanation.value" class="game-description" />
					<ul v-html="tutorialRellPassive.secondToggleList.value" />
					<img
						src="~/assets/guide_image/tutorial_rell_rammus/second_rammus_w_toggled_results.webp"
						width="1690"
						height="2133"
						loading="lazy"
						decoding="async"
						alt="the results section showing 2 columns, with the second one highlighted. The stats armor row is being hovered, showing +124.66 armor on the column with the second Rammus"
						class="content"
					/>
				</li>
			</ol>
		</details>
		<p>You can use the "reset tutorial" button to do <i>you-won't-guess-what</i> (will take effect when you visit the <NuxtLink to="/">main page</NuxtLink>).</p>
		<button id="reset-tutorial" class="pretend-ui-btn remove" @click="resetTutorial" aria-live="polite">
			<span>reset tutorial</span>
			<span>reset done <Icon class="i-ph:check-bold" /></span>
		</button>
		<p>
			If you are visiting <strong>lolcalc</strong> on another device, or you've reset the tutorial accidentally: on the first step, hold [<kbd>Shift</kbd>] when pressing <b>"No"</b> (or long press the <b>"No"</b> button if using a touch
			device). It will <i>super refuse</i> it and you won't get any popups. Unless you are a skilled <strong>lolcalc</strong> user and have already went through the tutorial, I'd recommend against it. Not all of the tutorial popups are
			shown on the first guided tour when you press <b>"Yes"</b>. Some of them appear when an appropriate configuration is detected and <i>super refusing</i> might make it so you never see them.
		</p>

		<TextPageHeading id="example-configurations" text="example configurations" />
		<p>A couple of configurations that could be interesting to look at. The list is rather short for now. More entries will be added as I come across things worth sharing.</p>
		<p>
			Note that the links to the configurations will be for the current patch. The results shown may not be applicable to the situation they are for anymore. Right now the only way to view <strong>lolcalc</strong> for a different patch
			version is to run the source code yourself. Either an older version of it, or with manually updated underlying values.
		</p>
		<ul>
			<li>
				<NuxtLink
					to="/?v=1&src=8_1_4645_0__000_841_2_0000_00000___0____&src=8_1_4645-3031_0__000_841_2_0000_00000___0____&tgt=-1_1__0___1000_500_1111_00000___1000*500*0*0*0*0*0*0*0*0*0*200*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0____&tgt=-1_1__0___97_500_1111_00000___1000*500*0*0*0*0*0*0*0*0*0*200*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0____&tgt=-1_1_3143_0___1350_500_1111_00000___1000*500*0*0*0*0*0*0*0*0*0*200*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0____&tgt=-1_1_3143_0___199_500_1111_00000___1000*500*0*0*0*0*0*0*0*0*0*200*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0*0____&tblCol=1-0&tblCol=1-1&tblCol=1-2&tblCol=1-3&tblSct=0-8-1-0_1"
					target="_blank"
				>
					spell crit</NuxtLink
				>
				- <span class="game-description" v-html="example.spellCrit.value" />
				<img
					src="~/assets/guide_image/example_spell_crit.webp"
					width="1664"
					height="951"
					loading="lazy"
					decoding="async"
					alt="top half showing screenshot from practice tool and Vladimir Q damage on a dummy. Bottom half showing the lolcalc results table with that same number highlighted"
					class="content"
				/>
			</li>
			<li id="example-2026-worlds-akali">
				<NuxtLink
					to="/?v=1&src=84_18_3157-4645-3152-3135-3173-1082_0__000_3088_200_0000_00000___0*0*0_glory-2___2&src=84_18_3157-4645-3152-3089-3173-1082_0__000_3088_200_0000_00000___0*0*0_glory-2___2&tgt=887_20_3157-4633-2510-3111-1058_0___3532_1116_0000_00000_______0&tgt=56_17_6631-3026-3073-3155-3111_0___3254_825_0000_00000____sBShockwave-100___&tgt=4_18_3157-3100-3094-6657-2065-3173_0___2890_1796_0000_00000____eternity-10___2&tgt=804_18_3156-3033-6672-2523-3085-3008_0___2460_1040_0000_00000____slay-7___3&tgt=518_13_3152-3110-3158-1057-3067-3869_0___2499_1178_0000_00000_______4&tblCol=0-0&tblCol=1-0&tblCol=0-1&tblCol=1-1&tblCol=0-2&tblCol=1-2&tblCol=0-3&tblCol=1-3&tblCol=0-4&tblCol=1-4&tblSct=a-cTtl_1&tblSct=0-84-4-0_1&tblSct=0-84-1-0_1&tblSct=0-84-3-0_1&tblSct=0-84-0-0_1&tblCTtl=3-1*3-0*2-0*1-0*1-2*1-1*4-1"
					target="_blank"
				>
					worlds 2026 finals Akali Rabadon vs Void Staff</NuxtLink
				>
				- <span class="game-description" v-html="example.worldsAkali2026.value" />
				<img
					src="~/assets/guide_image/example_worlds_2026_akali.webp"
					width="2449"
					height="1039"
					loading="lazy"
					decoding="async"
					alt="top half showing the scoreboard from the BLG vs GenG game 4 at the moment Chovy buys void staff. Bottom half showing the lolcalc results table with the total damage of 2 Akali builds - one with Void Staff, the other with Rabadon; vs all BLG champions"
					class="content"
				/>
			</li>
			<li>
				<NuxtLink
					to="/?v=1&src=427_18_3161-4628-4005-3115-3168-3042_0__000_2828_2470_5553_00000___1_slay-10*fWill-4*hypershot-1*command-1___2&tgt=-1_1__0___1000_500_0000_00000___1000*500*0*0*0*0*0*0.658*0.658*0*0*200*0*0*0*0*0*0*370*0*0*0*0*0*0*0*0*0*0*0____&tblSct=a-ba_1&tblSct=1-3115_1&tblSct=2-0P_1"
					target="_blank"
				>
					Ivern W on-hit with damage amps</NuxtLink
				>
				- <span class="game-description" v-html="example.ivernWOnHitMults.value" />
				<img
					src="~/assets/guide_image/example_ivern_on_hit.webp"
					width="1823"
					height="913"
					loading="lazy"
					decoding="async"
					alt="left side showing the lolcalc results table basic attack sections for the linked Ivern configuration. Right side showing a practice tool screenshot of that same Ivern hitting a target dummy. The right side floating damage numbers and the left side result column values are highlighted to draw attention to them being the same."
					class="content"
				/>
			</li>
			<li>
				<NuxtLink
					to="/?v=1&src=526_18_3071-8010-3118-6665_0__222_3898_1600_0000_00000_11__5_carve-5*vDecay-4*vbResistance-1___&tgt=33_5_6665-1011-1011-1011-1011_0__222_2804_411_1110_00000_11__0_vbResistance-1__0G*5*97.09777*84.7928537os0l0m*5l0k*4_&tblSct=a-stats_1"
					target="_blank"
				>
					Rell passive and Rammus interaction</NuxtLink
				>
				- a similar setup to the one in the <NuxtLink to="#rell-passive">"Rell passive, snapshotting stats"</NuxtLink> tutorial. Make sure to read it, as the setup is a bit convoluted. Good news is that this is the most complicated
				<strong>lolcalc</strong> gets.
				<img
					src="~/assets/guide_image/example_rell_rammus.webp"
					width="1134"
					height="767"
					loading="lazy"
					decoding="async"
					alt="screenshot of a practice tool game of Rell vs Rammus, with lolcalc elements overlayed on top of it, showcasing the same resist values shown in both the game and lolcalc"
					class="content"
				/>
			</li>
			<li>
				<NuxtLink
					to="/?v=1&src=42_18_3078_0___2643_1030_5553_00000___0____&src=42_18_3078-2523_0___2643_1030_5553_00000___0_magnification-500___&src=42_18_3085-3091_0___2310_1030_5553_00000___0____&tgt=-1_1_3869_0___1200_500_1111_00000___1000*500*0*0*0*0*0*0.658*0.658*0*0*200*0*0*0*0*0*0*370*0*0*0*0*0*0*0*0*0*0*0_mbReduction-1___4&tgt=-1_1_3047-3082_0___1000_500_1111_00000___1000*500*0*0*0*0*0*0.658*0.658*0*0*200*0*0*0*0*0*0*370*0*0*0*0*0*0*0*0*0*0*0____&tgt=-1_1__0___1000_500_1111_00000___1000*500*0*0*0*0*0*0.658*0.658*0*0*200*0*0*0*0*0*0*370*0*0*0*0*0*0*0*0*0*0*0____4&tblCol=0-0&tblCol=1-1&tblCol=2-2&tblSct=a-cTtl_1&tblSct=1-3085_1&tblSct=1-3078_&tblSct=a-ba_&tblSct=0-42-0-0_&tblCTtl=3-1*2-0*3-3*4-2"
					target="_blank"
					>Corki passive and Runaan's Hurricane bolt</NuxtLink
				>
				- <span class="game-description" v-html="example.corkiPassive.value" />
				<img
					src="~/assets/guide_image/example_corki_passive.webp"
					width="2088"
					height="2036"
					loading="lazy"
					decoding="async"
					alt="top part having 3 separate screenshots from practice tool, each of them of Corki hitting a target dummy. Next to each dummy is a small floating lolcalc screenshot of the target dummy inventory that's being hit. From left to right, dummy with: Celestial Opposition, Plated Steelcaps and Warden's Mail, no items. All of the screenshots are dimmed - only small rectangles around dummy damage numbers are highlighted. Bottom part is the lolcalc results table with 3 columns - one corresponding to each Corki-dummy configuration. Custom total and Runaan's Hurricane sections are visible. All of them are dimmed, with 3 values, one in each column, highlighted. The first dummy's column is has 271.58 custom total's total row highlighted. Second column, same row highlighted with value 289.46. Finally, the last column has Runaan's Hurrican section's total bolt damage row value highlighted: 113.04. These numbers and the corresponding highlighted parts in the practice tool screenshots above are connected with colored lines."
					class="content"
				/>
				<p>
					Also a
					<NuxtLink
						to="/?v=1&src=42_18_3031-3078-3036-3042-3094-3047_0___2643_2030_5553_00000___0____3&src=42_18_3031-6676-3042-3036-3085-3047_0___2310_2030_5553_00000___0____3&tgt=897_18_6665-3143-3075-3047-1033_0__100_3580_1340_0000_00000_3455_5_____0&tgt=59_16_6333-3026-3071-3111_0__100_2611_1096_0000_00000_3455_5_____0&tgt=805_18_3157-3135-3100-4646-3173_0__010_2538_1300_0000_00000_3455_5_0____2&tgt=429_16_6665-3302-3124-3087-1086-3008_0__100_2626_951_0000_00000_3455_5__slay-2__0e*1_3&tgt=888_13_3109-3190-3111-3067-3869_0__110_2440_897_0000_00000_3455_5__aLevel-13___4&tblCol=0-0&tblCol=1-0&tblCol=0-1&tblCol=1-1&tblCol=0-2&tblCol=1-2&tblCol=0-3&tblCol=1-3&tblCol=0-4&tblCol=1-4&tblSct=a-cTtl_1&tblSct=1-3085_&tblSct=1-3078_&tblSct=1-3042_&tblSct=a-ba_&tblSct=0-42-1-0_&tblSct=0-42-2-0_&tblSct=0-42-3-0_&tblSct=0-42-4-0_&tblSct=0-42-0-0_&baSct=2&tblCTtl=4-5*5-0*6-1*7-0*8-0*8-1*2-0*3-1*3-2*9-2*1-1"
						target="_blank"
						>bonus config</NuxtLink
					>
					of the <NuxtLink to="https://gol.gg/game/stats/83722/page-game/" target="_blank">Worlds 2026 BLG vs GenG game 1</NuxtLink> (<NuxtLink to="https://youtu.be/fFlOTEiQ9x0?t=17988" target="_blank">vod</NuxtLink>).
					<span class="game-description" v-html="example.corkiWorlds2026BlgGeng4Items.value" />
				</p>
			</li>
		</ul>

		<TextPageHeading id="q-a" text="q&a" />
		<dl>
			<dt id="saving-configurations">how can I save multiple configurations? <TextPageSectionLink target="saving-configurations" text="saving configurations" /></dt>
			<dd>
				At the moment the recommended way is to, after setting one up, copy the url in the browser (or use the <b>"Share"</b> button) and save it in a notepad or something similar. Then you should be able to revisit it whenever. Adding a
				built-in way of managing multiple configurations is planned, see the <NuxtLink to="/about#roadmap">roadmap</NuxtLink>.
			</dd>
			<dt id="missing-ability-slows">there's an ability that slows, but it doesn't have a thing I can click <TextPageSectionLink target="missing-ability-slows" text="missing ability slows" /></dt>
			<dd>
				There are a lot of slows in the game and they vary mostly by strength and duration. A few common ones have a dedicated <i>config element</i> for applying them - mostly items and champion passives. Adding them for every slow would be
				too much work (for now). <strong>Arbitrary slow values can be applied in the <i>effects dialog</i>.</strong>
			</dd>
			<dt id="ability-levels">Azir/Zeri/Xayah ability levels <TextPageSectionLink target="ability-levels" text="ability levels" /></dt>
			<dd>
				These and other champions start with a specific ability leveled on level 1, or cannot level an ability X until they leveled ability Y (<NuxtLink
					to="https://wiki.leagueoflegends.com/en-us/Champion_ability#Ranking_order_&_rules"
					target="_blank"
					>wiki</NuxtLink
				>). At the moment <strong>lolcalc</strong> doesn't implement these restrictions and adding them is not a priority.
			</dd>
			<dt id="delete-last-column">how can I delete the last results column? <TextPageSectionLink target="delete-last-column" text="delete last column" /></dt>
			<dd id="delete-last-column-answer" ref="hintAnswer" :data-on-last-hint="isOnLastHint ? '' : undefined">
				<p v-for="(hint, index) in shownHintTexts" :key="index" v-memo="[index < hintIndex, hint]">
					<span v-if="hint.hintHtml" v-html="hint.hintHtml" />
					<span v-else>{{ hint.hintText }}</span>
					<i v-if="index < hintIndex">{{ hint.buttonText }}</i>
				</p>
				<video v-if="isOnLastHint" controls muted playsinline :aria-label="LAST_HINT_MEDIA_ALT" width="1520" height="870" preload="metadata" loop>
					<source src="/delete_column_tutorial.mp4" type="video/mp4" />
					<source src="/delete_column_tutorial.webm" type="video/webm" />
				</video>
				<button type="button" aria-controls="delete-last-column-answer" @click="nextHint">{{ hintSteps[hintIndex]?.buttonText ?? RESET_HINT_BUTTON_TEXT }}</button>
				<span role="status" aria-live="polite" aria-atomic="true">{{ hintLiveAnnouncement }}</span>
			</dd>
			<dt id="stun-slow-in-results">why are the stun/slow duration and values in the results table? They don't change <TextPageSectionLink target="stun-slow-in-results" text="stun/slow in results" /></dt>
			<dd>They are affected by target's tenacity and slow resists.</dd>
			<dt id="item-level-scaling">items scaling with levels 1-18 <TextPageSectionLink target="item-level-scaling" text="items scaling with levels" /></dt>
			<dd class="game-description" v-html="qaItemsScalingWithLevels" />
		</dl>
	</main>
</template>

<style>
@layer page {
	#guide {
		> dl {
			> dd {
				> strong {
					--at-apply: 'font-500 text-white';
				}
			}
		}

		span.pretend-ui-btn {
			--at-apply: 'size-6 inline-flex justify-center items-center align-middle';
		}

		#tutorial-apply-x-takeaway {
			--at-apply: 'text-center block mbe-[0.5em] leading-normal text-blue-100';
		}

		#delete-last-column-answer {
			> p + p {
				--at-apply: 'mbs-0';
			}

			> p > i {
				--at-apply: 'ms-[0.5ch]';
			}

			&:not([data-on-last-hint]) > p:last-of-type {
				--at-apply: 'inline';
			}

			> button {
				--at-apply: 'text-neutral-400 hoverable:underline ms-[0.5ch] text-start';
			}

			&[data-on-last-hint] > button {
				--at-apply: 'block text-center mx-auto';
			}

			> video {
				--at-apply: 'inline-full block-auto my-2';
			}

			> [role='status'] {
				--at-apply: 'sr-only';
			}
		}

		#rell-final-comp {
			> ul > li {
				--at-apply: 'relative';

				&::before {
					--at-apply: '-z-1 pointer-events-none absolute -inset-y-1 -inset-s-6 -inset-e-2 rounded-md content-empty bg-transparent';
				}

				&:nth-child(1) {
					--cmp-clr: theme('colors.purple.400');
				}

				&:nth-child(2) {
					--cmp-clr: theme('colors.emerald.400');
				}

				&:nth-child(3) {
					--cmp-clr: theme('colors.pink.400');
				}

				&:nth-child(4) {
					--cmp-clr: theme('colors.yellow.400');
				}

				> .cmp {
					--at-apply: 'text-[--cmp-clr]';
				}
			}

			&:has(> ul > li:nth-child(1):is(:hover, :focus-within)) > ul > li:nth-child(1)::before,
			&:has(> ul > li:nth-child(2):is(:hover, :focus-within)) > ul > li:nth-child(2)::before,
			&:has(> ul > li:nth-child(3):is(:hover, :focus-within)) > ul > li:nth-child(3)::before,
			&:has(> ul > li:nth-child(4):is(:hover, :focus-within)) > ul > li:nth-child(4)::before {
				--at-apply: 'bg-[--cmp-clr]/15';
			}
		}
	}
}

@layer overrides {
	#reset-tutorial {
		--at-apply: 'inline-32 mx-auto text-center my-[1em]';

		> span:last-child {
			--at-apply: 'hidden';

			> .icon {
				--at-apply: 'align-[-3px] ms-[0.25ch]';
			}
		}

		&[data-clicked] {
			--at-apply: 'bg-green-950';

			> span {
				&:first-child {
					--at-apply: 'hidden';
				}

				&:last-child {
					--at-apply: 'inline';
				}
			}
		}
	}
}
</style>
