import { defineConfig, presetIcons, presetWind4, transformerDirectives } from 'unocss';

const UN_OPACITY_MIX_RE = /^color-mix\(in (?:srgb|oklab), (.+) var\(--un-[a-z-]+-opacity\), transparent\)$/;
const UN_SRGB_MIX_RE = /^color-mix\(in srgb, (.+)\)$/;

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
			for (const entry of util.entries) {
				if (typeof entry[1] !== 'string') continue;
				const opaqueMatch = entry[1].match(UN_OPACITY_MIX_RE);
				if (opaqueMatch) {
					entry[1] = opaqueMatch[1]!;
				} else if (entry[1].startsWith('color-mix(in srgb,')) {
					entry[1] = entry[1].replace(UN_SRGB_MIX_RE, 'color-mix(in oklab, $1)');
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
