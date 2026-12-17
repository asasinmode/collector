import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Readable } from 'node:stream';
import type { TestEvent } from 'node:test/reporters';
import { spec } from 'node:test/reporters';
import { inspect, styleText } from 'node:util';

interface ITestNode {
	name: string;
	parentId: number | undefined;
}

interface ITestFailureError {
	code?: string;
	failureType?: string;
	cause?: unknown;
	stack?: string;
	message?: string;
}

interface ITestFailureRecord {
	path: string;
	location: string;
	durationMs: number;
	error: unknown;
}

type TSummaryEvent = Extract<TestEvent, { type: 'test:summary' }>['data'];

function getPackageLabel(): string {
	try {
		const pkg = JSON.parse(readFileSync(join(process.cwd(), 'package.json'), 'utf8')) as { name?: unknown };
		if (typeof pkg.name === 'string' && pkg.name.length > 0) {
			return pkg.name;
		}
	} catch {
		// Ignore missing/unreadable package.json in cwd.
	}
	return '';
}

function formatDuration(ms: number): string {
	if (ms >= 1000) {
		return `${(ms / 1000).toFixed(2)}s`;
	}
	return `${Math.round(ms)}ms`;
}

function formatLocation(file: string | undefined, line: number | undefined, column: number | undefined): string {
	if (!file) {
		return '';
	}
	const rel = relative(process.cwd(), file).replaceAll('\\', '/');
	if (line !== undefined) {
		return column !== undefined ? `${rel}:${line}:${column}` : `${rel}:${line}`;
	}
	return rel;
}

function getTestPath(nodesByFile: Map<string, Map<number, ITestNode>>, file: string | undefined, name: string, parentId: number | undefined): string {
	const parts = [name];
	const fileNodes = nodesByFile.get(file ?? '');
	if (fileNodes) {
		const visited = new Set<number>();
		let currentParentId = parentId;
		while (currentParentId !== undefined && !visited.has(currentParentId)) {
			visited.add(currentParentId);
			const parent = fileNodes.get(currentParentId);
			if (!parent) {
				break;
			}
			parts.unshift(parent.name);
			currentParentId = parent.parentId;
		}
	}
	return parts.join(' > ');
}

function formatError(rawError: unknown): string {
	const errObj = rawError as ITestFailureError | undefined;
	const cause = errObj?.code === 'ERR_TEST_FAILURE' && errObj.cause !== undefined ? errObj.cause : rawError;
	if (cause instanceof Error) {
		return cause.stack ?? `${cause.name}: ${cause.message}`;
	}
	if (typeof cause === 'object' && cause !== null && 'stack' in cause && typeof cause.stack === 'string') {
		return cause.stack;
	}
	if (typeof cause === 'string') {
		return cause;
	}
	const colors = Boolean(process.stdout.isTTY || process.env.FORCE_COLOR) && !process.env.NO_COLOR;
	return inspect(cause, { colors });
}

function formatFailure(failure: ITestFailureRecord): string {
	const lines: string[] = [];
	if (failure.location) {
		lines.push(styleText('dim', failure.location));
	}
	lines.push(`${styleText('red', `✖ ${failure.path}`)} ${styleText('dim', `(${formatDuration(failure.durationMs)})`)}`);
	const errorText = formatError(failure.error);
	for (const line of errorText.split('\n')) {
		lines.push(`  ${line}`);
	}
	return `${lines.join('\n')}\n`;
}

function formatSummary(label: string, summary: TSummaryEvent, failedCount: number): string {
	const { counts, duration_ms, success } = summary;
	const totalFailed = (counts as { failed?: number }).failed ?? failedCount;
	const prefix = label ? `${label}: ` : '';
	const duration = styleText('dim', `(${formatDuration(duration_ms)})`);

	if (counts.tests === 0 && success) {
		return `${styleText('yellow', `⚠ ${prefix}0 tests ran`)} ${duration}\n`;
	}

	const parts: string[] = [];
	if (totalFailed > 0) {
		parts.push(styleText('red', `${totalFailed} failed`));
	}
	if (counts.passed > 0 || totalFailed === 0) {
		parts.push(totalFailed > 0 ? `${counts.passed} passed` : styleText('green', `${counts.passed} passed`));
	}
	if (counts.skipped > 0) {
		parts.push(styleText('yellow', `${counts.skipped} skipped`));
	}
	if (counts.todo > 0) {
		parts.push(styleText('blue', `${counts.todo} todo`));
	}
	if (counts.cancelled > 0) {
		parts.push(styleText('red', `${counts.cancelled} cancelled`));
	}

	const icon = success ? styleText('green', '✔') : styleText('red', '✖');
	return `${icon} ${prefix}${parts.join(', ')} ${duration}\n`;
}

export default async function* testReporter(source: AsyncIterable<TestEvent>): AsyncGenerator<string> {
	if (process.env.TEST_VERBOSE === '1' || process.env.TEST_VERBOSE === 'true') {
		for await (const chunk of Readable.from(source).pipe(new spec())) {
			yield String(chunk);
		}
		return;
	}

	const label = getPackageLabel();
	const nodesByFile = new Map<string, Map<number, ITestNode>>();
	let failureCount = 0;
	let finalSummary: TSummaryEvent | undefined;
	let lastSummary: TSummaryEvent | undefined;

	for await (const event of source) {
		switch (event.type) {
			case 'test:start': {
				const fileKey = event.data.file ?? '';
				let fileNodes = nodesByFile.get(fileKey);
				if (!fileNodes) {
					fileNodes = new Map();
					nodesByFile.set(fileKey, fileNodes);
				}
				fileNodes.set(event.data.testId, {
					name: event.data.name,
					parentId: event.data.parentId,
				});
				break;
			}
			case 'test:fail': {
				const errObj = event.data.details.error as ITestFailureError | undefined;
				if (errObj?.failureType === 'subtestsFailed') {
					break;
				}
				if (failureCount === 0) {
					yield '\n';
				}
				failureCount++;
				yield `${formatFailure({
					path: getTestPath(nodesByFile, event.data.file, event.data.name, event.data.parentId),
					location: formatLocation(event.data.file, event.data.line, event.data.column),
					durationMs: event.data.details.duration_ms,
					error: event.data.details.error,
				})}\n`;
				break;
			}
			case 'test:stdout':
			case 'test:stderr': {
				yield event.data.message;
				break;
			}
			case 'test:diagnostic': {
				if (event.data.level === 'warn' || event.data.level === 'error' || event.data.file !== undefined) {
					const color = event.data.level === 'error' ? 'red' : event.data.level === 'warn' ? 'yellow' : 'blue';
					yield `${styleText(color, `ℹ ${event.data.message}`)}\n`;
				}
				break;
			}
			case 'test:summary': {
				lastSummary = event.data;
				if (event.data.file === undefined) {
					finalSummary = event.data;
				}
				break;
			}
		}
	}

	const summary = finalSummary ?? lastSummary;
	if (summary) {
		yield formatSummary(label, summary, failureCount);
	}
}
