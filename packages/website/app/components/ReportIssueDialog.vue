<script setup vapor lang="ts">
import { PATCH_VERSION } from '@lolcalc/data';

type IIssueCategory = 'calculations' | 'feature' | 'ui' | 'other';

interface IReportIssuePayload {
	title: string;
	category: IIssueCategory;
	message: string;
	contact: string;
	includeConfiguration: boolean;
	configuration: string;
	appVersion: string;
	patchVersion: string;
	disclaimerAccepted: boolean;
	website: string;
}

interface IReportIssueSuccessResponse {
	number: number;
	url: string;
	dryRun?: boolean;
	truncated?: boolean;
}

interface IReportIssueErrorResponse {
	error?: string;
	fields?: Record<string, string>;
}

interface ISubmitSuccessResult {
	kind: 'success';
	number: number;
	url: string;
	dryRun: boolean;
	truncated: boolean;
}

interface ISubmitErrorResult {
	kind: 'error';
	message: string;
	fields?: Record<string, string>;
}

type ISubmitResult = ISubmitSuccessResult | ISubmitErrorResult;

/* keep thresholds aligned with packages/issue-reporter/src/format.rs. */
const MAX_TITLE_CHARS = 256;
const MAX_CONTACT_CHARS = 500;
const MAX_COMPACT_CONFIG_CHARS = 4000;
const MAX_BODY_CHARS = 65536;
const ESTIMATED_BODY_OVERHEAD_CHARS = 1024;

const vDialog = useTemplateRef('vDialog');
const errorAlert = useTemplateRef('errorAlert');
const successAlert = useTemplateRef('successAlert');
const runtimeConfig = useRuntimeConfig();
const { isOnline } = usePwa();

const title = ref('');
const category = ref<IIssueCategory>('calculations');
const message = ref('');
const contact = ref('');
const includeConfiguration = ref(true);
const disclaimerAccepted = ref(false);
const website = ref('');
const isSubmitting = ref(false);
const submitResult = ref<ISubmitResult | undefined>(undefined);
const savedConfigurationLength = ref(0);

/** counts Unicode scalar values to match rust's `.chars().count()`. */
function countChars(value: string): number {
	return Array.from(value).length;
}

function readSavedConfiguration(): string {
	let sessionState: string | null = null;
	let lastQuery: string | null = null;
	try {
		sessionState = window.sessionStorage.getItem(STATE_SESSION_STORAGE_KEY);
		lastQuery = window.sessionStorage.getItem(STATE_LAST_QUERY_SESSION_KEY);
	} catch {
		/* ignore storage errors */
	}
	const rawSearch = window.location.search.startsWith('?') ? window.location.search.slice(1) : window.location.search;
	if (rawSearch && new URLSearchParams(rawSearch).has('v')) {
		return sessionState && ((lastQuery && rawSearch === lastQuery) || sessionState.startsWith(rawSearch)) ? sessionState : rawSearch;
	}
	if (sessionState !== null) {
		return sessionState;
	}
	try {
		return window.localStorage.getItem(STATE_LOCAL_STORAGE_KEY) ?? '';
	} catch {
		return '';
	}
}

function refreshSavedConfigurationLength() {
	savedConfigurationLength.value = countChars(readSavedConfiguration());
}

const isLocked = computed(() => isSubmitting.value || submitResult.value?.kind === 'success');

function open() {
	if (!isLocked.value) {
		refreshSavedConfigurationLength();
	}
	vDialog.value?.open();
}

function resetForm() {
	title.value = '';
	category.value = 'calculations';
	message.value = '';
	contact.value = '';
	includeConfiguration.value = true;
	disclaimerAccepted.value = false;
	website.value = '';
	submitResult.value = undefined;
	refreshSavedConfigurationLength();
}

