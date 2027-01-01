import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'bun:test';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import {
	applyRulesetCommand,
	auditRepositoriesCommand,
	configureRepositoryCommand,
	consoleIO,
	createRepositoryCommand,
	parseRepositoryName,
	type CommandIO,
} from '../scripts/org-policy/commands.mjs';
import type { JsonObject, PolicyClient, RepositorySummary, RulesetSummary } from '../scripts/org-policy/github.mjs';
import {
	diffRepositorySettings,
	loadPolicy,
	REPOSITORY_SETTING_LABELS,
	repositoryApiSettings,
	repositoryPatch,
	rulesetApiPayload,
	rulesetsDiffer,
	validatePolicy,
	type OrgRulesetPayload,
	type Policy,
} from '../scripts/org-policy/policy.mjs';

const policyPath = fileURLToPath(new URL('../policy.yaml', import.meta.url));
const scriptPath = fileURLToPath(new URL('../scripts/org-policy.ts', import.meta.url));
const basePolicy = loadPolicy(policyPath);

function clonePolicy(): Policy {
	return JSON.parse(JSON.stringify(basePolicy)) as Policy;
}

function createIO(): { io: CommandIO; logs: string[]; errors: string[] } {
	const logs: string[] = [];
	const errors: string[] = [];
	return {
		logs,
		errors,
		io: {
			log: (message) => logs.push(message),
			error: (message) => errors.push(message),
		},
	};
}

class FakeClient implements PolicyClient {
	readonly organisation: string;
	readonly repositories = new Map<string, JsonObject>();
	readonly rulesets: JsonObject[] = [];
	readonly createdRepositories: JsonObject[] = [];
	readonly updatedRepositories: Array<{ name: string; patch: JsonObject }> = [];
	readonly enabledPages: string[] = [];
	readonly disabledPages: string[] = [];
	readonly createdRulesets: OrgRulesetPayload[] = [];
	readonly updatedRulesets: Array<{ id: number; payload: OrgRulesetPayload }> = [];
	createdRepositoryTemplate: JsonObject = {
		...repositoryApiSettings(basePolicy.repositoryDefaults),
	};

	constructor(organisation: string = basePolicy.organisation) {
		this.organisation = organisation;
	}

	setRepository(name: string, overrides: JsonObject = {}, archived = false): void {
		this.repositories.set(name, {
			name,
			...repositoryApiSettings(basePolicy.repositoryDefaults),
			...overrides,
			archived,
		});
	}

	setRulesets(...rulesets: JsonObject[]): void {
		this.rulesets.push(...rulesets);
	}

	getRepository(name: string): JsonObject {
		const repository = this.repositories.get(name);
		if (!repository) throw new Error(`Missing repository ${name}.`);
		return repository;
	}

	updateRepository(name: string, patch: JsonObject): void {
		const repository = this.repositories.get(name);
		if (!repository) throw new Error(`Missing repository ${name}.`);
		Object.assign(repository, patch);
		this.updatedRepositories.push({ name, patch });
	}

	enablePages(name: string): void {
		const repository = this.repositories.get(name);
		if (repository) repository.has_pages = true;
		this.enabledPages.push(name);
	}

	disablePages(name: string): void {
		const repository = this.repositories.get(name);
		if (repository) repository.has_pages = false;
		this.disabledPages.push(name);
	}

	listRepositories(): RepositorySummary[] {
		return [...this.repositories.entries()].map(([name, repository]) => ({
			name,
			archived: repository.archived === true,
		}));
	}

	createRepository(payload: JsonObject): void {
		this.createdRepositories.push(payload);
		const name = typeof payload.name === 'string' ? payload.name : '';
		this.repositories.set(name, { name, ...this.createdRepositoryTemplate, archived: false });
	}

	listRulesets(): RulesetSummary[] {
		return this.rulesets.map((ruleset) => ({
			id: Number(ruleset.id),
			name: String(ruleset.name),
		}));
	}

