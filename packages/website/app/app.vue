<script setup lang="ts">
import { imgUrl, PATCH_VERSION } from '@lolcalc/data';
import { PWA_THEME_COLOR, WEB_MANIFEST_FILENAME } from '~~/shared/pwa.ts';
import { acquireClickEater } from '~/composables/useClickEater';
import { _setupGlobalKeyModifiers } from '~/composables/useGlobalKeyModifiers';
import type PageIndex from '~/pages/index.vue';
import { APP_RELEASE_URL, APP_VERSION } from '~/utils/version';
import type { IDamageResultTableSectionCustomValueRow } from './utils/types';

const runtimeConfig = useRuntimeConfig();
const baseURL = runtimeConfig.app.baseURL.endsWith('/') ? runtimeConfig.app.baseURL : `${runtimeConfig.app.baseURL}/`;
const state = initCalculatorState();
const { saveState, restoreState, isStateTooLargeForQuery } = useManageCalculatorState(state);
const { vSemver } = PATCH_VERSION;
const { reportAnIssue } = useDialogs();
const { updateAvailable, isUpdating, updateError, isBackgroundRefreshing, downloadProgress, applyUpdate, shareOrCopy } = usePwa();

const backgroundRefreshPercent = computed(() => {
	const { completed, total } = downloadProgress.value;
	return total ? Math.round((completed / total) * 100) : 0;
});

useHead({
	htmlAttrs: { lang: 'en' },
	link: [
		{ rel: 'icon', href: `${baseURL}favicon.png` },
		{ rel: 'icon', href: `${baseURL}favicon_dark.png`, media: '(prefers-color-scheme: dark)' },
		{ rel: 'manifest', href: `${baseURL}${WEB_MANIFEST_FILENAME}` },
		{ rel: 'apple-touch-icon', sizes: '180x180', href: `${baseURL}apple-touch-icon.png` },
	],
	style: [
		/* putting layers declaration order here because it seems like, especially on dev server, the first declaration sticks and makes it hard to debug if they are out of order */
		{
			textContent: `@layer base, page, utilities, components, overrides;
:root {
	--masterwork-border-url: url(${imgUrl('game/assets/items/itemmodifiers/bordertreatmentornn.png')});
	--empty-champion-url: url(${imgUrl('plugins/rcp-be-lol-game-data/global/default/v1/champion-icons/-1.png')})
}`,
		},
	],
	meta: [
		{ name: 'robots', content: 'noindex, nofollow' },
		{ name: 'theme-color', content: PWA_THEME_COLOR },
		{ name: 'apple-mobile-web-app-title', content: 'lolcalc' },
	],
});

const title = 'lolcalc - Damage Calculator for League of Legends';
const description = "Accurate champion stats calculation, damage and build comparison and game data browsing. View any champion's or item's stats and description. Check the difference between and optimize builds.";
useSeoMeta({
	title,
	description,
	ogTitle: title,
	ogDescription: description,
	ogSiteName: 'lolcalc',
	ogUrl: 'https://asasinmode.github.io/lolcalc',
	ogType: 'website',
	ogImage: 'https://asasinmode.github.io/lolcalc/og_image.jpg',
	ogImageWidth: 1200,
	ogImageHeight: 630,
	ogImageType: 'image/jpeg',
	ogImageAlt:
		'a thumbnail with heading: Build comparison, game data, All in one place. Paragraph below: Accurate champion damage for any combination of items, runes and effects; Check builds and theorycraft with ease. Link to the website "lolcalc.app". 3 images on the right side of the website\'s UI - 2 of configuration scoreboard and 1 of the results table',
});

_setupGlobalKeyModifiers();

const cipheredEmail = [115, 117, 112, 111, 114, 116, 109, 111, 100, 101, 64, 103, 109, 97, 105, 108, 46, 99, 111, 109];
const emailEl = useTemplateRef('emailLink');
const navEmailEl = useTemplateRef('emailLinkNav');

