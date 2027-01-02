import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, test } from 'bun:test';
import { parse } from 'yaml';
import { readFixture, renderFixture } from './fixtures.mjs';

const moduleRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(moduleRoot, '.github/actions/pull-request-description/pull-request-description.sh');

interface BodyValues {
	summary?: string;
	tracking?: string;
	testing?: string;
	evidence?: string;
	impact?: string;
	references?: string;
}

interface Defaults {
	title: string;
	project: string;
	author: string;
	'is-draft': string;
	action: string;
	body: Required<BodyValues>;
}

interface Case {
	name: string;
	expect?: 'pass' | 'fail';
	error?: string;
	stdout?: string;
	title?: string;
	project?: string | null;
	author?: string;
	'is-draft'?: string;
	action?: string;
	template?: string;
	body?: BodyValues;
}

const data = parse(readFixture('pull-request-description/cases.yaml')) as { defaults: Defaults; cases: Case[] };

function renderBody(testCase: Case): string {
	if (testCase.template) {
		return readFixture(`pull-request-description/${testCase.template}`);
	}
	const fields: Required<BodyValues> = { ...data.defaults.body, ...testCase.body };
	return renderFixture('pull-request-description/body.md.template', {
		summary: fields.summary,
		tracking: fields.tracking,
		testing: fields.testing,
		evidence: fields.evidence,
		impact: fields.impact,
		references: fields.references,
	});
}

function runScript(testCase: Case) {
	const directory = mkdtempSync(path.join(os.tmpdir(), 'geo-pr-description-'));
	try {
		const project = 'project' in testCase ? testCase.project : data.defaults.project;
		if (project !== null && project !== undefined) {
			writeFileSync(
				path.join(directory, 'project.yaml'),
				renderFixture('pull-request-description/project.yaml.template', { key: project }),
			);
		}
		return spawnSync('sh', [scriptPath], {
			cwd: directory,
			encoding: 'utf8',
			env: {
				PATH: process.env.PATH ?? '/usr/bin:/bin',
				PR_TITLE: testCase.title ?? data.defaults.title,
				PR_BODY: renderBody(testCase),
				PR_AUTHOR: testCase.author ?? data.defaults.author,
				PR_IS_DRAFT: testCase['is-draft'] ?? data.defaults['is-draft'],
				PR_ACTION: testCase.action ?? data.defaults.action,
			},
		});
	} finally {
		rmSync(directory, { recursive: true, force: true });
	}
}

describe('pull request description validation', () => {
	for (const testCase of data.cases) {
		test(testCase.name, () => {
			const result = runScript(testCase);
			if (testCase.expect === 'fail') {
				assert.notEqual(result.status, 0, result.stdout);
				assert.ok(testCase.error, `missing expected error pattern for ${testCase.name}`);
				assert.match(result.stderr, new RegExp(testCase.error));
				return;
			}
			assert.equal(result.status, 0, result.stderr);
			assert.match(result.stdout, new RegExp(testCase.stdout ?? '^PASS:'));
		});
	}
});
