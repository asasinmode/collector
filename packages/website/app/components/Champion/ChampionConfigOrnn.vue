<script setup vapor lang="ts">
import type { DamageSource } from '@lolcalc/core/DamageSource';
import { GameAbilityId } from '@lolcalc/core/GameAbilityId';
import { getLoadedChampionSpecific } from '@lolcalc/core/specifics/championLoader';
import { AbilityType, EffectObjectName } from '@lolcalc/shared';
import type { IExtraComponentProps } from '~/utils/types';

const props = defineProps<IExtraComponentProps>();

const maxUpgradedAllies = computed(() => getLoadedChampionSpecific('Ornn')?.passive.calculateMaxUpgradedAllies(props.damageSource) ?? 0);

/* the `-1` value is set when the applied effect is  */
const SlotIndexConfig = enumConfigEl(
	GameAbilityId.build(AbilityType.champion, 'Ornn', 'passive', 0),
	'masterworkItemSlot',
	'Masterwork item slot',
	[
		[-1, '-1 (no amp, no masterwork item)'],
		[0, '0 (+amp but no masterwork item)'],
		[1, '1'],
		[2, '2'],
		[3, '3'],
		[4, '4'],
		[5, '5'],
		[6, '6'],
	],
	{
		onUpdate(_value, self) {
			const effect = self.getEffect(EffectObjectName.ornnPLivingForge)?.[0];
			if (effect) {
				effect.data.value[0] = 0;
			}
		},
	},
);
const UpgradedAlliesConfig = enumConfigEl(
	GameAbilityId.build(AbilityType.champion, 'Ornn', 'passive', 0),
	'passiveUpgradedAllies',
	'Allies with masterwork item',
	computed(() => Array.from({ length: maxUpgradedAllies.value + 1 }, (_, i) => [i, i])),
);

const masterworkLevel = (props.damageSource as DamageSource<'Ornn'>).internalData.value._masterworkLevel;
</script>

<template>
	<CalculatorConfigEl :config="SlotIndexConfig" v-bind="$props" :disabled="damageSource.level.value < masterworkLevel">
		<p>needs level {{ masterworkLevel }}+</p>
	</CalculatorConfigEl>
	<CalculatorConfigEl :config="UpgradedAlliesConfig" v-bind="$props" :disabled="damageSource.level.value < masterworkLevel + 1">
		<p>needs level {{ masterworkLevel + 1 }}+</p>
	</CalculatorConfigEl>
</template>

<style>
@layer overrides {
	[data-scoreboard-item='Ornn'] .config-els > :nth-child(-n + 2) {
		> p {
			--at-apply: 'col-start-2 row-start-2 col-span-3 z-1 relative text-center h-9 grid-center -mt-1 whitespace-nowrap bg-black/20 backdrop-blur-2 -mx-1 font-500';
			paint-order: stroke fill;
			-webkit-text-stroke: 0.15em black;
		}

		&:not(:has(> input:disabled), :has(> select:disabled)) > p {
			--at-apply: 'hidden';
		}

		> select {
			--at-apply: 'col-start-2 row-start-2 col-span-3';
		}
	}
}
</style>
