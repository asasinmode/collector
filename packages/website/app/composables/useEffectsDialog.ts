import type { DamageSource } from '@lolcalc/core/DamageSource';
import type { ComponentExposed } from 'vue-component-type-helpers';
import type CalculatorEffectsDialog from '~/components/Calculator/CalculatorEffectsDialog.vue';

const AsyncCalculatorEffectsDialog = defineAsyncComponent(() => import('~/components/Calculator/CalculatorEffectsDialog.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const damageSourceRef = shallowRef<DamageSource>();
const dialogRef = shallowRef<ComponentExposed<typeof CalculatorEffectsDialog>>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function selectEffects(damageSource: DamageSource): Promise<void> {
	damageSourceRef.value = damageSource;
	mounted.value = true;
	return new Promise<void>((_resolve) => {
		resolve = _resolve;
		if (dialogRef.value) {
			dialogRef.value.open();
		} else {
			pendingOpen = true;
		}
	}).finally(() => {
		resolve = undefined;
		pendingOpen = false;
	});
}

function clearEffectsDialogSource(damageSource: DamageSource) {
	if (damageSourceRef.value === damageSource) {
		damageSourceRef.value = undefined;
	}
}

const _component = defineComponent(() => () => {
	if (!mounted.value) return null;
	return h(AsyncCalculatorEffectsDialog, {
		ref: dialogRef,
		modelValue: damageSourceRef.value,
		onClose() {
			resolve?.();
		},
	});
});

export function useEffectsDialog() {
	return {
		_component,
		selectEffects,
		clearEffectsDialogSource,
	};
}
