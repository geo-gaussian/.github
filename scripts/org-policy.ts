import { Command, InvalidArgumentError } from 'commander';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  applyRulesetCommand,
  auditRepositoriesCommand,
  configureRepositoryCommand,
  consoleIO,
  createRepositoryCommand,
} from './org-policy/commands.mjs';
import { GhRunner, GitHubClient, type PolicyClient } from './org-policy/github.mjs';
import { loadPolicy, type Policy } from './org-policy/policy.mjs';

const DEFAULT_POLICY_PATH = fileURLToPath(new URL('../policy.yaml', import.meta.url));

interface PolicyCliOptions {
  policy: string;
}

interface RulesetApplyCliOptions extends PolicyCliOptions {
  dryRun?: boolean;
  requiredApprovingReviewCount?: number;
  requiredSignatures?: boolean;
}

interface RepositoryConfigureCliOptions extends PolicyCliOptions {
  dryRun?: boolean;
}

interface RepositoryCreateCliOptions extends PolicyCliOptions {
  visibility: string;
  description?: string;
  dryRun?: boolean;
}

interface RepositoryAuditCliOptions extends PolicyCliOptions {
  fix?: boolean;
}

function addPolicyOption(command: Command): Command {
  return command.option('--policy <path>', 'Path to the policy YAML file', DEFAULT_POLICY_PATH);
}

function parseBooleanOption(value: string): boolean {
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new InvalidArgumentError('Expected true or false.');
}

function parseReviewCountOption(value: string): number {
  if (!/^\d+$/.test(value)) {
    throw new InvalidArgumentError('Expected an integer between 0 and 10.');
  }
  const count = Number(value);
  if (!Number.isInteger(count) || count < 0 || count > 10) {
    throw new InvalidArgumentError('Expected an integer between 0 and 10.');
  }
  return count;
}

function loadCliPolicy(options: PolicyCliOptions): Policy {
  return loadPolicy(path.resolve(options.policy));
}

function createClient(policy: Policy): PolicyClient {
  return new GitHubClient(new GhRunner(), policy.organisation);
}

function runAction(action: () => number): void {
  try {
    process.exitCode = action();
  } catch (error) {
    consoleIO.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}

const program = new Command();
program.name('org-policy').description('Manage geo-gaussian repository and ruleset policy.');

const rulesetCommand = program.command('ruleset').description('Manage organisation rulesets.');

addPolicyOption(
  rulesetCommand
    .command('apply')
    .description('Create or update the ruleset defined in policy.yaml.')
    .option('--dry-run', 'Show what would change without applying it.')
    .option(
      '--required-approving-review-count <count>',
      'Override required-approving-review-count for this run (0-10).',
      parseReviewCountOption,
    )
    .option(
      '--required-signatures <boolean>',
      'Override required-signatures for this run (true or false).',
      parseBooleanOption,
    ),
).action((options: RulesetApplyCliOptions) => {
  runAction(() => {
    const policy = loadCliPolicy(options);
    const effectivePolicy: Policy = {
      ...policy,
      ruleset: {
        ...policy.ruleset,
        pullRequest: {
          ...policy.ruleset.pullRequest,
          ...(options.requiredApprovingReviewCount !== undefined
            ? { requiredApprovingReviewCount: options.requiredApprovingReviewCount }
            : {}),
        },
        ...(options.requiredSignatures !== undefined
          ? { requiredSignatures: options.requiredSignatures }
          : {}),
      },
    };
    return applyRulesetCommand(
      createClient(effectivePolicy),
      effectivePolicy,
      { dryRun: options.dryRun === true },
      consoleIO,
    );
  });
});

const repositoryCommand = program.command('repo').description('Manage repository settings.');

addPolicyOption(
  repositoryCommand
    .command('configure <repository>')
    .description('Apply repository-defaults to an existing repository.')
    .option('--dry-run', 'Show what would change without applying it.'),
).action((repository: string, options: RepositoryConfigureCliOptions) => {
  runAction(() => {
    const policy = loadCliPolicy(options);
    return configureRepositoryCommand(
      createClient(policy),
      policy,
      repository,
      { dryRun: options.dryRun === true },
      consoleIO,
    );
  });
});

addPolicyOption(
  repositoryCommand
    .command('create <name>')
    .description('Create a repository and apply repository-defaults.')
    .requiredOption('--visibility <visibility>', 'Repository visibility: public or private.')
    .option('--description <description>', 'Optional repository description.')
    .option('--dry-run', 'Show what would be created without calling GitHub.'),
).action((name: string, options: RepositoryCreateCliOptions) => {
  runAction(() => {
    if (options.visibility !== 'public' && options.visibility !== 'private') {
      throw new Error('--visibility must be either public or private.');
    }
    const policy = loadCliPolicy(options);
    return createRepositoryCommand(
      createClient(policy),
      policy,
      name,
      {
        visibility: options.visibility,
        ...(options.description !== undefined ? { description: options.description } : {}),
        dryRun: options.dryRun === true,
      },
      consoleIO,
    );
  });
});

addPolicyOption(
  repositoryCommand
    .command('audit')
    .description('Report repositories whose settings differ from repository-defaults.')
    .option('--fix', 'Apply repository-defaults to drifting repositories.'),
).action((options: RepositoryAuditCliOptions) => {
  runAction(() => {
    const policy = loadCliPolicy(options);
    return auditRepositoriesCommand(
      createClient(policy),
      policy,
      { fix: options.fix === true },
      consoleIO,
    );
  });
});

const cliArgs = process.argv.slice(2).filter((argument) => argument !== '--');
program.parse([process.argv[0], process.argv[1], ...cliArgs]);