const isTitleTooLong = computed(() => countChars(title.value.trim()) > MAX_TITLE_CHARS);
const isContactTooLong = computed(() => countChars(contact.value.trim()) > MAX_CONTACT_CHARS);
const messageCharCount = computed(() => countChars(message.value.trim()));
const isConfigOverCompactLimit = computed(() => includeConfiguration.value && savedConfigurationLength.value > MAX_COMPACT_CONFIG_CHARS);
const isConfigLikelyOmitted = computed(() => isConfigOverCompactLimit.value && messageCharCount.value + savedConfigurationLength.value > MAX_BODY_CHARS - ESTIMATED_BODY_OVERHEAD_CHARS);
const isMessageTooLong = computed(() => {
	const reservedConfig = includeConfiguration.value && !isConfigOverCompactLimit.value ? savedConfigurationLength.value : 0;
	return messageCharCount.value > MAX_BODY_CHARS - ESTIMATED_BODY_OVERHEAD_CHARS - reservedConfig;
});

async function submitIssue() {
	if (isLocked.value || !isOnline.value) {
		return;
	}

	const trimmedTitle = title.value.trim();
	const trimmedMessage = message.value.trim();
	const clientErrors: Record<string, string> = {};
	if (!trimmedTitle) {
		clientErrors.title = 'cannot be empty';
	}
	if (!trimmedMessage) {
		clientErrors.message = 'cannot be empty';
	}
	if (Object.keys(clientErrors).length > 0) {
		submitResult.value = {
			kind: 'error',
			message: 'validation failed',
			fields: clientErrors,
		};
		nextTick(() => errorAlert.value?.scrollIntoView({ block: 'end' }));
		return;
	}

	submitResult.value = undefined;
	isSubmitting.value = true;

	const configuration = includeConfiguration.value ? readSavedConfiguration() : '';
	if (includeConfiguration.value) {
		savedConfigurationLength.value = countChars(configuration);
	}

	const payload: IReportIssuePayload = {
		title: title.value,
		category: category.value,
		message: message.value,
		contact: contact.value,
		includeConfiguration: includeConfiguration.value,
		configuration,
		appVersion: RAW_APP_VERSION,
		patchVersion: PATCH_VERSION.vSemver,
		disclaimerAccepted: disclaimerAccepted.value,
		website: website.value,
	};

	try {
		const response = await fetch(runtimeConfig.public.reportIssueUrl, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload),
		});

		let parsedBody: IReportIssueSuccessResponse | IReportIssueErrorResponse | undefined;
		try {
			parsedBody = (await response.json()) as IReportIssueSuccessResponse | IReportIssueErrorResponse;
		} catch {
			parsedBody = undefined;
		}

		if (!response.ok) {
			const errorData = parsedBody as IReportIssueErrorResponse | undefined;
			submitResult.value = {
				kind: 'error',
				message: errorData?.error || `failed to submit issue (HTTP ${response.status})`,
				fields: errorData?.fields,
			};
			return;
		}

		const successData = (parsedBody ?? {}) as Partial<IReportIssueSuccessResponse>;
		submitResult.value = {
			kind: 'success',
			number: successData.number ?? 0,
			url: successData.url ?? '',
			dryRun: Boolean(successData.dryRun),
			truncated: Boolean(successData.truncated),
		};
		nextTick(() => successAlert.value?.scrollIntoView({ block: 'end' }));
	} catch {
		submitResult.value = {
			kind: 'error',
			message: 'network error: could not reach the issue reporter service. Please try again later.',
		};
	} finally {
		isSubmitting.value = false;
	}
}

defineExpose({
	open,
});
</script>

