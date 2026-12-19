import type { DamageSource } from '@lolcalc/core/DamageSource';
import type { ComponentExposed } from 'vue-component-type-helpers';
import type CalculatorDamageSourceDebugDialog from '~/components/Calculator/CalculatorDamageSourceDebugDialog.vue';

const AsyncDamageSourceDebugDialog = defineAsyncComponent(() => import('~/components/Calculator/CalculatorDamageSourceDebugDialog.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const damageSourceRef = shallowRef<DamageSource>();
const dialogRef = shallowRef<ComponentExposed<typeof CalculatorDamageSourceDebugDialog>>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function openDebugDialog(damageSource: DamageSource): Promise<void> {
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
		damageSourceRef.value = undefined;
	});
}

const _component = defineComponent(() => () => {
	if (!mounted.value) return null;
	return h(AsyncDamageSourceDebugDialog, {
		ref: dialogRef,
		modelValue: damageSourceRef.value,
		onClose() {
			resolve?.();
		},
	});
});

export function useDamageSourceDebug() {
	return {
		_component,
		openDebugDialog,
	};
}
