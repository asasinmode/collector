import fs from 'node:fs/promises';
import path from 'node:path';
import { addTemplate, defineNuxtModule, resolveFiles, updateTemplates } from '@nuxt/kit';

interface IFluidVariablesConfig {
	/**
	 * default min _horizontal_ viewport in px
	 * @default 320
	 */
	minViewport?: number;
	/**
	 * default max _horizontal_ viewport in px
	 * @default 1440
	 */
	maxViewport?: number;
	/**
	 * default min _vertical_ viewport in px
	 * @default 320
	 */
	minVerticalViewport?: number;
	/**
	 * default max _vertical_ viewport in px
	 * @default 720
	 */
	maxVerticalViewport?: number;
	/**
	 * should be the same as page's `:root { font-size }` property
	 * note that it **doesn't apply to breakpoints**, just values, so with root's `font-size: 14px` `--fluid-f768-16-32-t1024` would mean at `768px` the value is `14px` and at `1024px` it grows to `28px`
	 * @default 16
	 */
	remInPx?: number;
	/**
	 * used for `variableRegexp` and created variable names. Should match the regexp if it's overriden
	 * @default '--fluid'
	 */
	variablePrefix?: string;
	/**
	 * same as `variablePrefix` but vertical
	 * @default '--vfluid'
	 */
	verticalVariablePrefix?: string;
	/**
	 * created based on the `variablePrefix` option, this overrides it
	 * the regexp should return 4 matches where `[minViewport, sizeFrom, sizeTo, maxViewport]`
	 * @default --fluid-(?:f(\\d+)-)?(\\d+)-(\\d+)(?:-t(\\d+))?
	 */
	variableRegexp?: RegExp;
	/** same as `variableRegexp` but vertical */
	verticalVariableRegexp?: RegExp;
}

