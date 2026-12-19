import type { DamageSource } from '@lolcalc/core/DamageSource';
import type { IChampionRunes, IListedChampion } from '@lolcalc/data/types';

interface IOpenableDialog {
	open: () => void;
}

function createDialogController<T = void>(options?: { clearOnClose?: boolean }) {
	let resolve: (() => void) | undefined;
	let pendingOpen = false;
	let dialog: IOpenableDialog | undefined;
	const mounted = shallowRef(false);
	const state = shallowRef<T>();

	function setRef(el: unknown) {
		dialog = (el as IOpenableDialog | null) ?? undefined;
		if (dialog && pendingOpen) {
			pendingOpen = false;
			nextTick(() => dialog?.open());
		}
	}

	function open(...args: T extends void ? [] : [arg: T]): Promise<void> {
		state.value = args[0] as T | undefined;
		mounted.value = true;
		return new Promise<void>((_resolve) => {
			resolve = _resolve;
			if (dialog) {
				dialog.open();
			} else {
				pendingOpen = true;
			}
		}).finally(() => {
			resolve = undefined;
			pendingOpen = false;
			if (options?.clearOnClose !== false) {
				state.value = undefined;
			}
		});
	}

	function onClose() {
		resolve?.();
	}

	return { mounted, state, setRef, open, onClose };
}

export const _dialogControllers = {
	reportIssue: createDialogController(),
	champSelect: createDialogController<Ref<IListedChampion | undefined>>(),
	runeSelect: createDialogController<Ref<IChampionRunes>>(),
	itemShop: createDialogController<DamageSource>(),
	effects: createDialogController<DamageSource>({ clearOnClose: false }),
	debug: createDialogController<DamageSource>(),
};

function clearEffectsDialogSource(damageSource: DamageSource) {
	if (_dialogControllers.effects.state.value === damageSource) {
		_dialogControllers.effects.state.value = undefined;
	}
}

const dialogs = {
	reportAnIssue: _dialogControllers.reportIssue.open,
	selectChampion: _dialogControllers.champSelect.open,
	selectRunes: _dialogControllers.runeSelect.open,
	selectItems: _dialogControllers.itemShop.open,
	selectEffects: _dialogControllers.effects.open,
	clearEffectsDialogSource,
	openDebugDialog: _dialogControllers.debug.open,
};

export function useDialogs() {
	return dialogs;
}
