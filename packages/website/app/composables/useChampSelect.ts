import type { IListedChampion } from '@lolcalc/data/types';
import type { ComponentExposed } from 'vue-component-type-helpers';
import type LolChampSelect from '~/components/Lol/LolChampSelect.vue';

const AsyncLolChampSelect = defineAsyncComponent(() => import('~/components/Lol/LolChampSelect.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const valueRef = shallowRef<Ref<IListedChampion | undefined>>();
const dialogRef = shallowRef<ComponentExposed<typeof LolChampSelect>>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function selectChampion(champion: Ref<IListedChampion | undefined>): Promise<void> {
	valueRef.value = champion;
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
		valueRef.value = undefined;
	});
}

const _component = defineComponent(() => () => {
	if (!mounted.value) return null;
	return h(AsyncLolChampSelect, {
		ref: dialogRef,
		modelValue: valueRef.value?.value,
		'onUpdate:modelValue'(value) {
			valueRef.value!.value = value;
		},
		onClose() {
			resolve?.();
		},
	});
});

export function useChampSelect() {
	return {
		_component,
		selectChampion,
	};
}