	getRuleset(id: number): JsonObject {
		const ruleset = this.rulesets.find((entry) => entry.id === id);
		if (!ruleset) throw new Error(`Missing ruleset ${id}.`);
		return ruleset;
	}

	createRuleset(payload: OrgRulesetPayload): void {
		this.createdRulesets.push(payload);
		this.rulesets.push({ id: this.rulesets.length + 1, ...payload });
	}

	updateRuleset(id: number, payload: OrgRulesetPayload): void {
		this.updatedRulesets.push({ id, payload });
		const index = this.rulesets.findIndex((entry) => entry.id === id);
		if (index < 0) throw new Error(`Missing ruleset ${id}.`);
		this.rulesets[index] = { id, ...payload };
	}
}

describe('policy parsing and translation', () => {
	it('loads the checked-in policy with the agreed defaults', () => {
		assert.equal(basePolicy.organisation, 'geo-gaussian');
		assert.equal(basePolicy.ruleset.name, 'mainline');
		assert.equal(basePolicy.ruleset.enforcement, 'active');
		assert.equal(basePolicy.ruleset.pullRequest.requiredApprovingReviewCount, 0);
		assert.equal(basePolicy.ruleset.requiredSignatures, false);
		assert.deepEqual(basePolicy.ruleset.pullRequest.allowedMergeMethods, ['squash']);
		assert.deepEqual(basePolicy.repositoryDefaults, {
			allowSquashMerge: true,
			allowMergeCommit: false,
			allowRebaseMerge: false,
			squashMergeCommitTitle: 'PR_TITLE',
			squashMergeCommitMessage: 'PR_BODY',
			deleteBranchOnMerge: true,
			pullRequestCreationPolicy: 'collaborators_only',
			projectsEnabled: true,
			pagesEnabled: true,
			wikisEnabled: false,
			discussionsEnabled: true,
		});
	});

	it('translates the ruleset to a GitHub payload and omits disabled rules', () => {
		const payload = rulesetApiPayload(basePolicy.ruleset);
		assert.equal(payload.target, 'branch');
		assert.deepEqual(payload.bypass_actors, []);
		assert.deepEqual(payload.conditions, {
			ref_name: { include: ['~DEFAULT_BRANCH'], exclude: [] },
			repository_name: { include: ['~ALL'], exclude: [] },
		});
		assert.deepEqual(
			payload.rules.map((rule) => rule.type),
			['deletion', 'non_fast_forward', 'pull_request'],
		);
		assert.deepEqual(payload.rules[2], {
			type: 'pull_request',
			parameters: {
				allowed_merge_methods: ['squash'],
				required_approving_review_count: 0,
				dismiss_stale_reviews_on_push: false,
				require_code_owner_review: false,
				require_last_push_approval: false,
				required_review_thread_resolution: false,
			},
		});
	});

	it('includes required_signatures only when enabled and applies review overrides', () => {
		const policy = clonePolicy();
		policy.ruleset.requiredSignatures = true;
		policy.ruleset.pullRequest.requiredApprovingReviewCount = 2;
		const payload = rulesetApiPayload(policy.ruleset);
		assert.deepEqual(
			payload.rules.map((rule) => rule.type),
			['deletion', 'non_fast_forward', 'required_signatures', 'pull_request'],
		);
		const pullRequest = payload.rules[3];
		assert.equal(pullRequest.type, 'pull_request');
		if (pullRequest.type === 'pull_request') {
			assert.equal(pullRequest.parameters.required_approving_review_count, 2);
		}
	});

	it('translates repository defaults to GitHub API settings', () => {
		assert.deepEqual(repositoryApiSettings(basePolicy.repositoryDefaults), {
			allow_squash_merge: true,
			allow_merge_commit: false,
			allow_rebase_merge: false,
			squash_merge_commit_title: 'PR_TITLE',
			squash_merge_commit_message: 'PR_BODY',
			delete_branch_on_merge: true,
			pull_request_creation_policy: 'collaborators_only',
			has_projects: true,
			has_pages: true,
			has_wiki: false,
			has_discussions: true,
		});
	});

	it('rejects unknown keys and invalid values', () => {
		const content = readFileSync(policyPath, 'utf8');
		const withPolicy = (next: string) => parse(next, { uniqueKeys: true }) as unknown;

		assert.throws(
			() => validatePolicy(withPolicy(content.replace('required-signatures: false', 'required-signature: false'))),
			/unknown key/,
		);
		assert.throws(
			() =>
				validatePolicy(
					withPolicy(content.replace('required-approving-review-count: 0', 'required-approving-review-count: 11')),
				),
			/between 0 and 10/,
		);
		assert.throws(
			() => validatePolicy(withPolicy(content.replace('allow-squash-merge: true', 'allow-squash-merge: false'))),
			/must include a merge method enabled in repository-defaults/,
		);
		assert.throws(
			() =>
				validatePolicy(
					withPolicy(content.replace('squash-merge-commit-title: PR_TITLE', 'squash-merge-commit-title: BAD')),
				),
			/must be one of/,
		);
		assert.throws(
			() => validatePolicy(withPolicy(content.replace("include: ['~ALL']", 'include: []'))),
			/at least one pattern/,
		);
		assert.throws(
			() => validatePolicy(withPolicy(content.replace('allowed-merge-methods: [squash]', 'allowed-merge-methods: []'))),
			/at least one merge method/,
		);
		assert.throws(
			() =>
				validatePolicy(
					withPolicy(content.replace('allowed-merge-methods: [squash]', 'allowed-merge-methods: [squash, squash]')),
				),
			/must not contain duplicates/,
		);
		assert.throws(
			() => validatePolicy(withPolicy(content.replace('organisation: geo-gaussian', 'organisation: geo_gaussian'))),
			/valid GitHub organisation login/,
		);
	});

	it('rejects malformed policy YAML files', async () => {
		const tempDir = await mkdtemp(path.join(os.tmpdir(), 'org-policy-'));
		try {
			const invalid = path.join(tempDir, 'policy.yaml');
			await writeFile(invalid, 'organisation: [unclosed\n');
			assert.throws(() => loadPolicy(invalid), /Invalid policy YAML/);
		} finally {
			await rm(tempDir, { recursive: true, force: true });
		}
	});
});

