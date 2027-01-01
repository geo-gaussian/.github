import assert from 'node:assert/strict';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'bun:test';
import { GhRunner, GitHubClient, type CommandRunner, type JsonObject } from '../scripts/org-policy/github.mjs';
import type { OrgRulesetPayload } from '../scripts/org-policy/policy.mjs';

class FakeRunner implements CommandRunner {
	readonly calls: Array<{ args: string[]; input?: string }> = [];
	private readonly responses: string[];
	constructor(...responses: string[]) {
		this.responses = responses;
	}
	run(args: string[], input?: string): string {
		this.calls.push({ args, input });
		return this.responses.shift() ?? '';
	}
}

const rulesetPayload: OrgRulesetPayload = {
	name: 'mainline',
	target: 'branch',
	enforcement: 'active',
	bypass_actors: [],
	conditions: {
		ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] },
		repository_name: { include: ['~ALL'], exclude: [] },
	},
	rules: [],
};

describe('GitHubClient', () => {
	it('reads repositories, rulesets and pages through gh api', () => {
		const runner = new FakeRunner(
			JSON.stringify({ name: 'demo', archived: false }),
			JSON.stringify([[{ name: 'one', archived: true }, { name: 'two' }]]),
			JSON.stringify([[{ id: 1, name: 'mainline' }]]),
			JSON.stringify({ id: 1, name: 'mainline' }),
		);
		const client = new GitHubClient(runner, 'geo-gaussian');

		assert.deepEqual(client.getRepository('demo'), { name: 'demo', archived: false });
		assert.deepEqual(client.listRepositories(), [
			{ name: 'one', archived: true },
			{ name: 'two', archived: false },
		]);
		assert.deepEqual(client.listRulesets(), [{ id: 1, name: 'mainline' }]);
		assert.deepEqual(client.getRuleset(1), { id: 1, name: 'mainline' });
		assert.deepEqual(runner.calls[0].args, ['api', 'repos/geo-gaussian/demo']);
	});

	it('writes repository, page and ruleset changes', () => {
		const runner = new FakeRunner();
		const client = new GitHubClient(runner, 'geo-gaussian');
		const patch: JsonObject = { allow_merge_commit: false };

		client.updateRepository('demo', patch);
		client.enablePages('demo');
		client.disablePages('demo');
		client.createRepository({ name: 'demo', private: false });
		client.createRuleset(rulesetPayload);
		client.updateRuleset(7, rulesetPayload);

		assert.deepEqual(runner.calls[0], {
			args: ['api', '--method', 'PATCH', '--input', '-', 'repos/geo-gaussian/demo'],
			input: JSON.stringify(patch),
		});
		assert.deepEqual(runner.calls[1].args, [
			'api',
			'--method',
			'POST',
			'--input',
			'-',
			'repos/geo-gaussian/demo/pages',
		]);
		assert.deepEqual(runner.calls[1].input, JSON.stringify({ build_type: 'workflow' }));
		assert.deepEqual(runner.calls[2].args, ['api', '--method', 'DELETE', 'repos/geo-gaussian/demo/pages']);
		assert.deepEqual(runner.calls[3], {
			args: ['api', '--method', 'POST', '--input', '-', 'orgs/geo-gaussian/repos'],
			input: JSON.stringify({ name: 'demo', private: false }),
		});
		assert.deepEqual(runner.calls[4].args, ['api', '--method', 'POST', '--input', '-', 'orgs/geo-gaussian/rulesets']);
		assert.deepEqual(runner.calls[5].args, ['api', '--method', 'PUT', '--input', '-', 'orgs/geo-gaussian/rulesets/7']);
	});

	it('handles empty responses and rejects malformed responses', () => {
		const emptyClient = new GitHubClient(new FakeRunner(''), 'geo-gaussian');
		assert.throws(() => emptyClient.getRepository('demo'), /Expected repository/);

		const arrayClient = new GitHubClient(new FakeRunner('{}'), 'geo-gaussian');
		assert.throws(() => arrayClient.listRepositories(), /Expected a JSON array/);

		const missingName = new GitHubClient(new FakeRunner(JSON.stringify([{ archived: false }])), 'geo-gaussian');
		assert.throws(() => missingName.listRepositories(), /missing a name/);

		const missingId = new GitHubClient(new FakeRunner(JSON.stringify([{ name: 'mainline' }])), 'geo-gaussian');
		assert.throws(() => missingId.listRulesets(), /missing its id or name/);

		const invalidJson = new GitHubClient(new FakeRunner('not-json'), 'geo-gaussian');
		assert.throws(() => invalidJson.getRepository('demo'));
	});
});

describe('GhRunner', () => {
	it('runs gh commands and wraps failures', async () => {
		const tempDir = await mkdtemp(path.join(os.tmpdir(), 'fake-gh-'));
		const originalPath = process.env.PATH ?? '';
		const script = path.join(tempDir, 'gh');
		await writeFile(script, '#!/bin/sh\nif [ "$1" = "fail" ]; then echo "denied" >&2; exit 2; fi\nprintf "ok"\n');
		await chmod(script, 0o755);
		process.env.PATH = `${tempDir}${path.delimiter}${originalPath}`;
		try {
			assert.equal(new GhRunner().run(['success']), 'ok');
			assert.throws(() => new GhRunner().run(['fail']), /gh fail failed/);
		} finally {
			process.env.PATH = originalPath;
			await rm(tempDir, { recursive: true, force: true });
		}
	});
});