<template>
	<VDialog id="dialog-report-issue" ref="vDialog">
		<header>
			<h1>report an issue</h1>
			<form method="dialog">
				<button value="cancel" title="close" class="other-ui-btn" autofocus>
					<span> close </span>
					<Icon class="i-ph:x-bold" />
				</button>
			</form>
		</header>
		<form @submit.prevent="submitIssue">
			<div>
				<label for="issue-title">title<span>*</span></label>
				<input id="issue-title" v-model="title" :readonly="isLocked" placeholder="Cassiopeia swiftmarch" required />
				<p v-if="isTitleTooLong" class="alert warning field-warning">
					title exceeds {{ MAX_TITLE_CHARS }} characters and will be truncated on submit
					<Icon class="i-ph:warning-light" />
				</p>
			</div>
			<div>
				<label for="issue-category">category<span>*</span></label>
				<select id="issue-category" v-model="category" :disabled="isLocked" required>
					<option value="calculations">calculations wrong</option>
					<option value="feature">feature suggestion</option>
					<option value="ui">ui broken</option>
					<option value="other">something else</option>
				</select>
			</div>
			<p v-show="category === 'calculations' || category === 'feature'" class="alert info">
				<template v-if="category === 'calculations'">calculation issues without an image/video showcasing the incorrect setup in game will be ignored. Learn how to attach images by reading the checkbox at the end of this form</template>
				<template v-else>please read the <NuxtLink to="/about#roadmap" target="_blank">about page's roadmap section</NuxtLink> before suggesting a feature</template>
				<Icon class="i-ph:info" />
			</p>
			<div>
				<label for="issue-message">message<span>*</span></label>
				<textarea
					id="issue-message"
					v-model="message"
					:readonly="isLocked"
					placeholder="level 5 Cassiopeia with swiftmarch, movement speed rune shard and cloud dragon shows wrong movement speed. Game shows 420, the linked configuration 415"
					rows="8"
					required
				/>
				<p v-if="isMessageTooLong" class="alert warning field-warning">
					message may exceed GitHub's {{ MAX_BODY_CHARS }} character issue limit and will be truncated on submit
					<Icon class="i-ph:warning-light" />
				</p>
			</div>
			<div>
				<label for="issue-contact">
					where can I contact you? <span>(will be publicly visible on <NuxtLink to="https://github.com/asasinmode/lolcalc" target="_blank">github</NuxtLink>)</span>
				</label>
				<input id="issue-contact" v-model="contact" :readonly="isLocked" placeholder="discord: username, email: example@email.com" />
				<p v-if="isContactTooLong" class="alert warning field-warning">
					contact exceeds {{ MAX_CONTACT_CHARS }} characters and will be truncated on submit
					<Icon class="i-ph:warning-light" />
				</p>
			</div>
			<label for="issue-configuration">
				<input id="issue-configuration" v-model="includeConfiguration" :disabled="isLocked" type="checkbox" />
				include link to the current configuration
			</label>
			<p v-if="isConfigLikelyOmitted" class="alert warning field-warning">
				saved configuration exceeds {{ MAX_COMPACT_CONFIG_CHARS }} characters and may be omitted if it cannot fit safely alongside your message in the character limit
				<Icon class="i-ph:warning-light" />
			</p>
			<label for="issue-disclaimer">
				<input id="issue-disclaimer" v-model="disclaimerAccepted" :disabled="isLocked" type="checkbox" required />
				<span>*</span>I understand that submitting this form will open an issue on the <NuxtLink to="https://github.com/asasinmode/lolcalc/issues" target="_blank">project's github page</NuxtLink>. Images or further comments can be added
				there later, but require an account
			</label>
			<input id="issue-honeypot" v-model="website" type="text" name="website" aria-hidden="true" tabindex="-1" autocomplete="off" :readonly="isLocked" />
			<p v-show="!isOnline" class="alert warning">
				you appear to be offline and won't be able to submit this form right now
				<Icon class="i-ph:warning-light" />
			</p>
			<button type="submit" :disabled="isLocked || !isOnline" :aria-busy="isSubmitting" class="other-ui-btn">submit</button>
			<span id="submitting" aria-live="polite">{{ isSubmitting ? 'submitting...' : '' }}</span>
			<div ref="errorAlert" v-if="submitResult?.kind === 'error'" role="alert" class="alert error status-alert">
				{{ submitResult.message }}
				<ul v-if="submitResult.fields && Object.keys(submitResult.fields).length > 0">
					<li v-for="[field, fieldError] in Object.entries(submitResult.fields)" :key="field">{{ field }}: {{ fieldError }}</li>
				</ul>
				<Icon class="i-ph:warning-circle-light" />
			</div>
			<div ref="successAlert" v-else-if="submitResult?.kind === 'success'" role="status" class="alert tip status-alert">
				issue created: <a :href="submitResult.url" target="_blank" rel="noreferrer noopener">{{ submitResult.number > 0 ? `#${submitResult.number}` : submitResult.url }}</a>
				<p v-if="submitResult.truncated"><i>note: some content was truncated or omitted to fit GitHub's length limits.</i></p>
				<button id="send-another" type="button" class="other-ui-btn" @click="resetForm">send another</button>
				<Icon class="i-ph:check-circle-light" />
			</div>
		</form>
	</VDialog>
