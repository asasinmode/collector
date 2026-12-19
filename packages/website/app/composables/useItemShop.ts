import type { DamageSource } from '@lolcalc/core/DamageSource';

const AsyncLolItemShop = defineAsyncComponent(() => import('~/components/Lol/LolItemShop.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const damageSourceRef = shallowRef<DamageSource>();
const dialogRef = shallowRef<{ open: () => void }>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function selectItems(damageSource: DamageSource): Promise<void> {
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
	return h(AsyncLolItemShop, {
		ref: dialogRef,
		modelValue: damageSourceRef.value,
		onClose() {
			resolve?.();
		},
	});
});

export function useItemShop() {
	return {
		_component,
		selectItems,
	};
}
