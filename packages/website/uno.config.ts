import { defineConfig, presetIcons, presetWind4, transformerDirectives } from 'unocss';

const UN_OPACITY_MIX_RE = /^color-mix\(in (?:srgb|oklab), (.+) var\(--un-[a-z-]+-opacity\), transparent\)(\s*\/\*[^*]*\*\/)?$/;
const UN_SRGB_MIX_PREFIX = 'color-mix(in srgb,';

export default defineConfig({
	presets: [presetWind4({ preflights: { property: false } }), presetIcons()],
	transformers: [transformerDirectives()],
	postprocess: [
		(util) => {
			/* target browsers in nuxt.config.ts natively support color-mix(in oklab, ...) and @property */
			if (util.parent === '@supports (color: color-mix(in lab, red, red))') {
				util.entries.length = 0;
				return;
			}
			if (util.selector.startsWith('@property --un-') && util.selector.endsWith('-opacity')) {
				util.entries.length = 0;
				return;
			}
			for (let i = util.entries.length - 1; i >= 0; i--) {
				const entry = util.entries[i]!;
				if (typeof entry[1] !== 'string') continue;
				if (entry[0].startsWith('--un-') && entry[0].endsWith('-opacity') && entry[1].startsWith('var(--un-')) {
					util.entries.splice(i, 1);
					continue;
				}
				const opaqueMatch = entry[1].match(UN_OPACITY_MIX_RE);
				if (opaqueMatch) {
					entry[1] = opaqueMatch[2] ? `${opaqueMatch[1]}${opaqueMatch[2]}` : opaqueMatch[1]!;
				} else if (entry[1].startsWith(UN_SRGB_MIX_PREFIX)) {
					entry[1] = `color-mix(in oklab,${entry[1].slice(UN_SRGB_MIX_PREFIX.length)}`;
				}
			}
		},
	],
	shortcuts: [
		{
			'grid-center': 'grid place-items-center',
			'flex-center': 'flex justify-center items-center',
			'translate-center': '-translate-x-1/2 -translate-y-1/2',
		},
		[/^hoverable:(.+)$/, ([, body]) => [`hover:${body}`, `focus-visible:${body}`]],
	],
	blocklist: ['container'],
	outputToCssLayers: {
		cssLayerName(internalLayer) {
			if (internalLayer === 'shortcuts' || internalLayer === 'default') {
				return 'utilities';
			} else if (internalLayer === 'preflights') {
				return 'reset';
			}

			return 'base';
		},
	},
});
