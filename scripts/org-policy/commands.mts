import type { JsonObject, PolicyClient, RepositorySummary } from './github.mjs';
import {
  diffRepositorySettings,
  REPOSITORY_SETTING_LABELS,
  repositoryApiSettings,
  repositoryPatch,
  rulesetApiPayload,
  rulesetsDiffer,
  type OrgRulesetPayload,
  type Policy,
  type RepositorySettingDiff,
} from './policy.mjs';

export interface CommandIO {
  log(message: string): void;
  error(message: string): void;
}

export const consoleIO: CommandIO = {
  log: (message) => console.log(message),
  error: (message) => console.error(message),
};

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function formatValue(value: unknown): string {
  if (value === undefined) return 'unset';
  return JSON.stringify(value);
}

function describeDiff(diff: RepositorySettingDiff): string {
  const label = REPOSITORY_SETTING_LABELS[diff.key];
  return `  - ${label}: ${formatValue(diff.actual)} -> ${formatValue(diff.expected)}`;
}

function repositoryNoun(count: number): string {
  return count === 1 ? 'repository' : 'repositories';
}

function applyRepositorySettingDiffs(
  client: PolicyClient,
  repository: string,
  diffs: RepositorySettingDiff[],
): void {
  const repositoryDiffs = diffs.filter((diff) => diff.key !== 'has_pages');
  if (repositoryDiffs.length > 0) {
    client.updateRepository(repository, repositoryPatch(repositoryDiffs));
  }
  const pagesDiff = diffs.find((diff) => diff.key === 'has_pages');
  if (pagesDiff) {
    if (pagesDiff.expected === true) {
      client.enablePages(repository);
    } else {
      client.disablePages(repository);
    }
  }
}

function parseRepositoryName(selector: string, organisation: string): string {
  const trimmed = selector.trim();
  if (trimmed === '') throw new Error('Repository name must not be empty.');
  const parts = trimmed.split('/');
  if (parts.length === 1) return parts[0];
  if (parts.length === 2 && parts[0] === organisation) return parts[1];
  throw new Error(
    `Repository must be "${organisation}/<name>" or "<name>", received "${selector}".`,
  );
}

export interface ApplyRulesetOptions {
  dryRun?: boolean;
}

export function applyRulesetCommand(
  client: PolicyClient,
  policy: Policy,
  options: ApplyRulesetOptions,
  io: CommandIO = consoleIO,
): number {
  const desired = rulesetApiPayload(policy.ruleset);
  const existingSummary = client.listRulesets().find((entry) => entry.name === desired.name);

  if (!existingSummary) {
    if (options.dryRun) {
      io.log(`Dry run: would create organisation ruleset "${desired.name}".`);
      io.log(JSON.stringify(desired, null, 2));
      return 0;
    }
    client.createRuleset(desired);
    io.log(`Created organisation ruleset "${desired.name}".`);
    return 0;
  }

  const existing = client.getRuleset(existingSummary.id);
  if (!rulesetsDiffer(existing, desired)) {
    io.log(`Organisation ruleset "${desired.name}" is up to date.`);
    return 0;
  }

  if (options.dryRun) {
    io.log(`Dry run: would update organisation ruleset "${desired.name}".`);
    io.log(JSON.stringify(desired, null, 2));
    return 0;
  }

  client.updateRuleset(existingSummary.id, desired);
  io.log(`Updated organisation ruleset "${desired.name}".`);
  return 0;
}

export interface ConfigureRepositoryOptions {
  dryRun?: boolean;
}

export function configureRepositoryCommand(
  client: PolicyClient,
  policy: Policy,
  selector: string,
  options: ConfigureRepositoryOptions,
  io: CommandIO = consoleIO,
): number {
  const repository = parseRepositoryName(selector, policy.organisation);
  const fullName = `${policy.organisation}/${repository}`;
  const desired = repositoryApiSettings(policy.repositoryDefaults);
  const current = client.getRepository(repository);
  const diffs = diffRepositorySettings(current, desired);

  if (diffs.length === 0) {
    io.log(`${fullName} is already configured.`);
    return 0;
  }

  io.log(`${fullName} differs from repository-defaults:`);
  for (const diff of diffs) io.log(describeDiff(diff));

  if (options.dryRun) {
    io.log('Dry run: no settings updated.');
    return 0;
  }

  applyRepositorySettingDiffs(client, repository, diffs);
  io.log(`Updated ${diffs.length} setting(s) on ${fullName}.`);
  return 0;
}