describe('repository diffing', () => {
	it('maps API setting keys to kebab-case policy labels', () => {
		assert.deepEqual(REPOSITORY_SETTING_LABELS, {
			allow_squash_merge: 'allow-squash-merge',
			allow_merge_commit: 'allow-merge-commit',
			allow_rebase_merge: 'allow-rebase-merge',
			squash_merge_commit_title: 'squash-merge-commit-title',
			squash_merge_commit_message: 'squash-merge-commit-message',
			delete_branch_on_merge: 'delete-branch-on-merge',
			pull_request_creation_policy: 'pull-request-creation-policy',
			has_projects: 'projects-enabled',
			has_pages: 'pages-enabled',
			has_wiki: 'wikis-enabled',
			has_discussions: 'discussions-enabled',
		});
	});

	it('returns no differences when settings already match', () => {
		const desired = repositoryApiSettings(basePolicy.repositoryDefaults);
		assert.deepEqual(diffRepositorySettings({ ...desired }, desired), []);
	});

	it('returns only changed settings and builds a minimal patch', () => {
		const desired = repositoryApiSettings(basePolicy.repositoryDefaults);
		const current = {
			...desired,
			allow_merge_commit: true,
			squash_merge_commit_message: 'COMMIT_MESSAGES',
			has_pages: false,
		};
		const diffs = diffRepositorySettings(current, desired);
		assert.deepEqual(
			diffs.map((diff) => diff.key),
			['allow_merge_commit', 'squash_merge_commit_message', 'has_pages'],
		);
		assert.deepEqual(repositoryPatch(diffs), {
			allow_merge_commit: false,
			squash_merge_commit_message: 'PR_BODY',
		});
	});
});