onMounted(() => {
	const email = cipheredEmail.map((n) => String.fromCharCode(n)).join('');
	emailEl.value?.$el.append(email);
	emailEl.value?.$el.setAttribute('href', `mailto:${email}`);
	navEmailEl.value?.append(email);
	navEmailEl.value?.parentElement?.setAttribute('href', `mailto:${email}`);
});

function closeMenuIfOutside(event: FocusEvent) {
	if (!event.relatedTarget || !(event.currentTarget as HTMLElement).contains(event.relatedTarget as HTMLElement)) {
		(event.currentTarget as HTMLElement).hidePopover();
	}
}

function closeNav() {
	document.getElementById('page-nav')?.hidePopover();
}

const hasCopiedShareLink = ref(false);
const shareTextPopover = useTemplateRef('shareTextPopover');

async function onShareClick() {
	saveState();
	const result = await shareOrCopy(location.href, document.title);
	if (result === 'copied') {
		hasCopiedShareLink.value = true;
		showSharePopover();
	}
}

function onUpdateClick() {
	if (updateError.value) {
		closeNav();
		void router.push('/pwa');
		return;
	}
	applyUpdate();
}

function showSharePopover() {
	shareTextPopover.value?.showPopover();
}

function hideSharePopover() {
	hasCopiedShareLink.value = false;
	shareTextPopover.value?.hidePopover();
}

const header = useTemplateRef('header');
const menuBtn = useTemplateRef('menuBtn');
const page = useTemplateRef('page');

const router = useRouter();
const route = useRoute();

let observer: IntersectionObserver | undefined;

onMounted(() => {
	/* tutorial state */
	{
		const tutorialState = initTutorialState();
		const { ttl: tutorialStep, ...routeQuery } = route.query;
		if (tutorialStep) {
			router.replace({ query: routeQuery });
		}
		const load = () => (isTutorialStepId(tutorialStep) ? requestTutorial({ force: tutorialStep }) : tutorialState.isActive && requestTutorial());
		'requestIdleCallback' in window ? requestIdleCallback(load, { timeout: 2000 }) : setTimeout(load, 1);
	}

	/* calculator state */
	callOnce(() => {
		const queryParams = new URLSearchParams();
		for (const [key, value] of Object.entries(route.query)) {
			if (Array.isArray(value)) {
				for (const v of value) {
					v && queryParams.append(key, v.toString());
				}
			} else {
				queryParams.set(key, value?.toString() ?? '');
			}
		}
		const hasUrlState = 'v' in route.query;
		const sessionState = window?.sessionStorage.getItem(STATE_SESSION_STORAGE_KEY);
		const lastQuery = window?.sessionStorage.getItem(STATE_LAST_QUERY_SESSION_KEY);
		let localState: string | null = null;
		try {
			localState = window?.localStorage.getItem(STATE_LOCAL_STORAGE_KEY) ?? null;
		} catch {
			/* ignore storage errors */
		}
		const rawSearch = window.location.search.startsWith('?') ? window.location.search.slice(1) : window.location.search;
		let params: URLSearchParams;
		if (hasUrlState) {
			/* preserve full state across same-tab reloads when the URL query was truncated. */
			params = sessionState && ((lastQuery && rawSearch === lastQuery) || (rawSearch && sessionState.startsWith(rawSearch))) ? new URLSearchParams(sessionState) : queryParams;
		} else if (sessionState !== null) {
			params = new URLSearchParams(sessionState);
		} else if (localState) {
			params = new URLSearchParams(localState);
		} else {
			params = new URLSearchParams();
		}
		restoreState(params);
		const table = (page.value?.pageRef as InstanceType<typeof PageIndex> | undefined)?.resultsTable;
		/* make sure this is in sync with results table, both need to do the same restoration operation */
		if (table) {
			const hydrateSectionPromises: Promise<void>[] = [];
			for (const section of state.resultSections) {
				hydrateSectionPromises.push(table.hydrateResultSection(section));
			}
			for (const cValueRow of (state.customSections.customValue.rows as Ref<IDamageResultTableSectionCustomValueRow[]>).value) {
				table.computeCustomValueRow(cValueRow);
			}
			for (const column of state.resultColumns) {
				table.recalculateColumn(column);
			}
			state.restoreSavedCustomTotalRows.value &&
				Promise.all(hydrateSectionPromises).then(() => {
					state.restoreSavedCustomTotalRows.value?.();
					table?.recomputeCustomTotal();
				});
		}
	});

	observer = new IntersectionObserver(
		([entry]) => {
			if (entry!.isIntersecting) {
				menuBtn.value?.removeAttribute('data-stuck');
			} else {
				menuBtn.value?.setAttribute('data-stuck', '');
			}
		},
		{ threshold: 1 },
	);

	header.value && observer.observe(header.value);
	window.addEventListener('resize', closeClickEaterOnResize, { passive: true });
});

