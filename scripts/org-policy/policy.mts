import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export type Enforcement = 'active' | 'disabled' | 'evaluate';
export type MergeMethod = 'merge' | 'squash' | 'rebase';
export type PullRequestCreationPolicy = 'all' | 'collaborators_only';
export type SquashMergeCommitTitle = 'PR_TITLE' | 'COMMIT_OR_PR_TITLE';
export type SquashMergeCommitMessage = 'PR_BODY' | 'COMMIT_MESSAGES' | 'BLANK';

export interface PatternCondition {
  include: string[];
  exclude: string[];
}

export interface PullRequestPolicy {
  allowedMergeMethods: MergeMethod[];
  requiredApprovingReviewCount: number;
  dismissStaleReviewsOnPush: boolean;
  requireCodeOwnerReview: boolean;
  requireLastPushApproval: boolean;
  requiredReviewThreadResolution: boolean;
}

export interface RulesetPolicy {
  name: string;
  enforcement: Enforcement;
  repositories: PatternCondition;
  branches: PatternCondition;
  pullRequest: PullRequestPolicy;
  blockDeletions: boolean;
  blockForcePushes: boolean;
  requiredSignatures: boolean;
}

export interface RepositoryDefaults {
  allowSquashMerge: boolean;
  allowMergeCommit: boolean;
  allowRebaseMerge: boolean;
  squashMergeCommitTitle: SquashMergeCommitTitle;
  squashMergeCommitMessage: SquashMergeCommitMessage;
  deleteBranchOnMerge: boolean;
  pullRequestCreationPolicy: PullRequestCreationPolicy;
  projectsEnabled: boolean;
  pagesEnabled: boolean;
  wikisEnabled: boolean;
  discussionsEnabled: boolean;
}

export interface Policy {
  organisation: string;
  ruleset: RulesetPolicy;
  repositoryDefaults: RepositoryDefaults;
}

export interface RepositoryApiSettings {
  allow_squash_merge: boolean;
  allow_merge_commit: boolean;
  allow_rebase_merge: boolean;
  squash_merge_commit_title: SquashMergeCommitTitle;
  squash_merge_commit_message: SquashMergeCommitMessage;
  delete_branch_on_merge: boolean;
  pull_request_creation_policy: PullRequestCreationPolicy;
  has_projects: boolean;
  has_pages: boolean;
  has_wiki: boolean;
  has_discussions: boolean;
}

export type RepositorySettingKey = keyof RepositoryApiSettings;

export const REPOSITORY_SETTING_KEYS: readonly RepositorySettingKey[] = [
  'allow_squash_merge',
  'allow_merge_commit',
  'allow_rebase_merge',
  'squash_merge_commit_title',
  'squash_merge_commit_message',
  'delete_branch_on_merge',
  'pull_request_creation_policy',
  'has_projects',
  'has_pages',
  'has_wiki',
  'has_discussions',
];

export const REPOSITORY_SETTING_LABELS: Record<RepositorySettingKey, string> = {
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
};

export interface RepositorySettingDiff {
  key: RepositorySettingKey;
  expected: RepositoryApiSettings[RepositorySettingKey];
  actual: unknown;
}

export interface PullRequestRule {
  type: 'pull_request';
  parameters: {
    allowed_merge_methods: MergeMethod[];
    required_approving_review_count: number;
    dismiss_stale_reviews_on_push: boolean;
    require_code_owner_review: boolean;
    require_last_push_approval: boolean;
    required_review_thread_resolution: boolean;
  };
}

export type RulesetRule =
  | { type: 'deletion' }
  | { type: 'non_fast_forward' }
  | { type: 'required_signatures' }
  | PullRequestRule;

export interface OrgRulesetPayload {
  name: string;
  target: 'branch';
  enforcement: Enforcement;
  bypass_actors: [];
  conditions: {
    ref_name: PatternCondition;
    repository_name: PatternCondition;
  };
  rules: RulesetRule[];
}

type UnknownRecord = Record<string, unknown>;

const ENFORCEMENTS: readonly Enforcement[] = ['active', 'disabled', 'evaluate'];
const MERGE_METHODS: readonly MergeMethod[] = ['merge', 'squash', 'rebase'];
const PULL_REQUEST_CREATION_POLICIES: readonly PullRequestCreationPolicy[] = [
  'all',
  'collaborators_only',
];
const SQUASH_MERGE_COMMIT_TITLES: readonly SquashMergeCommitTitle[] = [
  'PR_TITLE',
  'COMMIT_OR_PR_TITLE',
];
const SQUASH_MERGE_COMMIT_MESSAGES: readonly SquashMergeCommitMessage[] = [
  'PR_BODY',
  'COMMIT_MESSAGES',
  'BLANK',
];

