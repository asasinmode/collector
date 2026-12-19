const OKLCH_RE = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)/;

function oklchToSrgb(L: number, C: number, hDeg: number): [number, number, number] {
	const h = (hDeg * Math.PI) / 180;
	const a = C * Math.cos(h);
	const b = C * Math.sin(h);
	const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
	const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
	const s_ = L - 0.0894841775 * a - 1.291485548 * b;
	const l = l_ * l_ * l_;
	const m = m_ * m_ * m_;
	const s = s_ * s_ * s_;
	const lin: [number, number, number] = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
	return [srgbGamma(lin[0]), srgbGamma(lin[1]), srgbGamma(lin[2])];
}

function srgbGamma(c: number): number {
	const clamped = c < 0 ? 0 : c > 1 ? 1 : c;
	return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

function blendHex(fg: [number, number, number], bg: [number, number, number], alpha: number): string {
	const inv = 1 - alpha;
	const r = Math.round((fg[0] * alpha + bg[0] * inv) * 255)
		.toString(16)
		.padStart(2, '0');
	const g = Math.round((fg[1] * alpha + bg[1] * inv) * 255)
		.toString(16)
		.padStart(2, '0');
	const b = Math.round((fg[2] * alpha + bg[2] * inv) * 255)
		.toString(16)
		.padStart(2, '0');
	return `#${r}${g}${b}`;
}

/* Tailwind mauve-950 (`--mauve-bg: oklch(14.5% 0.008 326)`) */
const MAUVE_BG_SRGB = oklchToSrgb(0.145, 0.008, 326);
const cardBgStyleCache = new Map<string, string>();

/**
 * Pre-blends a DamageSource `oklch(...)` palette color over static `--mauve-bg` into opaque hex
 * custom properties, avoiding runtime `oklch(from ...)` evaluation and alpha compositing on scoreboard cards.
 */
export function scoreboardCardBgStyles(damageSourceColor: string): string {
	const cached = cardBgStyleCache.get(damageSourceColor);
	if (cached) return cached;

	const match = damageSourceColor.match(OKLCH_RE);
	if (!match) {
		const fallback = `--damage-source-clr: ${damageSourceColor};`;
		cardBgStyleCache.set(damageSourceColor, fallback);
		return fallback;
	}

	const rawL = Number(match[1]);
	const L = match[2] === '%' ? rawL / 100 : rawL;
	const C = Number(match[3]);
	const H = Number(match[4]);

	const baseRgb = oklchToSrgb(L, C, H);
	const hlRgb = oklchToSrgb(Math.min(1, L * 1.15), C, H);

	const style =
		`--damage-source-clr: ${damageSourceColor};` +
		`--card-bg: ${blendHex(baseRgb, MAUVE_BG_SRGB, 0.1)};` +
		`--card-hl-0: ${blendHex(hlRgb, MAUVE_BG_SRGB, 0.35)};` +
		`--card-hl-1: ${blendHex(hlRgb, MAUVE_BG_SRGB, 0.25)};` +
		`--card-hl-2: ${blendHex(hlRgb, MAUVE_BG_SRGB, 0.2)};` +
		`--card-hl-3: ${blendHex(hlRgb, MAUVE_BG_SRGB, 0.15)};`;
	cardBgStyleCache.set(damageSourceColor, style);
	return style;
}
