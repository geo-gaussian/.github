import { test } from 'bun:test';
import assert from 'node:assert/strict';
import { chmod, mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hookPath = path.join(moduleRoot, 'hooks/pre-commit');

async function withPilot(
	remoteUrl: string,
	run: (context: { repoDir: string; binDir: string; marker: string }) => Promise<void>,
): Promise<void> {
	const root = await mkdtemp(path.join(os.tmpdir(), 'geo-hooks-'));
	const repoDir = path.join(root, 'repo');
	const binDir = path.join(root, 'bin');
	const marker = path.join(root, 'marker');
	try {
		await mkdir(repoDir, { recursive: true });
		await mkdir(binDir, { recursive: true });
		spawnSync('git', ['init', '-q'], { cwd: repoDir });
		if (remoteUrl) {
			spawnSync('git', ['remote', 'add', 'origin', remoteUrl], { cwd: repoDir });
		}
		await run({ repoDir, binDir, marker });
	} finally {
		await rm(root, { recursive: true, force: true });
	}
}

async function writeFakeModule(binDir: string, name: string, exitCode = 0): Promise<void> {
	const modulePath = path.join(binDir, name);
	await writeFile(modulePath, `#!/bin/sh\nprintf '%s\\n' "$*" >> "$MARKER"\nexit ${exitCode}\n`, { mode: 0o755 });
	await chmod(modulePath, 0o755);
}

function runHook(repoDir: string, binDir: string, marker: string, env: Record<string, string> = {}) {
	return spawnSync(hookPath, ['pre-commit'], {
		cwd: repoDir,
		encoding: 'utf8',
		env: {
			...process.env,
			PATH: `${binDir}${path.delimiter}${process.env.PATH ?? ''}`,
			MARKER: marker,
			GEO_GAUSSIAN_CHECK_MODULES: 'panini',
			...env,
		},
	});
}

test('skips when GEO_GAUSSIAN_SKIP_HOOKS is set', async () => {
	await withPilot('https://github.com/geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'panini');
		const result = runHook(repoDir, binDir, marker, { GEO_GAUSSIAN_SKIP_HOOKS: '1' });
		assert.equal(result.status, 0);
		await assert.rejects(readFile(marker));
	});
});

test('skips non-geo-gaussian remotes unless opted in', async () => {
	await withPilot('https://github.com/other/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'panini');
		const skipped = runHook(repoDir, binDir, marker);
		assert.equal(skipped.status, 0);
		await assert.rejects(readFile(marker));

		const optedIn = runHook(repoDir, binDir, marker, { GEO_GAUSSIAN_HOOKS: '1' });
		assert.equal(optedIn.status, 0, optedIn.stderr);
		assert.match(await readFile(marker, 'utf8'), /check --root /);
	});
});

test('runs installed modules from the repository root', async () => {
	await withPilot('git@github.com:geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'panini');
		const result = runHook(repoDir, binDir, marker);
		assert.equal(result.status, 0, result.stderr);
		const recorded = await readFile(marker, 'utf8');
		assert.equal(recorded.trim(), `check --root ${await realpath(repoDir)}`);
	});
});

test('runs module-specific commands from the environment override', async () => {
	await withPilot('https://github.com/geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'bjarne');
		const result = runHook(repoDir, binDir, marker, {
			GEO_GAUSSIAN_CHECK_MODULES: 'bjarne:review',
		});
		assert.equal(result.status, 0, result.stderr);
		const recorded = await readFile(marker, 'utf8');
		assert.equal(recorded.trim(), `review --root ${await realpath(repoDir)}`);
	});
});

test('uses the command declared in the modules file', async () => {
	await withPilot('https://github.com/geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'bjarne');
		const modulesFile = path.join(repoDir, 'modules');
		await writeFile(modulesFile, '# modules\nbjarne review\n');
		const result = runHook(repoDir, binDir, marker, {
			GEO_GAUSSIAN_CHECK_MODULES: '',
			GEO_GAUSSIAN_MODULES_FILE: modulesFile,
		});
		assert.equal(result.status, 0, result.stderr);
		const recorded = await readFile(marker, 'utf8');
		assert.equal(recorded.trim(), `review --root ${await realpath(repoDir)}`);
	});
});

test('defaults the modules file command to check', async () => {
	await withPilot('https://github.com/geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		await writeFakeModule(binDir, 'panini');
		const modulesFile = path.join(repoDir, 'modules');
		await writeFile(modulesFile, 'panini\n');
		const result = runHook(repoDir, binDir, marker, {
			GEO_GAUSSIAN_CHECK_MODULES: '',
			GEO_GAUSSIAN_MODULES_FILE: modulesFile,
		});
		assert.equal(result.status, 0, result.stderr);
		const recorded = await readFile(marker, 'utf8');
		assert.equal(recorded.trim(), `check --root ${await realpath(repoDir)}`);
	});
});

test('skips missing modules and propagates failure status', async () => {
	await withPilot('https://github.com/geo-gaussian/sample.git', async ({ repoDir, binDir, marker }) => {
		const missing = runHook(repoDir, binDir, marker);
		assert.equal(missing.status, 0, missing.stderr);

		await writeFakeModule(binDir, 'panini', 7);
		const failed = runHook(repoDir, binDir, marker);
		assert.equal(failed.status, 7);
		assert.match(failed.stderr, /panini check failed with status 7/);
	});
});