function fail(path: string, message: string): never {
  throw new Error(`Invalid policy: ${path} ${message}`);
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function expectRecord(value: unknown, path: string): UnknownRecord {
  if (!isRecord(value)) fail(path, 'must be a mapping.');
  return value;
}

function expectKeys(value: UnknownRecord, allowed: readonly string[], path: string): void {
  const keys = Object.keys(value);
  const unknownKeys = keys.filter((key) => !allowed.includes(key));
  if (unknownKeys.length > 0) fail(path, `contains unknown key(s): ${unknownKeys.join(', ')}.`);
  const missingKeys = allowed.filter((key) => !keys.includes(key));
  if (missingKeys.length > 0) fail(path, `is missing key(s): ${missingKeys.join(', ')}.`);
}

function expectString(value: unknown, path: string): string {
  if (typeof value !== 'string' || value.trim() === '') fail(path, 'must be a non-empty string.');
  return value;
}

function expectBoolean(value: unknown, path: string): boolean {
  if (typeof value !== 'boolean') fail(path, 'must be a boolean.');
  return value;
}

function expectInteger(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    fail(path, `must be an integer between ${min} and ${max}.`);
  }
  return value;
}

function expectEnum<T extends string>(value: unknown, allowed: readonly T[], path: string): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    fail(path, `must be one of: ${allowed.join(', ')}.`);
  }
  return value as T;
}

function expectStringArray(value: unknown, path: string): string[] {
  if (!Array.isArray(value)) fail(path, 'must be a list of strings.');
  return value.map((item, index) => expectString(item, `${path}[${index}]`));
}

function validatePatternCondition(
  value: unknown,
  path: string,
  requireInclude: boolean,
): PatternCondition {
  const record = expectRecord(value, path);
  expectKeys(record, ['include', 'exclude'], path);
  const include = expectStringArray(record.include, `${path}.include`);
  const exclude = expectStringArray(record.exclude, `${path}.exclude`);
  if (requireInclude && include.length === 0) {
    fail(`${path}.include`, 'must contain at least one pattern.');
  }
  return { include, exclude };
}

function validatePullRequestPolicy(value: unknown, path: string): PullRequestPolicy {
  const record = expectRecord(value, path);
  expectKeys(
    record,
    [
      'allowed-merge-methods',
      'required-approving-review-count',
      'dismiss-stale-reviews-on-push',
      'require-code-owner-review',
      'require-last-push-approval',
      'required-review-thread-resolution',
    ],
    path,
  );

  const allowedMergeMethods = expectStringArray(
    record['allowed-merge-methods'],
    `${path}.allowed-merge-methods`,
  ).map((method, index) =>
    expectEnum(method, MERGE_METHODS, `${path}.allowed-merge-methods[${index}]`),
  );
  if (allowedMergeMethods.length === 0) {
    fail(`${path}.allowed-merge-methods`, 'must contain at least one merge method.');
  }
  if (new Set(allowedMergeMethods).size !== allowedMergeMethods.length) {
    fail(`${path}.allowed-merge-methods`, 'must not contain duplicates.');
  }

  return {
    allowedMergeMethods,
    requiredApprovingReviewCount: expectInteger(
      record['required-approving-review-count'],
      `${path}.required-approving-review-count`,
      0,
      10,
    ),
    dismissStaleReviewsOnPush: expectBoolean(
      record['dismiss-stale-reviews-on-push'],
      `${path}.dismiss-stale-reviews-on-push`,
    ),
    requireCodeOwnerReview: expectBoolean(
      record['require-code-owner-review'],
      `${path}.require-code-owner-review`,
    ),
    requireLastPushApproval: expectBoolean(
      record['require-last-push-approval'],
      `${path}.require-last-push-approval`,
    ),
    requiredReviewThreadResolution: expectBoolean(
      record['required-review-thread-resolution'],
      `${path}.required-review-thread-resolution`,
    ),
  };
}

function validateRulesetPolicy(value: unknown): RulesetPolicy {
  const record = expectRecord(value, 'ruleset');
  expectKeys(
    record,
    [
      'name',
      'enforcement',
      'repositories',
      'branches',
      'pull-request',
      'block-deletions',
      'block-force-pushes',
      'required-signatures',
    ],
    'ruleset',
  );

  return {
    name: expectString(record.name, 'ruleset.name'),
    enforcement: expectEnum(record.enforcement, ENFORCEMENTS, 'ruleset.enforcement'),
    repositories: validatePatternCondition(record.repositories, 'ruleset.repositories', true),
    branches: validatePatternCondition(record.branches, 'ruleset.branches', true),
    pullRequest: validatePullRequestPolicy(record['pull-request'], 'ruleset.pull-request'),
    blockDeletions: expectBoolean(record['block-deletions'], 'ruleset.block-deletions'),
    blockForcePushes: expectBoolean(record['block-force-pushes'], 'ruleset.block-force-pushes'),
    requiredSignatures: expectBoolean(record['required-signatures'], 'ruleset.required-signatures'),
  };
}