describe('ruleset comparison', () => {
	it('ignores API-added fields and rule ordering', () => {
		const desired = rulesetApiPayload(basePolicy.ruleset);
		const existing = {
			...desired,
			id: 42,
			source: 'organisation',
			rules: [...desired.rules].reverse(),
		};
		assert.equal(rulesetsDiffer(existing, desired), false);
	});

	it('detects changed rules, parameters and bypass actors', () => {
		const desired = rulesetApiPayload(basePolicy.ruleset);
		const signedPolicy = clonePolicy();
		signedPolicy.ruleset.requiredSignatures = true;
		const signedDesired = rulesetApiPayload(signedPolicy.ruleset);
		assert.equal(rulesetsDiffer(desired, signedDesired), true);

		const weakMerge = structuredClone(desired);
		const pullRequest = weakMerge.rules.find((rule) => rule.type === 'pull_request');
		assert.ok(pullRequest);
		if (pullRequest?.type === 'pull_request') {
			pullRequest.parameters.allowed_merge_methods = ['merge', 'squash'];
		}
		assert.equal(rulesetsDiffer(weakMerge, desired), true);
		assert.equal(
			rulesetsDiffer(
				{ ...desired, bypass_actors: [{ actor_id: 1, actor_type: 'Team', bypass_mode: 'always' }] },
				desired,
			),
			true,
		);
	});
});

describe('ruleset malformed shapes', () => {
	it('detects non-array rules and non-object structures', () => {
		const desired = rulesetApiPayload(basePolicy.ruleset);
		assert.equal(rulesetsDiffer({ ...desired, rules: null }, desired), true);
		assert.equal(rulesetsDiffer({ ...desired, conditions: null }, desired), true);
		assert.equal(rulesetsDiffer({ ...desired, bypass_actors: null }, desired), true);
	});
});

