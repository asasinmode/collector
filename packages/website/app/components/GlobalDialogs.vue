<script setup vapor lang="ts">
import type { IChampionRunes, IListedChampion } from '@lolcalc/data/types';
import type { AsyncComponentLoader } from 'vue';
import { defineVaporAsyncComponent } from 'vue';
import { _dialogControllers } from '~/composables/useDialogs';

function lazyDialog(loader: AsyncComponentLoader) {
	/* vue 3.6's defineVaporAsyncComponent breaks in Vite's SSR runner (runtime-core CJS doesn't export createAsyncComponentContext); dialogs only mount client-side anyway */
	if (import.meta.client) {
		return defineVaporAsyncComponent({ loader, suspensible: false });
	}
	return defineAsyncComponent({ loader, suspensible: false });
}

const AsyncReportIssueDialog = lazyDialog(() => import('~/components/ReportIssueDialog.vue'));
const AsyncLolChampSelect = lazyDialog(() => import('~/components/Lol/LolChampSelect.vue'));
const AsyncLolItemShop = lazyDialog(() => import('~/components/Lol/LolItemShop.vue'));
const AsyncLolRuneSelect = lazyDialog(() => import('~/components/Lol/LolRuneSelect.vue'));
const AsyncCalculatorEffectsDialog = lazyDialog(() => import('~/components/Calculator/CalculatorEffectsDialog.vue'));
const AsyncCalculatorDamageSourceDebugDialog = lazyDialog(() => import('~/components/Calculator/CalculatorDamageSourceDebugDialog.vue'));

const { reportIssue, champSelect, itemShop, runeSelect, effects, debug } = _dialogControllers;

function updateChampion(value: IListedChampion | undefined) {
	if (champSelect.state.value) {
		champSelect.state.value.value = value;
	}
}

function updateRunes(value: IChampionRunes | undefined) {
	if (runeSelect.state.value && value) {
		runeSelect.state.value.value = value;
	}
}
</script>

<template>
	<AsyncReportIssueDialog v-if="reportIssue.mounted.value" :ref="reportIssue.setRef" @close="reportIssue.onClose" />
	<AsyncLolChampSelect v-if="champSelect.mounted.value" :ref="champSelect.setRef" :model-value="champSelect.state.value?.value" @update:model-value="updateChampion" @close="champSelect.onClose" />
	<AsyncLolItemShop v-if="itemShop.mounted.value" :ref="itemShop.setRef" :model-value="itemShop.state.value" @close="itemShop.onClose" />
	<AsyncLolRuneSelect v-if="runeSelect.mounted.value" :ref="runeSelect.setRef" :model-value="runeSelect.state.value?.value" @update:model-value="updateRunes" @close="runeSelect.onClose" />
	<AsyncCalculatorEffectsDialog v-if="effects.mounted.value" :ref="effects.setRef" :model-value="effects.state.value" @close="effects.onClose" />
	<AsyncCalculatorDamageSourceDebugDialog v-if="debug.mounted.value" :ref="debug.setRef" :model-value="debug.state.value" @close="debug.onClose" />
</template>
