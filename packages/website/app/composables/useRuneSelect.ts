import type { IChampionRunes } from '@lolcalc/data/types';
import type { ComponentExposed } from 'vue-component-type-helpers';
import type LolRuneSelect from '~/components/Lol/LolRuneSelect.vue';

const AsyncLolRuneSelect = defineAsyncComponent(() => import('~/components/Lol/LolRuneSelect.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const valueRef = shallowRef<Ref<IChampionRunes>>();
const dialogRef = shallowRef<ComponentExposed<typeof LolRuneSelect>>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function selectRunes(targetRef: Ref<IChampionRunes>): Promise<void> {
	valueRef.value = targetRef;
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
	return h(AsyncLolRuneSelect, {
		ref: dialogRef,
		modelValue: valueRef.value?.value,
		'onUpdate:modelValue'(value) {
			valueRef.value!.value = value!;
		},
		onClose() {
			resolve?.();
		},
	});
});

export function useRuneSelect() {
	return {
		_component,
		selectRunes,
	};
}