export interface CreateRepositoryOptions {
  visibility: 'public' | 'private';
  description?: string;
  dryRun?: boolean;
}

export function createRepositoryCommand(
  client: PolicyClient,
  policy: Policy,
  name: string,
  options: CreateRepositoryOptions,
  io: CommandIO = consoleIO,
): number {
  const repository = name.trim();
  if (!/^[A-Za-z0-9._-]+$/.test(repository)) {
    throw new Error(`Invalid repository name "${name}".`);
  }
  const fullName = `${policy.organisation}/${repository}`;
  const desired = repositoryApiSettings(policy.repositoryDefaults);

  if (options.dryRun) {
    io.log(`Dry run: would create ${options.visibility} repository ${fullName}.`);
    io.log('Repository settings to apply:');
    io.log(JSON.stringify(desired, null, 2));
    return 0;
  }

  const payload: JsonObject = {
    name: repository,
    private: options.visibility === 'private',
  };
  if (options.description !== undefined && options.description.trim() !== '') {
    payload.description = options.description;
  }

  client.createRepository(payload);
  io.log(`Created ${options.visibility} repository ${fullName}.`);
  return configureRepositoryCommand(client, policy, repository, {}, io);
}

export interface AuditRepositoriesOptions {
  fix?: boolean;
}

interface RepositoryAuditResult {
  repository: RepositorySummary;
  diffs: RepositorySettingDiff[];
  error?: string;
}

function auditRepository(
  client: PolicyClient,
  policy: Policy,
  repository: RepositorySummary,
  options: AuditRepositoriesOptions,
  io: CommandIO,
): RepositoryAuditResult {
  const desired = repositoryApiSettings(policy.repositoryDefaults);
  const fullName = `${policy.organisation}/${repository.name}`;
  try {
    const current = client.getRepository(repository.name);
    const diffs = diffRepositorySettings(current, desired);
    if (diffs.length === 0) {
      io.log(`${fullName}: ok`);
      return { repository, diffs };
    }

    io.log(`${fullName}: drift`);
    for (const diff of diffs) io.log(describeDiff(diff));
    if (options.fix) {
      applyRepositorySettingDiffs(client, repository.name, diffs);
      io.log(`${fullName}: updated ${diffs.length} setting(s).`);
    }
    return { repository, diffs };
  } catch (error) {
    const message = errorMessage(error);
    io.error(`${fullName}: failed (${message})`);
    return { repository, diffs: [], error: message };
  }
}

export function auditRepositoriesCommand(
  client: PolicyClient,
  policy: Policy,
  options: AuditRepositoriesOptions,
  io: CommandIO = consoleIO,
): number {
  const repositories = client.listRepositories();
  const activeRepositories = repositories.filter((repository) => !repository.archived);
  const skippedCount = repositories.length - activeRepositories.length;
  if (skippedCount > 0) {
    io.log(`Skipping ${skippedCount} archived ${repositoryNoun(skippedCount)}.`);
  }

  let driftedCount = 0;
  let failedCount = 0;
  for (const repository of activeRepositories) {
    const result = auditRepository(client, policy, repository, options, io);
    if (result.error) {
      failedCount += 1;
    } else if (result.diffs.length > 0) {
      driftedCount += 1;
    }
  }

  if (failedCount > 0) {
    io.error(`Audit failed for ${failedCount} ${repositoryNoun(failedCount)}.`);
    return 1;
  }
  if (driftedCount === 0) {
    io.log('No drift detected.');
    return 0;
  }
  if (options.fix) {
    io.log(`Fixed drift in ${driftedCount} ${repositoryNoun(driftedCount)}.`);
    return 0;
  }
  io.log(
    `Found drift in ${driftedCount} ${repositoryNoun(driftedCount)}; rerun with --fix to apply.`,
  );
  return 1;
}

export { parseRepositoryName };
