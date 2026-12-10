export default defineNuxtConfig({
	compatibilityDate: '2025-07-15',
	devtools: { enabled: true },
	experimental: {
		typescriptPlugin: true,
		early404: true,
	},
	features: {
		inlineStyles: false,
	},
	future: {
		compatibilityVersion: 5,
	},
	prerender: {
		/* should be saved to remove when moving off of github pages */
		ignore: ['/lolcalc/'],
	},
	vite: {
		build: {
			target: 'esnext',
			rolldownOptions: {
				checks: {
					/* Rolldown warns whenever JS plugin hooks dominate builds > 3s; here that is expected from Vue/UnoCSS/LightningCSS transforms and Nuxt's ssr-styles plugin awaiting the concurrent client build */
					bundlerTimings: false,
				},
			},
		},
		$client: {
			build: {
				rolldownOptions: {
					output: {
						codeSplitting: {
							groups: [
								{
									name: 'vue',
									test: /[\\/]node_modules[\\/].*(?:@vue|vue-router)[\\/]/,
									priority: 30,
								},
								{
									name: 'data',
									/* keep lazy per-champion JSON chunks under files/champion/ split individually */
									test: /[\\/]packages[\\/]data[\\/](?:src[\\/]|files[\\/][^\\/]+\.json)/,
									priority: 20,
								},
								{
									name: 'core',
									/* keep lazy per-champion specifics under specifics/champion/ split individually */
									test: /[\\/]packages[\\/](?:shared[\\/]|core[\\/](?!src[\\/]specifics[\\/]champion[\\/](?!shared\.ts)))/,
									priority: 10,
								},
							],
						},
					},
				},
			},
		},
		css: {
			transformer: 'lightningcss',
			lightningcss: {
				/* most advanced used feature [field-sizing](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/field-sizing#specifications)
				 * `app.vue` has a `CSS.supports` check for some of the things the targets listed here should support and shows an alert if the requirements aren't met. Make sure to keep it in sync if any targets change */
				targets: {
					chrome: 125,
					edge: 125,
					firefox: 152,
					opera: 111,
					safari: 26,
					android: 125,
					samsung: 27,
					ios_saf: 26,
				},
				/* nesting, logical properties https://github.com/parcel-bundler/lightningcss/blob/master/node/flags.js */
				exclude: 1 + 2 ** 19,
			},
		},
	},
	vue: {
		vapor: true,
		compilerOptions: {
			isCustomElement: (tag) => ['unknown', 'rules'].includes(tag.toLowerCase()),
		},
	},
	typescript: {
		tsConfig: {
			compilerOptions: {
				erasableSyntaxOnly: true,
				allowImportingTsExtensions: true,
				/* these should probably be handled as a workspace dependency from `package.json` but for that, from my understanding, they'd have to have valid `package.json` "types" field and others bells and whistles so this will do for now */
				paths: {
					'@lolcalc/core/*': ['../../core/src/*'],
					'@lolcalc/data/*': ['../../data/src/*'],
					'@lolcalc/shared/*': ['../../shared/src/*'],
				},
			},
		},
	},
	modules: ['@unocss/nuxt'],
	css: ['~/assets/index.css'],
});
