/* patch for bumpp to allow normal flow with `-alpha` and `-beta` suffixes. Shouldn't be necessary once `v1.0.0` is reached */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import type { VersionBumpOptions, VersionBumpRelease } from 'bumpp';
import { versionBump } from 'bumpp';

const EARLY_ACCESS_RE = /^0\.(\d+)\.(\d+)-(alpha|beta)$/;
const SEMVER_RE = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export type IEarlyAccessStage = 'alpha' | 'beta';

export interface IEarlyAccessVersion {
	minor: number;
	patch: number;
	stage: IEarlyAccessStage;
}

export interface IReleaseChoice {
	key: 'patch' | 'minor' | 'beta' | 'stable';
	label: string;
	version: string;
	hint: string;
}

export function parseEarlyAccessVersion(version: string): IEarlyAccessVersion | undefined {
	const match = EARLY_ACCESS_RE.exec(version);
	if (!match) {
		return undefined;
	}
	return {
		minor: Number(match[1]),
		patch: Number(match[2]),
		stage: match[3] as IEarlyAccessStage,
	};
}

export function getEarlyAccessChoices(parsed: IEarlyAccessVersion): IReleaseChoice[] {
	const choices: IReleaseChoice[] = [
		{
			key: 'patch',
			label: 'patch',
			version: `0.${parsed.minor}.${parsed.patch + 1}-${parsed.stage}`,
			hint: 'hotfix / bug fix',
		},
		{
			key: 'minor',
			label: 'minor',
			version: `0.${parsed.minor + 1}.0-${parsed.stage}`,
			hint: 'features / LoL patch',
		},
	];

	if (parsed.stage === 'alpha') {
		choices.push({
			key: 'beta',
			label: 'enter beta',
			version: `0.${parsed.minor + 1}.0-beta`,
			hint: 'end alpha, start beta',
		});
	}

	choices.push({
		key: 'stable',
		label: 'stable',
		version: '1.0.0',
		hint: 'end beta, first full release',
	});

	return choices;
}

export function resolveEarlyAccessTarget(currentVersion: string, arg: string | undefined): string | undefined {
	const parsed = parseEarlyAccessVersion(currentVersion);
	if (!parsed || !arg) {
		return undefined;
	}

	const normalized = arg.startsWith('v') ? arg.slice(1) : arg;
	if (SEMVER_RE.test(normalized)) {
		return normalized;
	}

	const choices = getEarlyAccessChoices(parsed);
	const matched = choices.find((choice) => choice.key === normalized);
	if (matched) {
		return matched.version;
	}

	throw new Error(`Unknown release argument "${arg}" for early-access version ${currentVersion}. Expected one of: ${choices.map((c) => c.key).join(', ')}, or an explicit semver version.`);
}

function printRecentCommits() {
	try {
		const lastTag = execFileSync('git', ['describe', '--tags', '--abbrev=0'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
		const log = execFileSync('git', ['log', `${lastTag}..HEAD`, '--oneline'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
		if (log) {
			console.log(`\nCommits since ${lastTag}:`);
			console.log(log);
		} else {
			console.log(`\nNo commits since ${lastTag}.`);
		}
	} catch {
		// No tags yet
	}
}

async function promptEarlyAccessVersion(currentVersion: string, parsed: IEarlyAccessVersion): Promise<string> {
	const choices = getEarlyAccessChoices(parsed);
	printRecentCommits();

	console.log(`\nCurrent version: ${currentVersion}\n`);
	for (let i = 0; i < choices.length; i++) {
		const choice = choices[i]!;
		console.log(`  ${i + 1}) ${choice.label.padEnd(12)} ${choice.version.padEnd(14)} (${choice.hint})`);
	}
	console.log(`  ${choices.length + 1}) ${'custom'.padEnd(12)} enter a specific version`);

	const rl = createInterface({ input: process.stdin, output: process.stdout });
	try {
		const answer = (await rl.question(`\nSelect release [1-${choices.length + 1}] (default 1): `)).trim();
		if (answer === '') {
			return choices[0]!.version;
		}

		const index = Number(answer);
		if (Number.isInteger(index) && index >= 1 && index <= choices.length) {
			return choices[index - 1]!.version;
		}

		if (index === choices.length + 1 || answer === 'custom') {
			const custom = (await rl.question('Enter new version (e.g. 0.2.0-alpha or 1.0.0): ')).trim().replace(/^v/, '');
			if (!SEMVER_RE.test(custom)) {
				throw new Error(`Invalid semver version: "${custom}"`);
			}
			return custom;
		}

		const byKey = choices.find((c) => c.key === answer);
		if (byKey) {
			return byKey.version;
		}

		const cleaned = answer.replace(/^v/, '');
		if (SEMVER_RE.test(cleaned)) {
			return cleaned;
		}

		throw new Error(`Invalid selection: "${answer}"`);
	} finally {
		rl.close();
	}
}

function runReleaseChecks(cwd: string) {
	// Work around tinyexec@1.5.0 quoting bare command names on Windows, which breaks %~dp0 in corepack's pnpm.CMD shim.
	const npmExecPath = process.env.npm_execpath;
	if (npmExecPath && /\.(?:c|m)?js$/i.test(npmExecPath)) {
		execFileSync(process.execPath, [npmExecPath, 'run', 'check:release'], { cwd, stdio: 'inherit' });
		return;
	}
	if (npmExecPath) {
		execFileSync(npmExecPath, ['run', 'check:release'], { cwd, stdio: 'inherit' });
		return;
	}
	execFileSync('pnpm', ['run', 'check:release'], { cwd, stdio: 'inherit', shell: process.platform === 'win32' });
}

async function main() {
	const args = process.argv.slice(2);
	const noPush = args.includes('--no-push');
	const noGitCheck = args.includes('--no-git-check');
	const positional = args.find((arg) => !arg.startsWith('-'));

	const rootPkg = JSON.parse(readFileSync(resolve('package.json'), 'utf8')) as { version: string };
	const currentVersion = rootPkg.version;
	const earlyAccess = parseEarlyAccessVersion(currentVersion);

	let release: VersionBumpRelease;
	if (earlyAccess) {
		const resolved = resolveEarlyAccessTarget(currentVersion, positional);
		release = (resolved ?? (await promptEarlyAccessVersion(currentVersion, earlyAccess))) as VersionBumpRelease;
	} else {
		release = (positional ?? 'prompt') as VersionBumpRelease;
	}

	const options: VersionBumpOptions = {
		release,
		recursive: true,
		commit: 'chore: release v%s',
		tag: 'v%s',
		push: !noPush,
		confirm: true,
		noGitCheck,
		printCommits: !earlyAccess,
		execute: (operation) => {
			console.log('Executing script pnpm run check:release');
			runReleaseChecks(operation.options.cwd);
		},
	};

	await versionBump(options);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
	main().catch((err: unknown) => {
		console.error(err instanceof Error ? err.message : err);
		process.exit(1);
	});
}