onBeforeUnmount(() => {
	observer?.disconnect();
	window.removeEventListener('resize', closeClickEaterOnResize);
});

const pageNav = useTemplateRef('pageNav');

function toggleClickEater(event: ToggleEvent) {
	event.newState === 'closed' && releaseClickEater(event.currentTarget as HTMLElement);
}

function closeClickEaterOnResize() {
	window.innerWidth >= 680 && pageNav.value && releaseClickEater(pageNav.value);
}

const appWarningIcon = useTemplateRef('warningIcon');
const { bind: bindWarningTriggerAttrs, bindPopover: bindWarningPopoverAttrs, show: showWarningPopover } = useInfoTooltip();

onMounted(() => {
	/* ideally would also check `CSS.supports('at-rule(@position-try)')` but it seems to be false flagging firefox 159.1 ios? */
	if (!(CSS.supports('field-sizing', 'content') && CSS.supports('position-anchor', '--anchor-name')) && appWarningIcon.value) {
		appWarningIcon.value.style = 'display: grid';
		showWarningPopover({ currentTarget: appWarningIcon.value } as unknown as Event);
	}
});
</script>

<template>
	<button id="menu-btn" ref="menuBtn" title="menu" popovertarget="page-nav" @click="pageNav && acquireClickEater(pageNav!, true)">
		<span>menu</span>
		<Icon class="i-ph:list-bold" />
		<span v-if="updateAvailable" class="update-badge">
			<span>update available</span>
			<Icon class="i-ph:exclamation-mark-bold" />
		</span>
	</button>
	<header ref="header">
		<div>
			<h1>
				<span>lolcalc</span>
				<NuxtLink :to="runtimeConfig.app.baseURL"> <span>link to the lolcalc home page</span> </NuxtLink>
				<img src="/logo_dark.webp" width="192" height="192" alt="lolcalc logo - the letter L with a calculator icon next to it" />
			</h1>
			<span>26{{ vSemver.slice(vSemver.indexOf('.')) }}</span>
			<span id="by-asasinmode">
				by
				<NuxtLink to="https://asasinmode.com" target="_blank" title="asasinmode">
					<img src="/asasinmode.webp" width="200" height="200" alt="asasinmode avatar - a white outline of a cupcake with a smily face on a background looking like a galaxy" />
				</NuxtLink>
			</span>
			<button v-if="updateAvailable || isUpdating || updateError" id="pwa-update-btn" type="button" :disabled="isUpdating" @click="onUpdateClick">
				<Icon v-if="isUpdating" class="i-ph:spinner-gap-bold" />
				<span>{{ isUpdating ? 'updating...' : updateError ? 'update failed - open app' : 'update to new version' }}</span>
			</button>
			<NuxtLink v-else-if="isBackgroundRefreshing" id="pwa-refresh-status" to="/pwa"> updating offline ({{ backgroundRefreshPercent }}%) </NuxtLink>
			<nav id="page-nav" ref="pageNav" popover @focusout="closeMenuIfOutside" @toggle="toggleClickEater">
				<button id="menu-close-btn" title="close menu" popovertargetaction="hide" popovertarget="page-nav">
					<span>close menu</span>
					<Icon class="i-ph:x-bold" />
				</button>
				<button v-show="$route.name === 'index'" id="share-configuration" class="pretend-ui-btn" @click="onShareClick" @mouseenter="showSharePopover" @focus="showSharePopover" @mouseleave="hideSharePopover" @blur="hideSharePopover">
					share
					<div ref="shareTextPopover" popover="manual">
						{{ hasCopiedShareLink ? 'copied' : 'copy link to the current configuration' }}
						<p v-show="isStateTooLargeForQuery" class="alert warning">
							configuration too large for url, some data will be trimmed
							<Icon class="i-ph:warning-light" />
						</p>
					</div>
				</button>
				<button v-if="updateAvailable || isUpdating || updateError" id="pwa-update-nav-btn" type="button" class="alert warning" :disabled="isUpdating" @click="onUpdateClick">
					<Icon v-if="isUpdating" class="i-ph:spinner-gap-bold spin-icon" />
					<span>{{ isUpdating ? 'updating...' : updateError ? 'update failed - open app' : 'update to new version' }}</span>
					<Icon class="i-ph:warning-light" />
				</button>
				<ul>
					<li>
						<NuxtLink to="/" @click="closeNav"> calculator </NuxtLink>
					</li>
					<li>
						<NuxtLink to="/guide" @click="closeNav"> guide </NuxtLink>
					</li>
					<li>
						<NuxtLink to="/about" @click="closeNav"> about </NuxtLink>
					</li>
					<li>
						<NuxtLink to="/pwa" @click="closeNav"> app / offline </NuxtLink>
					</li>
					<li>
						<button @click="reportAnIssue">report an issue</button>
					</li>
				</ul>
				<ul>
					<li>
						<NuxtLink target="_blank">
							<span ref="emailLinkNav" />
							<Icon class="i-logos:google-gmail" />
						</NuxtLink>
					</li>
					<li>
						<NuxtLink to="https://www.reddit.com/user/asasinmode/" target="_blank">
							<span>asasinmode</span>
							<Icon class="i-logos:reddit-icon" />
						</NuxtLink>
					</li>
					<li>
						<NuxtLink to="https://discord.com/channels/@me" target="_blank">
							<span>asasinmode</span>
							<Icon class="i-logos:discord-icon" />
						</NuxtLink>
					</li>
					<li>
						<NuxtLink to="https://x.com/asasinmode" target="_blank">
							<span>asasinmode</span>
							<Icon class="i-logos:x" />
						</NuxtLink>
					</li>
					<li>
						<NuxtLink to="https://github.com/asasinmode/lolcalc" target="_blank">
							<span>lolcalc</span>
							<Icon class="i-logos:github-icon" />
						</NuxtLink>
					</li>
				</ul>
			</nav>
			<span ref="warningIcon" id="app-warning-icon" aria-describedby="app-warning-popover" tabindex="0" v-bind="bindWarningTriggerAttrs(undefined, true)">
				<span>warning</span>
				<Icon class="i-ph:warning-light" />
			</span>
			<p id="app-warning-popover" popover="hint" class="hover-tooltip custom" v-bind="bindWarningPopoverAttrs()">
				Your browser is outdated or is missing some features used by <strong>lolcalc</strong>. Update it or use a different one to make sure everything works correctly
			</p>
		</div>
	</header>
	<NuxtPage ref="page" />
	<footer>
		<ul>
			<li>
				<NuxtLink ref="emailLink" target="_blank">
					<Icon class="i-logos:google-gmail" />
				</NuxtLink>
			</li>
			<li>
				<NuxtLink to="https://www.reddit.com/user/asasinmode/" target="_blank"> <Icon class="i-logos:reddit-icon" /> asasinmode </NuxtLink>
			</li>
			<li>
				<NuxtLink to="https://discord.com/channels/@me" target="_blank"> <Icon class="i-logos:discord-icon" /> asasinmode </NuxtLink>
			</li>
			<li>
				<NuxtLink to="https://x.com/asasinmode" target="_blank"> <Icon class="i-logos:x" /> asasinmode </NuxtLink>
			</li>
			<li>
				<NuxtLink to="https://github.com/asasinmode/lolcalc" target="_blank"> <Icon class="i-logos:github-icon" /> lolcalc </NuxtLink>
			</li>
		</ul>
		<p>
			<strong>lolcalc</strong> was created under Riot Games'
			<NuxtLink to="https://www.riotgames.com/en/legal" target="_blank" rel="noreferrer noopener"> "<span>Legal Jibber Jabber</span>" </NuxtLink>
			policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this project.
		</p>
		<p>
			<NuxtLink :to="APP_RELEASE_URL" target="_blank">{{ APP_VERSION }}</NuxtLink>
		</p>
	</footer>
	<GlobalDialogs />