</template>

<style>
@layer components {
	#dialog-report-issue {
		--at-apply: 'bg-[--cyan-bg] flex-col inline-200 min-inline-[min(90vw,768px)] block-max shadow-lg px-3 pb-2 b b-[--ui-btn-border-clr] h-200 of-y-auto';
		anchor-scope: all;
		--pt: calc(2 * var(--spacing));
		--ability-size: calc(14 * var(--spacing));

		&[open] {
			--at-apply: 'flex';
		}

		> header {
			--at-apply: 'pt-[--pt] flex items-center pb-2 sticky top-0 gap-3 z-2 bg-inherit b-b b-[--ui-btn-border-clr]';

			> h1 {
				--at-apply: 'leading-7 text-neutral-200 font-700 uppercase text-lg';
			}

			> form {
				--at-apply: 'ms-auto';

				> button {
					--at-apply: 'grid place-items-center size-7 rounded-1/2';

					> span:first-child {
						--at-apply: 'sr-only';
					}

					> .icon {
						--at-apply: 'size-4';
					}
				}
			}
		}

		> form {
			--at-apply: 'relative pbs-3 grid grid-cols-3 auto-rows-auto gap-x-5 text-lg gap-y-2.5';

			.alert {
				--at-apply: 'mx-auto';

				&.info > a {
					--at-apply: 'text-blue-400 hoverable:underline';
				}

				&.tip a {
					--at-apply: 'text-green-200 hoverable:underline';
				}
			}

			.field-warning {
				--at-apply: 'text-sm mx-0';
			}

			> div > .field-warning {
				--at-apply: 'mbs-1.5';
			}

			.status-alert {
				--at-apply: 'inline-full mx-0 mbs-1 text-base';

				> ul {
					--at-apply: 'list-disc ps-5 pe-2 mbs-1.5 text-lg';
				}

				&.tip {
					--at-apply: 'text-lg';

					p + #send-another {
						--at-apply: 'me-2';
					}
				}
			}

			#send-another {
				--at-apply: 'px-2 ms-3 me-2 text-base font-400 block-[--manipulate-btn-size] text-neutral-100 align-middle float-end';

				@media (width < 720px) {
					& {
						--at-apply: 'me-2';
					}
				}
			}

			#issue-honeypot {
				--at-apply: 'sr-only';
			}

			@media (width < 640px) {
				& {
					--at-apply: 'grid-cols-2';
				}
			}

			@media (width < 540px) {
				& {
					--at-apply: 'grid-cols-1';
				}
			}

			> * {
				--at-apply: 'col-span-full';

				> label {
					--at-apply: 'block';
				}

				> input:not([type='checkbox']),
				> select,
				> textarea {
					--at-apply: 'inline-full px-1 py-0.5';

					&:read-only,
					&:disabled {
						--at-apply: 'op-60 cursor-default';
					}
				}
			}

			textarea {
				--at-apply: 'bg-black text-white';
			}

			select {
				--at-apply: 'block-8';
			}

			> div {
				&:nth-child(1) {
					--at-apply: 'col-span-2';

					@media (width < 640px) {
						& {
							--at-apply: 'col-span-1';
						}
					}
				}

				&:nth-child(2) {
					--at-apply: 'col-span-1';
				}

				> label {
					--at-apply: 'mb-1';
				}
			}

			> div > label,
			> label {
				--at-apply: 'text-neutral-200';

				> span {
					--at-apply: 'text-red-500';
				}
			}

			> label {
				> span {
					--at-apply: 'mx-[0.5ch]';
				}

				> a {
					--at-apply: 'text-blue-400';

					&:hover {
						--at-apply: 'underline';
					}
				}
			}

			> button[type='submit'] {
				--at-apply: 'justify-self-end px-2 py-1';
			}

			#submitting {
				--at-apply: 'text-[--ui-btn-border-clr] absolute end-20 inset-be-0 py-1';
				animation: report-issue-blink 2s linear infinite;
				animation-delay: 0.5s;
			}
		}
	}

	@keyframes report-issue-blink {
		0% {
			opacity: 1;
		}

		50% {
			opacity: 0.4;
		}
	}
}
</style>