interface IResolvedFluidVariablesConfig {
	minViewport: number;
	maxViewport: number;
	minVerticalViewport: number;
	maxVerticalViewport: number;
	remInPx: number;
	variablePrefix: string;
	verticalVariablePrefix: string;
	variableRegexp: RegExp;
	verticalVariableRegexp: RegExp;
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default defineNuxtModule<IFluidVariablesConfig>({
	meta: {
		name: 'fluid-variables',
		configKey: 'fluidVariables',
	},
	defaults: {
		minViewport: 320,
		maxViewport: 1440,
		minVerticalViewport: 320,
		maxVerticalViewport: 720,
		remInPx: 16,
		variablePrefix: '--fluid',
		verticalVariablePrefix: '--vfluid',
	},
	async setup(options, nuxt) {
		const config: IResolvedFluidVariablesConfig = {
			minViewport: options.minViewport!,
			maxViewport: options.maxViewport!,
			minVerticalViewport: options.minVerticalViewport!,
			maxVerticalViewport: options.maxVerticalViewport!,
			remInPx: options.remInPx!,
			variablePrefix: options.variablePrefix!,
			verticalVariablePrefix: options.verticalVariablePrefix!,
			variableRegexp: options.variableRegexp ?? new RegExp(`${escapeRegExp(options.variablePrefix!)}-(?:f(\\d+)-)?(\\d+)-(\\d+)(?:-t(\\d+))?`, 'g'),
			verticalVariableRegexp: options.verticalVariableRegexp ?? new RegExp(`${escapeRegExp(options.verticalVariablePrefix!)}-(?:f(\\d+)-)?(\\d+)-(\\d+)(?:-t(\\d+))?`, 'g'),
		};

		const hasCustomRegexp = Boolean(options.variableRegexp || options.verticalVariableRegexp);
		const variablesByFile: Map<string, [IFileVariables, IFileVariables]> = new Map();
		const srcDir = path.resolve(nuxt.options.srcDir);

		async function processFile(filePath: string) {
			const normalized = path.resolve(filePath);
			variablesByFile.set(normalized, await extractFluidVariables(normalized, config, hasCustomRegexp));
		}

		const files = await resolveFiles(srcDir, ['**/*.css', '**/*.vue'], {
			ignore: ['node_modules/**', '.nuxt/**', 'dist/**', '**/node_modules/**', '**/.git/**'],
		});

		await Promise.all(files.map((file) => processFile(file)));

		let generatedCss = generateCss(variablesByFile, config);

		const template = 'fluid-variables.css';
		addTemplate({
			filename: template,
			getContents: () => generatedCss,
		});

		nuxt.options.css.push('#build/fluid-variables.css');

		if (nuxt.options.dev) {
			nuxt.hook('builder:watch', async (event, changedPath) => {
				if (!changedPath.endsWith('.css') && !changedPath.endsWith('.vue')) {
					return;
				}
				const fullPath = path.resolve(srcDir, changedPath);
				if (event === 'unlink') {
					variablesByFile.delete(fullPath);
				} else {
					await processFile(fullPath);
				}
				const nextCss = generateCss(variablesByFile, config);
				if (nextCss !== generatedCss) {
					generatedCss = nextCss;
					await updateTemplates({ filter: (t) => t.filename === template });
				}
			});
		}
	},
});

type IFileVariables = Map<string, IFluidVariable>;

interface IFluidVariable {
	sizeFrom: number;
	sizeTo: number;
	fromViewport?: number;
	toViewport?: number;
}

const defaultRemInPx = 16;

function generateClamp(sizeFrom: number, sizeTo: number, minScreenWidth: number, maxScreenWidth: number, remInPx: number, viewportUnit: 'i' | 'b'): string {
	const slope = (sizeTo - sizeFrom) / (maxScreenWidth - minScreenWidth);
	const yAxisIntersection = -minScreenWidth * slope + sizeFrom;

	const minSize = Math.min(sizeFrom, sizeTo);
	const maxSize = Math.max(sizeFrom, sizeTo);

	return `clamp(${formatNumber(minSize / defaultRemInPx)}rem, ${formatNumber(yAxisIntersection / remInPx)}rem + ${formatNumber(slope * 100)}v${viewportUnit}, ${formatNumber(maxSize / defaultRemInPx)}rem)`;
}

function formatNumber(number: number) {
	return Number.parseFloat(number.toFixed(4));
}

async function extractFluidVariables(filePath: string, config: IResolvedFluidVariablesConfig, hasCustomRegexp: boolean): Promise<[horizontal: IFileVariables, vertical: IFileVariables]> {
	const hVars: IFileVariables = new Map();
	const vVars: IFileVariables = new Map();
	const content = await fs.readFile(filePath, 'utf-8');

	if (hasCustomRegexp || content.includes(`${config.variablePrefix}-`)) {
		setMatchedVariables(hVars, content, config.variableRegexp);
	}
	if (hasCustomRegexp || content.includes(`${config.verticalVariablePrefix}-`)) {
		setMatchedVariables(vVars, content, config.verticalVariableRegexp);
	}

	return [hVars, vVars];
}

function setMatchedVariables(variables: IFileVariables, content: string, regex: RegExp) {
	for (const match of content.matchAll(regex)) {
		const fromViewport = match[1] ? Number(match[1]) : undefined;
		const sizeFrom = Number(match[2]);
		const sizeTo = Number(match[3]);
		const toViewport = match[4] ? Number(match[4]) : undefined;

		const prefix = fromViewport ? `f${fromViewport}-` : '';
		const suffix = toViewport ? `-t${toViewport}` : '';
		const key = `${prefix}${sizeFrom}-${sizeTo}${suffix}`;

		if (!Number.isNaN(sizeFrom) && !Number.isNaN(sizeTo) && !variables.has(key)) {
			variables.set(key, {
				sizeFrom,
				sizeTo,
				fromViewport,
				toViewport,
			});
		}
	}
}

function generateCss(variablesByFile: Map<string, [horizontal: IFileVariables, vertical: IFileVariables]>, config: IResolvedFluidVariablesConfig) {
	const wantedHVariables: IFileVariables = new Map();
	const wantedVVariables: IFileVariables = new Map();

	for (const [horizontalVars, verticalVars] of variablesByFile.values()) {
		for (const [key, variable] of horizontalVars.entries()) {
			if (!wantedHVariables.has(key)) {
				wantedHVariables.set(key, variable);
			}
		}
		for (const [key, variable] of verticalVars.entries()) {
			if (!wantedVVariables.has(key)) {
				wantedVVariables.set(key, variable);
			}
		}
	}

	const sortedHKeys = [...wantedHVariables.keys()].sort();
	const sortedVKeys = [...wantedVVariables.keys()].sort();

	let css = ':root {\n';

	for (const key of sortedHKeys) {
		const { sizeFrom, sizeTo, fromViewport, toViewport } = wantedHVariables.get(key)!;
		css += `\t${config.variablePrefix}-${key}: ${generateClamp(sizeFrom, sizeTo, fromViewport ?? config.minViewport, toViewport ?? config.maxViewport, config.remInPx, 'i')};\n`;
	}
	for (const key of sortedVKeys) {
		const { sizeFrom, sizeTo, fromViewport, toViewport } = wantedVVariables.get(key)!;
		css += `\t${config.verticalVariablePrefix}-${key}: ${generateClamp(sizeFrom, sizeTo, fromViewport ?? config.minVerticalViewport, toViewport ?? config.maxVerticalViewport, config.remInPx, 'b')};\n`;
	}

	css += '}';

	return css;
}