</template>

<style>
@layer base {
	:root {
		--header-logo-size: calc(10 * var(--spacing));
		--header-py: calc(2.5 * var(--spacing));
		--menu-btn-bs: calc(2.75 * var(--spacing));
		--menu-btn-size: calc(10 * var(--spacing));
	}

	#__nuxt {
		#menu-btn {
			--at-apply: 'fixed inset-e-0 inset-bs-[--menu-btn-bs] z-11 ms-auto -translate-x-[--size-page-computed-px] translate-y-[calc(0.5*var(--header-logo-size)-50%)] rounded-[50%] b b-transparent bg-[--mauve-bg] transition-[box-shadow,border]';

			&[data-stuck] {
				--at-apply: 'b-neutral-500 shadow';
			}

			> span:nth-child(2) {
				--at-apply: '-ms-px -mbs-px';
			}

			> .update-badge {
				--at-apply: 'text-amber-950 outline-2 outline-amber-400 outline-offset-1 rounded-full bg-amber-400 grid-center absolute -end-0.25 -top-0.25';

				> span:first-child {
					--at-apply: 'sr-only';
				}

				> .icon {
					--at-apply: 'size-2.5';
				}
			}

			@media (width >= 680px) {
				& {
					--at-apply: 'hidden';
				}
			}
		}

		#menu-close-btn {
			--at-apply: 'me-(--size-page-px) p-2 col-start-2 row-start-1';

			@media (width >= 680px) {
				& {
					--at-apply: 'hidden';
				}
			}
		}

		#menu-btn,
		#menu-close-btn {
			--at-apply: 'p-2 size-[--menu-btn-size]';

			> span {
				&:nth-child(1) {
					--at-apply: 'sr-only';
				}

				&:nth-child(2) {
					--at-apply: 'size-6';
				}
			}
		}

		#share-configuration {
			--at-apply: 'px-2 py-0.5 col-start-1 inline-max self-center row-start-1';
			anchor-name: --share-configuration;

			@media (width >= 680px) {
				& {
					--at-apply: 'me-1.5';
				}
			}

			> [popover] {
				--at-apply: 'bg-black py-0.5 px-1 text-end b b-[--ui-btn-border-clr]';
				position-anchor: --share-configuration;
				justify-self: anchor-center;
				inset-block-start: calc(anchor(end) + 0.25rem);

				> .alert {
					--at-apply: 'py-1 text-sm mb-1';
				}
			}
		}

		> header {
			--at-apply: 'flex b-b b-neutral-500 grid grid-cols-subgrid py-[--header-py]';
			grid-column: page;

			> div {
				--at-apply: 'flex items-center relative';
				grid-column: content-start / content-end;

				@media (680px <= width < 920px) {
					&:has(> #pwa-update-btn) {
						--at-apply: 'flex-wrap gap-y-1.5';

						> h1 + span {
							--at-apply: 'inset-bs-[calc(var(--header-logo-size)-0.8rem)] inset-be-auto';
						}
					}
				}

				> nav {
					--at-apply: 'fixed of-x-hidden of-y-auto z-10 flex-col items-end inset-bs-0 inset-e-0 max-inline-[80vw] min-inline-60 gap-3';
					--nav-px: calc(var(--size-page-px) + 2 * var(--spacing));

					@media (width >= 680px) {
						& {
							--at-apply: 'flex static py-0 pe-0 bg-transparent flex-row justify-end items-center order-4 inline-max min-inline-0 of-visible';
						}
					}

					@media (width < 680px) {
						& {
							--at-apply: 'bg-[--mauve-bg] block-screen shadow-xl shadow-black pbs-[--menu-btn-bs] pbe-[calc(var(--menu-btn-bs)+2*var(--spacing))] ps-[--nav-px]';
						}

						&:popover-open {
							--at-apply: 'grid grid-cols-[1fr_auto] grid-rows-[auto_max-content_1fr]';

							&:has(> #pwa-update-nav-btn) {
								--at-apply: 'grid-rows-[auto_auto_max-content_1fr]';
							}
						}

						&::backdrop {
							--at-apply: 'bg-black/30';
						}
					}

					#pwa-update-nav-btn {
						--at-apply: 'col-span-full justify-self-end text-sm font-500 me-[--nav-px]';

						@media (width >= 680px) {
							& {
								--at-apply: 'hidden';
							}
						}
					}

					> ul:first-of-type {
						--at-apply: 'flex font-500 flex-col col-span-full text-end gap-y-2 py-5';

						@media (width >= 680px) {
							& {
								--at-apply: 'flex-row items-center gap-[--fluid-f680-12-20-t1024] py-0';
							}
						}

						> li {
							> * {
								--at-apply: 'px-[--nav-px] py-2 block float-end leading-none text-xl';

								@media (width >= 680px) {
									& {
										--at-apply: 'px-0 py-0 text-base';
									}
								}
							}

							> *:hover,
							> *:focus-visible,
							> .router-link-active {
								--at-apply: 'text-[--accent]';
							}

							&:nth-child(1) {
								--accent: theme('colors.green.400');
							}

							&:nth-child(2) {
								--accent: theme('colors.blue.400');
							}

							&:nth-child(3) {
								--accent: theme('colors.yellow.400');
							}

							&:nth-child(4) {
								--accent: theme('colors.violet.400');
							}

							&:nth-child(5) {
								--accent: theme('colors.red.400');
							}
						}
					}

					> ul:last-of-type {
						--at-apply: 'flex gap-1 mbs-auto inline-4/5 mx-auto col-span-full';

						> * {
							--at-apply: 'flex-1 aspect-1';

							&:nth-last-child(1),
							&:nth-last-child(2) {
								span {
									--at-apply: 'invert';
								}
							}

							&:nth-child(2),
							&:nth-last-child(1) {
								span:last-child {
									--at-apply: 'inline-[65%]';
								}
							}
						}

						a {
							--at-apply: 'size-full block relative';

							> span:first-child {
								--at-apply: 'sr-only';
							}

							> span:last-child {
								--at-apply: 'block-full absolute translate-center start-1/2 inset-bs-1/2';
							}
						}

						@media (width >= 680px) {
							& {
								--at-apply: 'hidden';
							}
						}
					}
				}

				> h1 {
					--at-apply: 'relative flex';

					@media (width >= 680px) {
						& {
							--at-apply: 'order-1';
						}
					}

					> span:first-child {
						--at-apply: 'order-2 text-3xl leading-none font-700 tracking-wide ms-[0.6rem]';
					}

					> a {
						--at-apply: 'absolute inset-0';

						> span {
							--at-apply: 'sr-only';
						}
					}

					> img {
						--at-apply: 'inline-block size-[--header-logo-size] order-1';
					}
				}

				> h1 + span {
					--at-apply: 'absolute text-xs text-neutral-400 font-600 font-mono start-[calc(var(--header-logo-size)+0.6rem)] -bottom-0.5';
				}

				#by-asasinmode {
					--at-apply: 'flex text-neutral-400 leading-[--text-3xl-fontSize] align-bottom me-2 ms-[0.75ch] items-center gap-[0.5ch]';

					@media (width >= 680px) {
						& {
							--at-apply: 'order-2 me-auto';
						}

						&:has(+ :is(#pwa-update-btn, #pwa-refresh-status)) {
							--at-apply: 'me-3';
						}
					}

					img {
						--at-apply: 'inline-block rounded-full size-8';
					}
				}

				#pwa-update-btn {
					--at-apply: 'hidden text-amber-400 b b-amber-600 bg-[#170d0b] rounded-md px-2 py-0.5 text-sm font-500 leading-tight whitespace-nowrap hoverable:bg-amber-950/60 hoverable:text-amber-300 items-center gap-1.5 disabled:op-80';

					@media (width >= 680px) {
						& {
							--at-apply: 'inline-flex order-2 me-auto';
						}
					}

					> .icon {
						--at-apply: 'size-3.5';
						animation: pwa-spin 0.9s linear infinite;
					}
				}

				#pwa-refresh-status {
					--at-apply: 'hidden text-xs text-neutral-400 hoverable:text-white whitespace-nowrap';

					@media (width >= 680px) {
						& {
							--at-apply: 'inline-block order-2 me-auto';
						}
					}
				}

				#app-warning-icon {
					--at-apply: 'relative grid place-items-center rounded-full b b-amber-600 bg-amber-400 p-0.75 ms-auto me-[calc(1.5*var(--spacing)+var(--menu-btn-size))] hidden';
					anchor-name: --app-warning-icon;

					@media (width >= 680px) {
						& {
							--at-apply: 'ms-0 me-[--fluid-f680-12-20] order-3';
						}
					}

					&:before {
						--at-apply: 'content-empty absolute block-2 inset-be-0 inset-x-0 translate-y-full';
					}

					.icon {
						--at-apply: 'text-amber-950';
					}

					> span {
						&:first-child {
							--at-apply: 'sr-only';
						}
					}
				}

				#app-warning-popover {
					--at-apply: 'pointer-events-auto';
					--tooltip-max-w: calc(72 * var(--spacing));
					--tooltip-offset-y: calc(1.75 * var(--spacing));
					position-anchor: --app-warning-icon;
				}
			}
		}

		> footer {
			--at-apply: 'pbs-[--vfluid-12-28] pbe-3 text-neutral-400 grid grid-cols-[subgrid] mbs-auto text-center b-bs b-neutral-500 relative';
			grid-column: page;

			> * {
				grid-column: content;
			}

			> ul {
				--at-apply: 'flex flex-wrap justify-center gap-x-8 gap-y-2 mb-5';

				> li {
					> a {
						--at-apply: 'hoverable:text-white grid grid-cols-[auto_1fr] gap-x-1.5 items-center';

						> .icon {
							--at-apply: 'size-4';
						}
					}

					&:is(:nth-last-child(1), :nth-last-child(2)) > a > .icon {
						--at-apply: 'invert';
					}

					&:is(:nth-child(2), :nth-child(3), :nth-last-child(1)) > a > .icon {
						--at-apply: 'size-4.5';
					}
				}
			}

			> p {
				> a {
					--at-apply: 'hoverable:text-white';

					> span {
						--at-apply: 'underline';
					}
				}
			}

			> label {
				--at-apply: 'absolute end-0 inset-be-5 text-neutral-700';

				&:nth-of-type(1) {
					--at-apply: 'bottom-5';
				}

				> input:not(:checked) {
					--at-apply: 'op-40';
				}
			}

			> p:last-of-type {
				--at-apply: 'absolute end-0 inset-be-0 font-mono text-sm font-600 text-neutral-700';
			}
		}
	}
}

@keyframes pwa-spin {
	to {
		transform: rotate(360deg);
	}
}

@layer overrides {
	#app-warning-popover {
		--at-apply: 'pointer-events-auto';
	}

	#pwa-update-nav-btn {
		--at-apply: 'py-1.5 ps-2.5 pe-5';
	}

	#pwa-update-nav-btn .spin-icon {
		--at-apply: 'static text-current size-3.5 me-1 align-[-2px]';
		animation: pwa-spin 0.9s linear infinite;
	}
}
</style>