function validateRepositoryDefaults(value: unknown): RepositoryDefaults {
  const record = expectRecord(value, 'repository-defaults');
  expectKeys(
    record,
    [
      'allow-squash-merge',
      'allow-merge-commit',
      'allow-rebase-merge',
      'squash-merge-commit-title',
      'squash-merge-commit-message',
      'delete-branch-on-merge',
      'pull-request-creation-policy',
      'projects-enabled',
      'pages-enabled',
      'wikis-enabled',
      'discussions-enabled',
    ],
    'repository-defaults',
  );

  return {
    allowSquashMerge: expectBoolean(
      record['allow-squash-merge'],
      'repository-defaults.allow-squash-merge',
    ),
    allowMergeCommit: expectBoolean(
      record['allow-merge-commit'],
      'repository-defaults.allow-merge-commit',
    ),
    allowRebaseMerge: expectBoolean(
      record['allow-rebase-merge'],
      'repository-defaults.allow-rebase-merge',
    ),
    squashMergeCommitTitle: expectEnum(
      record['squash-merge-commit-title'],
      SQUASH_MERGE_COMMIT_TITLES,
      'repository-defaults.squash-merge-commit-title',
    ),
    squashMergeCommitMessage: expectEnum(
      record['squash-merge-commit-message'],
      SQUASH_MERGE_COMMIT_MESSAGES,
      'repository-defaults.squash-merge-commit-message',
    ),
    deleteBranchOnMerge: expectBoolean(
      record['delete-branch-on-merge'],
      'repository-defaults.delete-branch-on-merge',
    ),
    pullRequestCreationPolicy: expectEnum(
      record['pull-request-creation-policy'],
      PULL_REQUEST_CREATION_POLICIES,
      'repository-defaults.pull-request-creation-policy',
    ),
    projectsEnabled: expectBoolean(
      record['projects-enabled'],
      'repository-defaults.projects-enabled',
    ),
    pagesEnabled: expectBoolean(record['pages-enabled'], 'repository-defaults.pages-enabled'),
    wikisEnabled: expectBoolean(record['wikis-enabled'], 'repository-defaults.wikis-enabled'),
    discussionsEnabled: expectBoolean(
      record['discussions-enabled'],
      'repository-defaults.discussions-enabled',
    ),
  };
}