describe('CLI commands', () => {
	it('creates, updates and skips unchanged rulesets', () => {
		const client = new FakeClient();
		const { io, logs } = createIO();

		assert.equal(applyRulesetCommand(client, basePolicy, { dryRun: true }, io), 0);
		assert.equal(client.createdRulesets.length, 0);
		assert.match(logs.join('\n'), /would create/);

		assert.equal(applyRulesetCommand(client, basePolicy, {}, io), 0);
		assert.equal(client.createdRulesets.length, 1);

		logs.length = 0;
		assert.equal(applyRulesetCommand(client, basePolicy, {}, io), 0);
		assert.equal(client.updatedRulesets.length, 0);
		assert.match(logs.join('\n'), /up to date/);

		const withSignatures = clonePolicy();
		withSignatures.ruleset.requiredSignatures = true;
		logs.length = 0;
		assert.equal(applyRulesetCommand(client, withSignatures, { dryRun: true }, io), 0);
		assert.equal(client.updatedRulesets.length, 0);
		assert.match(logs.join('\n'), /would update/);

		assert.equal(applyRulesetCommand(client, withSignatures, {}, io), 0);
		assert.equal(client.updatedRulesets.length, 1);
		assert.equal(client.updatedRulesets[0].id, 1);
		assert.ok(client.updatedRulesets[0].payload.rules.some((rule) => rule.type === 'required_signatures'));
	});

	it('updates an existing ruleset by id', () => {
		const client = new FakeClient();
		const desired = rulesetApiPayload(basePolicy.ruleset);
		client.setRulesets({
			id: 7,
			...structuredClone(desired),
			rules: desired.rules.filter((rule) => rule.type !== 'non_fast_forward'),
		});
		const { io } = createIO();

		assert.equal(applyRulesetCommand(client, basePolicy, {}, io), 0);
		assert.equal(client.updatedRulesets.length, 1);
		assert.equal(client.updatedRulesets[0].id, 7);
	});

	it('configures a repository idempotently and respects dry-run', () => {
		const client = new FakeClient();
		client.setRepository('demo', {
			allow_merge_commit: true,
			squash_merge_commit_message: 'COMMIT_MESSAGES',
			has_pages: false,
		});
		const { io, logs } = createIO();

		assert.equal(configureRepositoryCommand(client, basePolicy, 'geo-gaussian/demo', { dryRun: true }, io), 0);
		assert.equal(client.updatedRepositories.length, 0);
		assert.equal(client.enabledPages.length, 0);
		const dryRunOutput = logs.join('\n');
		assert.match(dryRunOutput, /Dry run/);
		assert.match(dryRunOutput, /allow-merge-commit: true -> false/);
		assert.match(dryRunOutput, /squash-merge-commit-message: "COMMIT_MESSAGES" -> "PR_BODY"/);
		assert.match(dryRunOutput, /pages-enabled: false -> true/);
		assert.doesNotMatch(dryRunOutput, /allow_merge_commit|has_pages|squash_merge_commit_message/);

		logs.length = 0;
		assert.equal(configureRepositoryCommand(client, basePolicy, 'geo-gaussian/demo', {}, io), 0);
		assert.equal(client.updatedRepositories.length, 1);
		assert.deepEqual(client.updatedRepositories[0].patch, {
			allow_merge_commit: false,
			squash_merge_commit_message: 'PR_BODY',
		});
		assert.deepEqual(client.enabledPages, ['demo']);

		assert.deepEqual(
			diffRepositorySettings(client.getRepository('demo'), repositoryApiSettings(basePolicy.repositoryDefaults)),
			[],
		);

		logs.length = 0;
		assert.equal(configureRepositoryCommand(client, basePolicy, 'geo-gaussian/demo', {}, io), 0);
		assert.equal(client.updatedRepositories.length, 1);
		assert.equal(client.enabledPages.length, 1);
		assert.match(logs.join('\n'), /already configured/);
	});

	it('disables Pages when pages-enabled is false', () => {
		const client = new FakeClient();
		client.setRepository('demo');
		const policy = clonePolicy();
		policy.repositoryDefaults.pagesEnabled = false;
		const { io } = createIO();

		assert.equal(configureRepositoryCommand(client, policy, 'demo', {}, io), 0);
		assert.deepEqual(client.updatedRepositories, []);
		assert.deepEqual(client.disabledPages, ['demo']);
		assert.equal(client.getRepository('demo').has_pages, false);
	});

	it('accepts bare or organisation-qualified repository names', () => {
		assert.equal(parseRepositoryName('demo', 'geo-gaussian'), 'demo');
		assert.equal(parseRepositoryName('geo-gaussian/demo', 'geo-gaussian'), 'demo');
		assert.throws(() => parseRepositoryName('other/demo', 'geo-gaussian'), /Repository must be/);
	});

	it('creates a repository and applies defaults, with a dry-run mode', () => {
		const client = new FakeClient();
		client.createdRepositoryTemplate = {
			...repositoryApiSettings(basePolicy.repositoryDefaults),
			allow_merge_commit: true,
			has_pages: false,
		};
		const { io, logs } = createIO();

		assert.equal(
			createRepositoryCommand(
				client,
				basePolicy,
				'new-repo',
				{ visibility: 'public', description: 'New project', dryRun: true },
				io,
			),
			0,
		);
		assert.equal(client.createdRepositories.length, 0);
		assert.match(logs.join('\n'), /would create public repository geo-gaussian\/new-repo/);

		logs.length = 0;
		assert.equal(
			createRepositoryCommand(client, basePolicy, 'new-repo', { visibility: 'public', description: 'New project' }, io),
			0,
		);
		assert.deepEqual(client.createdRepositories, [{ name: 'new-repo', private: false, description: 'New project' }]);
		assert.deepEqual(client.updatedRepositories, [{ name: 'new-repo', patch: { allow_merge_commit: false } }]);
		assert.deepEqual(client.enabledPages, ['new-repo']);
	});

	it('audits existing repositories, skips archived ones and fixes drift with --fix', () => {
		const client = new FakeClient();
		client.setRepository('healthy');
		client.setRepository('drifting', {
			allow_merge_commit: true,
			squash_merge_commit_title: 'COMMIT_OR_PR_TITLE',
			has_pages: false,
		});
		client.setRepository('archived-drift', { allow_merge_commit: true }, true);
		const { io, logs } = createIO();

		assert.equal(auditRepositoriesCommand(client, basePolicy, {}, io), 1);
		assert.equal(client.updatedRepositories.length, 0);
		const output = logs.join('\n');
		assert.match(output, /Skipping 1 archived repository/);
		assert.match(output, /geo-gaussian\/healthy: ok/);
		assert.match(output, /geo-gaussian\/drifting: drift/);
		assert.doesNotMatch(output, /archived-drift: drift/);

		logs.length = 0;
		assert.equal(auditRepositoriesCommand(client, basePolicy, { fix: true }, io), 0);
		assert.deepEqual(client.updatedRepositories, [
			{
				name: 'drifting',
				patch: {
					allow_merge_commit: false,
					squash_merge_commit_title: 'PR_TITLE',
				},
			},
		]);
		assert.deepEqual(client.enabledPages, ['drifting']);
		assert.match(logs.join('\n'), /Fixed drift in 1 repository/);
		assert.deepEqual(
			diffRepositorySettings(client.getRepository('drifting'), repositoryApiSettings(basePolicy.repositoryDefaults)),
			[],
		);
	});

	it('reports clean audits when no settings drift', () => {
		const client = new FakeClient();
		client.setRepository('healthy');
		const { io, logs } = createIO();
		assert.equal(auditRepositoriesCommand(client, basePolicy, {}, io), 0);
		assert.match(logs.join('\n'), /No drift detected/);
	});

	it('rejects invalid repository names', () => {
		const client = new FakeClient();
		const { io } = createIO();
		assert.throws(
			() => createRepositoryCommand(client, basePolicy, 'bad name', { visibility: 'public' }, io),
			/Invalid repository name/,
		);
	});

	it('reports repository audit failures', () => {
		const client = new FakeClient();
		client.setRepository('broken');
		client.getRepository = () => {
			throw 'audit failure';
		};
		const { io, errors } = createIO();
		assert.equal(auditRepositoriesCommand(client, basePolicy, {}, io), 1);
		assert.match(errors.join('\n'), /Audit failed for 1 repository/);
	});
});

