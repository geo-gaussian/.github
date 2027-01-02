import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'bun:test';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(moduleRoot, '.github/actions/pull-request-description/pull-request-description.sh');
const fixtureRoot = path.join(moduleRoot, 'tests/fixtures/pull-request-description');

type ScriptEnv = Record<string, string>;

function readFixture(name: string): string {
	return readFileSync(path.join(fixtureRoot, name), 'utf8');
}

function runScript(overrides: ScriptEnv = {}, projectFixture: string | null = 'project-abc.yaml') {
	const directory = mkdtempSync(path.join(os.tmpdir(), 'geo-pr-description-'));
	try {
		if (projectFixture) {
			copyFileSync(path.join(fixtureRoot, projectFixture), path.join(directory, 'project.yaml'));
		}
		return spawnSync('sh', [scriptPath], {
			cwd: directory,
			encoding: 'utf8',
			env: {
				PATH: process.env.PATH ?? '/usr/bin:/bin',
				PR_TITLE: 'ABC-123: Adding the quality gate',
				PR_BODY: readFixture('valid-local.md'),
				PR_AUTHOR: 'contributor',
				PR_IS_DRAFT: 'true',
				PR_ACTION: 'opened',
				...overrides,
			},
		});
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}

function assertPass(overrides: ScriptEnv = {}, projectFixture: string | null = 'project-abc.yaml') {
	const result = runScript(overrides, projectFixture);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /^PASS:/);
}

function assertFail(pattern: RegExp, overrides: ScriptEnv = {}, projectFixture: string | null = 'project-abc.yaml') {
	const result = runScript(overrides, projectFixture);
	assert.notEqual(result.status, 0);
	assert.match(result.stderr, pattern);
}

describe('pull request description validation', () => {
	test('accepts a valid local-ticket description with optional sections omitted', () => {
		assertPass({ PR_BODY: readFixture('valid-minimal.md') });
	});

	test('accepts local shorthand when the project key is absent or placeholder', () => {
		assertPass({}, null);
		assertPass({}, 'project-placeholder.yaml');
	});

	test('accepts external ticket titles with qualified references', () => {
		for (const fixture of ['external-qualified.md', 'external-keyed.md', 'external-url.md']) {
			assertPass(
				{
					PR_TITLE: 'SDD-051: Propagating the shared change',
					PR_BODY: readFixture(fixture),
				},
				'project-hp.yaml',
			);
		}
	});

	test('rejects bare local shorthand for an external ticket title', () => {
		assertFail(
			/body must reference SDD-051/,
			{
				PR_TITLE: 'SDD-051: Propagating the shared change',
				PR_BODY: readFixture('external-shorthand-only.md'),
			},
			'project-hp.yaml',
		);
	});

	test('rejects malformed ticket titles', () => {
		for (const title of ['ABC-12: Short', 'abc-123: Lowercase', 'ABC-123', 'ABC-123: ', 'ABC-000: Zero']) {
			assertFail(/pull request title must start/, { PR_TITLE: title });
		}
	});

	test('validates optional Impact and References sections', () => {
		assertPass({ PR_BODY: readFixture('valid-with-impact.md') });
		assertFail(/Impact and Documentation must not be empty/, {
			PR_BODY: readFixture('impact-empty.md'),
		});
		assertFail(/References must not be empty/, {
			PR_BODY: readFixture('references-empty.md'),
		});
		assertPass({ PR_BODY: readFixture('valid-with-related-reference.md') });
	});

	test('requires captured evidence or an explicit none declaration', () => {
		assertFail(/provide '## 🖼️ Captured evidence' content/, {
			PR_BODY: readFixture('evidence-missing.md'),
		});
		assertFail(/Captured evidence must not be empty/, {
			PR_BODY: readFixture('evidence-empty-heading.md'),
		});
		assertFail(/provide '## 🖼️ Captured evidence' content/, {
			PR_BODY: readFixture('evidence-invalid-none.md'),
		});
		assertPass({ PR_BODY: readFixture('evidence-image.md') });
	});

	test('requires checkbox-only Testing items that are all ticked', () => {
		assertFail(/all Testing tick boxes must be ticked/, {
			PR_BODY: readFixture('testing-unchecked.md'),
		});
		assertFail(/Testing items must be tick boxes/, {
			PR_BODY: readFixture('testing-non-checkbox.md'),
		});
		assertFail(/Testing must contain at least one tick box item/, {
			PR_BODY: readFixture('testing-no-items.md'),
		});
	});

	test('validates Summary content and limits', () => {
		assertFail(/Summary must not be empty/, {
			PR_BODY: readFixture('summary-empty.md'),
		});
		assertFail(/Summary must be 600 characters or fewer/, {
			PR_BODY: readFixture('summary-too-long.md'),
		});
		assertFail(/Summary must contain at most three bullets/, {
			PR_BODY: readFixture('summary-too-many-bullets.md'),
		});
	});

	test('validates Task and Requirements lines', () => {
		assertFail(/exactly one 'Task: TNNN'/, {
			PR_BODY: readFixture('missing-task.md'),
		});
		assertFail(/exactly one 'Task: TNNN'/, {
			PR_BODY: readFixture('duplicate-task.md'),
		});
		assertFail(/Task line must be TNNN or none/, {
			PR_BODY: readFixture('invalid-task.md'),
		});
		assertFail(/exactly one 'Requirements: \.\.\.'/, {
			PR_BODY: readFixture('missing-requirements.md'),
		});
		assertFail(/Requirements line must list/, {
			PR_BODY: readFixture('invalid-requirements.md'),
		});
	});

	test('enforces draft opening and accepts ready-for-review updates', () => {
		assertFail(/pull requests must be opened as drafts/, { PR_IS_DRAFT: 'false' });
		assertPass({ PR_IS_DRAFT: 'false', PR_ACTION: 'ready_for_review' });
	});

	test('ignores comments when validating required content', () => {
		assertFail(/missing heading '## 📝 Summary'/, {
			PR_BODY: readFixture('comments-only.md'),
		});
	});

	test('exempts Dependabot pull requests', () => {
		const result = runScript({
			PR_AUTHOR: 'dependabot[bot]',
			PR_TITLE: 'Bump dependency',
			PR_BODY: '',
			PR_IS_DRAFT: 'false',
		});
		assert.equal(result.status, 0, result.stderr);
		assert.match(result.stdout, /Dependabot pull request exempt/);
	});
});
