import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'bun:test';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(moduleRoot, '.github/actions/pull-request-description/pull-request-description.sh');

const VALID_BODY = [
	'## 📝 Summary',
	'',
	'Adds the shared pull request quality gate.',
	'',
	'Task: T001',
	'Requirements: FR-1',
	'',
	'## 🧪 Testing',
	'',
	'- [x] Lint checks passed',
	'',
	'## 🖼️ Captured evidence',
	'',
	'Captured evidence: none (documentation-only)',
	'',
	'## 🔗 References',
	'',
	'Closes #123',
].join('\n');

type ScriptEnv = Record<string, string>;

function runScript(overrides: ScriptEnv = {}, project = 'ticket-key: ABC\n') {
	const directory = mkdtempSync(path.join(os.tmpdir(), 'geo-pr-description-'));
	try {
		writeFileSync(path.join(directory, 'project.yaml'), project);
		return spawnSync('sh', [scriptPath], {
			cwd: directory,
			encoding: 'utf8',
			env: {
				PATH: process.env.PATH ?? '/usr/bin:/bin',
				PR_TITLE: 'ABC-123: Adding the quality gate',
				PR_BODY: VALID_BODY,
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

function assertPass(overrides: ScriptEnv = {}, project = 'ticket-key: ABC\n') {
	const result = runScript(overrides, project);
	assert.equal(result.status, 0, result.stderr);
	assert.match(result.stdout, /^PASS:/);
}

function assertFail(pattern: RegExp, overrides: ScriptEnv = {}, project = 'ticket-key: ABC\n') {
	const result = runScript(overrides, project);
	assert.notEqual(result.status, 0);
	assert.match(result.stderr, pattern);
}

describe('pull request description validation', () => {
	test('accepts a valid local-ticket description with optional sections omitted', () => {
		const body = [
			'## 📝 Summary',
			'',
			'Updates the shared workflow.',
			'',
			'Task: none (documentation-only)',
			'Requirements: none (documentation-only)',
			'',
			'## 🧪 Testing',
			'',
			'- [x] Lint checks passed',
			'',
			'Captured evidence: none (documentation-only)',
			'',
			'## 🔗 References',
			'',
			'Closes #123',
		].join('\n');
		assertPass({ PR_BODY: body });
	});

	test('accepts local shorthand when the project key is absent or placeholder', () => {
		assertPass({}, '');
		assertPass({}, 'ticket-key: CHANGE-ME\n');
	});

	test('accepts external ticket titles with qualified references', () => {
		const base = [
			'## 📝 Summary',
			'',
			'Propagates a shared change.',
			'',
			'Task: none (cross-repository rollout)',
			'Requirements: none (cross-repository rollout)',
			'',
			'## 🧪 Testing',
			'',
			'- [x] Checks passed',
			'',
			'Captured evidence: none (documentation-only)',
			'',
			'## 🔗 References',
			'',
		].join('\n');
		for (const reference of [
			'Refs geo-gaussian/sdd-template#51',
			'Closes SDD-051',
			'Part of https://github.com/geo-gaussian/sdd-template/issues/51',
		]) {
			assertPass(
				{
					PR_TITLE: 'SDD-051: Propagating the shared change',
					PR_BODY: `${base}${reference}\n`,
				},
				'ticket-key: HP\n',
			);
		}
	});

	test('rejects bare local shorthand for an external ticket title', () => {
		const body = VALID_BODY.replace('Closes #123', 'Closes #51');
		assertFail(
			/body must reference SDD-051/,
			{ PR_TITLE: 'SDD-051: Propagating the shared change', PR_BODY: body },
			'ticket-key: HP\n',
		);
	});

	test('rejects malformed ticket titles', () => {
		for (const title of ['ABC-12: Short', 'abc-123: Lowercase', 'ABC-123', 'ABC-123: ', 'ABC-000: Zero']) {
			assertFail(/pull request title must start/, { PR_TITLE: title });
		}
	});

	test('validates optional Impact and References sections', () => {
		const withImpact = `${VALID_BODY}\n\n## 📋 Impact and Documentation\n\nBehaviour is unchanged.\n`;
		assertPass({ PR_BODY: withImpact });
		assertFail(/Impact and Documentation must not be empty/, {
			PR_BODY: `${VALID_BODY}\n\n## 📋 Impact and Documentation\n`,
		});
		assertFail(/References must not be empty/, {
			PR_BODY: VALID_BODY.replace('Closes #123', ''),
		});
		assertPass({
			PR_BODY: `${VALID_BODY}\n- Related pull request: https://github.com/geo-gaussian/.github/pull/27\n`,
		});
	});

	test('requires captured evidence or an explicit none declaration', () => {
		const withoutEvidence = [
			'## 📝 Summary',
			'',
			'Updates docs.',
			'',
			'Task: T001',
			'Requirements: FR-1',
			'',
			'## 🧪 Testing',
			'',
			'- [x] Lint checks passed',
			'',
			'## 🔗 References',
			'',
			'Closes #123',
		].join('\n');
		assertFail(/provide '## 🖼️ Captured evidence' content/, { PR_BODY: withoutEvidence });
		assertFail(/Captured evidence must not be empty/, {
			PR_BODY: `${withoutEvidence}\n## 🖼️ Captured evidence\n`,
		});
		assertFail(/provide '## 🖼️ Captured evidence' content/, {
			PR_BODY: `${withoutEvidence}\nCaptured evidence: none ()\n`,
		});
		assertPass({
			PR_BODY: `${withoutEvidence}\n## 🖼️ Captured evidence\n\n![Screenshot](evidence.png)\n`,
		});
	});

	test('requires checkbox-only Testing items that are all ticked', () => {
		const replaceTesting = (lines: string) => VALID_BODY.replace('- [x] Lint checks passed', lines);
		assertFail(/all Testing tick boxes must be ticked/, { PR_BODY: replaceTesting('- [ ] Lint checks passed') });
		assertFail(/Testing items must be tick boxes/, { PR_BODY: replaceTesting('- Lint checks passed') });
		assertFail(/Testing tick box must describe a check/, { PR_BODY: replaceTesting('- [x] ') });
		assertFail(/Testing must contain at least one tick box item/, {
			PR_BODY: VALID_BODY.replace('- [x] Lint checks passed\n', ''),
		});
	});

	test('validates Summary content and limits', () => {
		assertFail(/Summary must not be empty/, {
			PR_BODY: VALID_BODY.replace('Adds the shared pull request quality gate.', ''),
		});
		assertFail(/Summary must be 600 characters or fewer/, {
			PR_BODY: VALID_BODY.replace('Adds the shared pull request quality gate.', 'a'.repeat(601)),
		});
		assertFail(/Summary must contain at most three bullets/, {
			PR_BODY: VALID_BODY.replace(
				'Adds the shared pull request quality gate.',
				['- one', '- two', '- three', '- four'].join('\n'),
			),
		});
	});

	test('validates Task and Requirements lines', () => {
		assertFail(/exactly one 'Task: TNNN'/, { PR_BODY: VALID_BODY.replace('Task: T001', '') });
		assertFail(/exactly one 'Task: TNNN'/, {
			PR_BODY: `${VALID_BODY}\nTask: T002\n`,
		});
		assertFail(/Task line must be TNNN or none/, { PR_BODY: VALID_BODY.replace('Task: T001', 'Task: later') });
		assertFail(/exactly one 'Requirements: \.\.\.'/, {
			PR_BODY: VALID_BODY.replace('Requirements: FR-1', ''),
		});
		assertFail(/Requirements line must list/, {
			PR_BODY: VALID_BODY.replace('Requirements: FR-1', 'Requirements: unknown'),
		});
	});

	test('enforces draft opening and accepts ready-for-review updates', () => {
		assertFail(/pull requests must be opened as drafts/, { PR_IS_DRAFT: 'false' });
		assertPass({ PR_IS_DRAFT: 'false', PR_ACTION: 'ready_for_review' });
	});

	test('ignores comments when validating required content', () => {
		const commentsOnly = [
			'<!--',
			'## 📝 Summary',
			'Task: T001',
			'Requirements: FR-1',
			'## 🧪 Testing',
			'- [x] Lint checks passed',
			'Closes #123',
			'-->',
		].join('\n');
		assertFail(/missing heading '## 📝 Summary'/, { PR_BODY: commentsOnly });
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