describe('console IO', () => {
	it('writes through console log and error', () => {
		const originalLog = console.log;
		const originalError = console.error;
		const output: string[] = [];
		console.log = ((...args: unknown[]) => {
			output.push(String(args[0]));
		}) as typeof console.log;
		console.error = ((...args: unknown[]) => {
			output.push(String(args[0]));
		}) as typeof console.error;
		try {
			consoleIO.log('hello');
			consoleIO.error('problem');
			assert.deepEqual(output, ['hello', 'problem']);
		} finally {
			console.log = originalLog;
			console.error = originalError;
		}
	});
});

describe('CLI help', () => {
	it('advertises kebab-case flags', () => {
		const rulesetHelp = execFileSync(process.execPath, [scriptPath, 'ruleset', 'apply', '--help'], {
			encoding: 'utf8',
		});
		assert.match(rulesetHelp, /--dry-run/);
		assert.match(rulesetHelp, /--policy <path>/);
		assert.match(rulesetHelp, /--required-approving-review-count <count>/);
		assert.match(rulesetHelp, /--required-signatures <boolean>/);

		const rulesetHelpWithSeparator = execFileSync(process.execPath, [scriptPath, 'ruleset', 'apply', '--', '--help'], {
			encoding: 'utf8',
		});
		assert.match(rulesetHelpWithSeparator, /--dry-run/);

		const createHelp = execFileSync(process.execPath, [scriptPath, 'repo', 'create', '--help'], {
			encoding: 'utf8',
		});
		assert.match(createHelp, /--visibility <visibility>/);
		assert.match(createHelp, /--description <description>/);
		assert.match(createHelp, /--dry-run/);
	});
});