export function validatePolicy(raw: unknown): Policy {
  const record = expectRecord(raw, 'policy');
  expectKeys(record, ['organisation', 'ruleset', 'repository-defaults'], 'policy');
  const organisation = expectString(record.organisation, 'organisation');
  if (!/^[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?$/.test(organisation)) {
    fail('organisation', 'must be a valid GitHub organisation login.');
  }

  const policy: Policy = {
    organisation,
    ruleset: validateRulesetPolicy(record.ruleset),
    repositoryDefaults: validateRepositoryDefaults(record['repository-defaults']),
  };

  const enabledMergeMethods: MergeMethod[] = [];
  if (policy.repositoryDefaults.allowMergeCommit) enabledMergeMethods.push('merge');
  if (policy.repositoryDefaults.allowSquashMerge) enabledMergeMethods.push('squash');
  if (policy.repositoryDefaults.allowRebaseMerge) enabledMergeMethods.push('rebase');
  if (
    !policy.ruleset.pullRequest.allowedMergeMethods.some((method) =>
      enabledMergeMethods.includes(method),
    )
  ) {
    fail(
      'ruleset.pull-request.allowed-merge-methods',
      'must include a merge method enabled in repository-defaults.',
    );
  }

  return policy;
}

export function loadPolicy(filePath: string): Policy {
  const content = readFileSync(filePath, 'utf8');
  let parsed: unknown;
  try {
    parsed = parse(content, { uniqueKeys: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Invalid policy YAML in ${filePath}: ${message}`);
  }
  return validatePolicy(parsed);
}

export function rulesetApiPayload(ruleset: RulesetPolicy): OrgRulesetPayload {
  const rules: RulesetRule[] = [];
  if (ruleset.blockDeletions) rules.push({ type: 'deletion' });
  if (ruleset.blockForcePushes) rules.push({ type: 'non_fast_forward' });
  if (ruleset.requiredSignatures) rules.push({ type: 'required_signatures' });
  rules.push({
    type: 'pull_request',
    parameters: {
      allowed_merge_methods: [...ruleset.pullRequest.allowedMergeMethods],
      required_approving_review_count: ruleset.pullRequest.requiredApprovingReviewCount,
      dismiss_stale_reviews_on_push: ruleset.pullRequest.dismissStaleReviewsOnPush,
      require_code_owner_review: ruleset.pullRequest.requireCodeOwnerReview,
      require_last_push_approval: ruleset.pullRequest.requireLastPushApproval,
      required_review_thread_resolution: ruleset.pullRequest.requiredReviewThreadResolution,
    },
  });

  return {
    name: ruleset.name,
    target: 'branch',
    enforcement: ruleset.enforcement,
    bypass_actors: [],
    conditions: {
      ref_name: {
        include: [...ruleset.branches.include],
        exclude: [...ruleset.branches.exclude],
      },
      repository_name: {
        include: [...ruleset.repositories.include],
        exclude: [...ruleset.repositories.exclude],
      },
    },
    rules,
  };
}

export function repositoryApiSettings(defaults: RepositoryDefaults): RepositoryApiSettings {
  return {
    allow_squash_merge: defaults.allowSquashMerge,
    allow_merge_commit: defaults.allowMergeCommit,
    allow_rebase_merge: defaults.allowRebaseMerge,
    squash_merge_commit_title: defaults.squashMergeCommitTitle,
    squash_merge_commit_message: defaults.squashMergeCommitMessage,
    delete_branch_on_merge: defaults.deleteBranchOnMerge,
    pull_request_creation_policy: defaults.pullRequestCreationPolicy,
    has_projects: defaults.projectsEnabled,
    has_pages: defaults.pagesEnabled,
    has_wiki: defaults.wikisEnabled,
    has_discussions: defaults.discussionsEnabled,
  };
}

export function diffRepositorySettings(
  current: UnknownRecord,
  desired: RepositoryApiSettings,
): RepositorySettingDiff[] {
  const diffs: RepositorySettingDiff[] = [];
  for (const key of REPOSITORY_SETTING_KEYS) {
    if (current[key] !== desired[key]) {
      diffs.push({ key, expected: desired[key], actual: current[key] });
    }
  }
  return diffs;
}

export function repositoryPatch(diffs: RepositorySettingDiff[]): UnknownRecord {
  const patch: UnknownRecord = {};
  for (const diff of diffs) {
    // GitHub Pages is enabled or disabled through the Pages API, not PATCH.
    if (diff.key === 'has_pages') continue;
    patch[diff.key] = diff.expected;
  }
  return patch;
}

function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stable(item));
  if (isRecord(value)) {
    const result: UnknownRecord = {};
    for (const key of Object.keys(value).sort()) {
      result[key] = stable(value[key]);
    }
    return result;
  }
  return value;
}

function stableStringify(value: unknown): string {
  return JSON.stringify(stable(value));
}

const PULL_REQUEST_PARAMETER_KEYS = [
  'allowed_merge_methods',
  'required_approving_review_count',
  'dismiss_stale_reviews_on_push',
  'require_code_owner_review',
  'require_last_push_approval',
  'required_review_thread_resolution',
] as const;

function pickKeys(record: UnknownRecord, keys: readonly string[]): UnknownRecord {
  const picked: UnknownRecord = {};
  for (const key of keys) {
    if (key in record) picked[key] = record[key];
  }
  return picked;
}

function normalisePattern(value: unknown): unknown {
  if (!isRecord(value)) return value;
  return { include: value.include, exclude: value.exclude };
}

function normaliseRule(rule: unknown): unknown {
  if (!isRecord(rule)) return rule;
  if (rule.type === 'pull_request') {
    return {
      type: rule.type,
      parameters: isRecord(rule.parameters)
        ? pickKeys(rule.parameters, PULL_REQUEST_PARAMETER_KEYS)
        : {},
    };
  }
  return { type: rule.type };
}

function rulesetShape(value: unknown): unknown {
  if (!isRecord(value)) return value;
  const rules = Array.isArray(value.rules)
    ? value.rules
        .map((rule) => normaliseRule(rule))
        .sort((left, right) => {
          const leftType = isRecord(left) && typeof left.type === 'string' ? left.type : '';
          const rightType = isRecord(right) && typeof right.type === 'string' ? right.type : '';
          return leftType.localeCompare(rightType);
        })
    : value.rules;
  const conditions = isRecord(value.conditions)
    ? {
        ref_name: normalisePattern(value.conditions.ref_name),
        repository_name: normalisePattern(value.conditions.repository_name),
      }
    : value.conditions;
  const bypassActors = Array.isArray(value.bypass_actors)
    ? value.bypass_actors.map((actor) =>
        isRecord(actor) ? pickKeys(actor, ['actor_id', 'actor_type', 'bypass_mode']) : actor,
      )
    : value.bypass_actors;

  return {
    name: value.name,
    target: value.target,
    enforcement: value.enforcement,
    bypass_actors: bypassActors,
    conditions,
    rules,
  };
}

export function rulesetsDiffer(existing: unknown, desired: OrgRulesetPayload): boolean {
  return stableStringify(rulesetShape(existing)) !== stableStringify(rulesetShape(desired));
}
