import { execFileSync } from 'node:child_process';
import type { OrgRulesetPayload } from './policy.mjs';

export type JsonObject = Record<string, unknown>;

export interface CommandRunner {
  run(args: string[], input?: string): string;
}

export interface RepositorySummary {
  name: string;
  archived: boolean;
}

export interface RulesetSummary {
  id: number;
  name: string;
}

export interface PolicyClient {
  readonly organisation: string;
  getRepository(name: string): JsonObject;
  updateRepository(name: string, patch: JsonObject): void;
  enablePages(name: string): void;
  disablePages(name: string): void;
  listRepositories(): RepositorySummary[];
  createRepository(payload: JsonObject): void;
  listRulesets(): RulesetSummary[];
  getRuleset(id: number): JsonObject;
  createRuleset(payload: OrgRulesetPayload): void;
  updateRuleset(id: number, payload: OrgRulesetPayload): void;
}

export class GhRunner implements CommandRunner {
  run(args: string[], input?: string): string {
    try {
      return execFileSync('gh', args, {
        encoding: 'utf8',
        input: input ?? '',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
    } catch (error) {
      const details = error instanceof Error ? error.message : String(error);
      throw new Error(`gh ${args.join(' ')} failed: ${details}`);
    }
  }
}

function isRecord(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function flattenPages(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error('Expected a JSON array from the GitHub API.');
  }
  const items: unknown[] = [];
  for (const entry of value) {
    if (Array.isArray(entry)) {
      items.push(...entry);
    } else {
      items.push(entry);
    }
  }
  return items;
}

function expectObject(value: unknown, label: string): JsonObject {
  if (!isRecord(value)) {
    throw new Error(`Expected ${label} to be a JSON object.`);
  }
  return value;
}

export class GitHubClient implements PolicyClient {
  readonly organisation: string;

  constructor(
    private readonly runner: CommandRunner,
    organisation: string,
  ) {
    this.organisation = organisation;
  }

  private apiJson(args: string[], input?: string): unknown {
    const output = this.runner.run(['api', ...args], input);
    if (output.trim() === '') return null;
    return JSON.parse(output) as unknown;
  }

  private apiVoid(args: string[], input?: string): void {
    this.runner.run(['api', ...args], input);
  }

  getRepository(name: string): JsonObject {
    const response = this.apiJson([`repos/${this.organisation}/${name}`]);
    return expectObject(response, `repository ${this.organisation}/${name}`);
  }

  updateRepository(name: string, patch: JsonObject): void {
    this.apiVoid(
      ['--method', 'PATCH', '--input', '-', `repos/${this.organisation}/${name}`],
      JSON.stringify(patch),
    );
  }

  enablePages(name: string): void {
    this.apiVoid(
      ['--method', 'POST', '--input', '-', `repos/${this.organisation}/${name}/pages`],
      JSON.stringify({ build_type: 'workflow' }),
    );
  }

  disablePages(name: string): void {
    this.apiVoid(['--method', 'DELETE', `repos/${this.organisation}/${name}/pages`]);
  }

  listRepositories(): RepositorySummary[] {
    const response = this.apiJson([
      '--paginate',
      '--slurp',
      `orgs/${this.organisation}/repos?per_page=100`,
    ]);
    return flattenPages(response).map((item) => {
      const record = expectObject(item, 'repository summary');
      if (typeof record.name !== 'string') {
        throw new Error('Repository summary is missing a name.');
      }
      return { name: record.name, archived: record.archived === true };
    });
  }

  createRepository(payload: JsonObject): void {
    this.apiVoid(
      ['--method', 'POST', '--input', '-', `orgs/${this.organisation}/repos`],
      JSON.stringify(payload),
    );
  }

  listRulesets(): RulesetSummary[] {
    const response = this.apiJson([
      '--paginate',
      '--slurp',
      `orgs/${this.organisation}/rulesets?per_page=100`,
    ]);
    return flattenPages(response).map((item) => {
      const record = expectObject(item, 'ruleset summary');
      if (typeof record.id !== 'number' || typeof record.name !== 'string') {
        throw new Error('Ruleset summary is missing its id or name.');
      }
      return { id: record.id, name: record.name };
    });
  }

  getRuleset(id: number): JsonObject {
    const response = this.apiJson([`orgs/${this.organisation}/rulesets/${id}`]);
    return expectObject(response, `ruleset ${id}`);
  }

  createRuleset(payload: OrgRulesetPayload): void {
    this.apiVoid(
      ['--method', 'POST', '--input', '-', `orgs/${this.organisation}/rulesets`],
      JSON.stringify(payload),
    );
  }

  updateRuleset(id: number, payload: OrgRulesetPayload): void {
    this.apiVoid(
      ['--method', 'PUT', '--input', '-', `orgs/${this.organisation}/rulesets/${id}`],
      JSON.stringify(payload),
    );
  }
}
