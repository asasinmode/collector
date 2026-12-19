const AsyncReportIssueDialog = defineAsyncComponent(() => import('~/components/ReportIssueDialog.vue'));

let resolve: (() => void) | undefined;
let pendingOpen = false;
const mounted = shallowRef(false);
const dialogRef = shallowRef<{ open: () => void }>();

watch(dialogRef, (dialog) => {
	if (dialog && pendingOpen) {
		pendingOpen = false;
		dialog.open();
	}
});

function reportAnIssue(): Promise<void> {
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

const _component = defineComponent(() => () => {
	if (!mounted.value) return null;
	return h(AsyncReportIssueDialog, {
		ref: dialogRef,
		onClose() {
			resolve?.();
		},
	});
});

export function useReportIssueDialog() {
	return {
		_component,
		reportAnIssue,
	};
}
