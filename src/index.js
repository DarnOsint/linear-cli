#!/usr/bin/env node
'use strict';

const { program } = require('commander');
const chalk       = require('chalk');
const inquirer    = require('inquirer');
const ora         = require('ora');

const { createClient, loadConfig, saveConfig } = require('./client');
const { formatIssueRow, formatIssueDetail }    = require('./format');

const VERSION = '1.0.0';

function banner() {
  console.log('');
  console.log(chalk.bold.hex('#5E6AD2')('  ██╗     ██╗███╗   ██╗███████╗ █████╗ ██████╗ '));
  console.log(chalk.bold.hex('#7B87E0')('  ██║     ██║████╗  ██║██╔════╝██╔══██╗██╔══██╗'));
  console.log(chalk.bold.hex('#9A9FEC')('  ██║     ██║██╔██╗ ██║█████╗  ███████║██████╔╝'));
  console.log(chalk.bold.hex('#B8BCF2')('  ██║     ██║██║╚██╗██║██╔══╝  ██╔══██║██╔══██╗'));
  console.log(chalk.bold.hex('#D6D8F8')('  ███████╗██║██║ ╚████║███████╗██║  ██║██║  ██║'));
  console.log(chalk.bold.hex('#E8E9FC')('  ╚══════╝╚═╝╚═╝  ╚═══╝╚══════╝╚═╝  ╚═╝╚═╝  ╚═╝'));
  console.log('');
  console.log(chalk.dim('  Linear Issue Tracker CLI') + chalk.dim(` v${VERSION}`));
  console.log('');
}

program
  .name('linear-cli')
  .description('Terminal client for Linear issue tracking')
  .version(VERSION);

// ─── auth ─────────────────────────────────────────────────────────────────────
program
  .command('auth')
  .description('Set your Linear API key')
  .option('-k, --key <key>', 'API key (or enter interactively)')
  .action(async (opts) => {
    banner();
    let key = opts.key;
    if (!key) {
      const { input } = await inquirer.prompt([{
        type: 'password',
        name: 'input',
        message: 'Enter your Linear API key:',
        mask: '*',
        validate: (v) => v.trim() ? true : 'API key cannot be empty',
      }]);
      key = input.trim();
    }
    const cfg = loadConfig();
    cfg.apiKey = key;
    saveConfig(cfg);
    console.log(chalk.green('  ✓ API key saved!'));
    console.log(chalk.dim('  Testing connection...'));
    try {
      const client = createClient();
      const viewer = await client.viewer;
      console.log(chalk.bold.green(`  ✓ Logged in as ${viewer.name} (${viewer.email})`));
    } catch (err) {
      console.error(chalk.red(`  ✗ Connection failed: ${err.message}`));
    }
    console.log('');
  });

// ─── issues ───────────────────────────────────────────────────────────────────
program
  .command('issues')
  .alias('ls')
  .description('List issues')
  .option('-t, --team <team>', 'Filter by team key (e.g. ENG)')
  .option('-s, --state <state>', 'Filter by state name (e.g. "In Progress")')
  .option('-a, --assignee <me>', 'Filter by assignee (use "me" for yourself)')
  .option('-n, --limit <n>', 'Max issues to show', '25')
  .option('-p, --project <id>', 'Filter by project ID')
  .action(async (opts) => {
    banner();
    const spinner = ora({ text: chalk.dim('  Fetching issues...'), spinner: 'dots' }).start();

    try {
      const client = createClient();

      // Build filter
      const filter = {};
      if (opts.state) filter.state = { name: { eq: opts.state } };
      if (opts.assignee === 'me') {
        const viewer = await client.viewer;
        filter.assignee = { id: { eq: viewer.id } };
      }
      if (opts.team) filter.team = { key: { eq: opts.team.toUpperCase() } };

      const issues = await client.issues({
        filter,
        first: parseInt(opts.limit, 10),
        orderBy: 'updatedAt',
      });

      const nodes = issues.nodes || [];
      spinner.succeed(chalk.green(`  Found ${nodes.length} issues`));

      if (!nodes.length) {
        console.log(chalk.dim('  No issues found matching your filters'));
        return;
      }

      // Resolve relations
      await Promise.all(nodes.map(async (issue) => {
        const [state, assignee, team] = await Promise.all([
          issue.state?.catch(() => null),
          issue.assignee?.catch(() => null),
          issue.team?.catch(() => null),
        ]);
        issue._state = state;
        issue._assignee = assignee;
        issue._team = team;
      }));

      console.log('');
      console.log(chalk.dim('  ' + 'P  ID         State                Title                                                          Assignee             Updated'));
      console.log(chalk.dim('  ' + '─'.repeat(130)));

      for (const issue of nodes) {
        console.log(formatIssueRow(issue));
      }

      console.log('');

    } catch (err) {
      spinner.fail(chalk.red('  Failed'));
      console.error(chalk.red(`  ${err.message}`));
      process.exit(1);
    }
  });

// ─── view ─────────────────────────────────────────────────────────────────────
program
  .command('view <identifier>')
  .description('View issue details (e.g. ENG-42)')
  .action(async (identifier) => {
    banner();
    const spinner = ora({ text: chalk.dim(`  Fetching ${identifier}...`), spinner: 'dots' }).start();

    try {
      const client = createClient();
      const issues = await client.issues({ filter: { identifier: { eq: identifier } }, first: 1 });
      const issue  = issues.nodes?.[0];

      if (!issue) {
        spinner.fail(chalk.red(`  Issue ${identifier} not found`));
        process.exit(1);
      }

      const [state, assignee, team, comments] = await Promise.all([
        issue.state?.catch(() => null),
        issue.assignee?.catch(() => null),
        issue.team?.catch(() => null),
        issue.comments?.catch(() => null),
      ]);

      issue._state    = state;
      issue._assignee = assignee;
      issue._team     = team;

      spinner.succeed(chalk.green('  Issue loaded'));
      console.log(formatIssueDetail(issue));

      // Show comments
      const commentNodes = comments?.nodes || [];
      if (commentNodes.length) {
        console.log(chalk.bold(`  Comments (${commentNodes.length})`));
        console.log('');
        for (const comment of commentNodes) {
          const user = await comment.user?.catch(() => null);
          console.log(`  ${chalk.cyan(user?.displayName || 'Unknown')} ${chalk.dim(new Date(comment.createdAt).toLocaleDateString())}`);
          for (const line of (comment.body || '').split('\n').slice(0, 5)) {
            console.log('  ' + chalk.white(line));
          }
          console.log('');
        }
      }

    } catch (err) {
      spinner.fail(chalk.red('  Failed'));
      console.error(chalk.red(`  ${err.message}`));
      process.exit(1);
    }
  });

// ─── create ───────────────────────────────────────────────────────────────────
program
  .command('create')
  .alias('new')
  .description('Create a new issue')
  .option('-t, --title <title>', 'Issue title')
  .option('-d, --description <desc>', 'Issue description')
  .option('--team <key>', 'Team key (e.g. ENG)')
  .option('--priority <n>', 'Priority: 0=none, 1=urgent, 2=high, 3=medium, 4=low', '3')
  .action(async (opts) => {
    banner();

    let title = opts.title;
    let teamId;

    try {
      const client  = createClient();

      // Fetch teams for selection
      const teamsResult = await client.teams();
      const teams = teamsResult.nodes || [];

      if (!teams.length) {
        console.error(chalk.red('  No teams found in your workspace'));
        process.exit(1);
      }

      // Interactive prompts for missing fields
      const answers = await inquirer.prompt([
        {
          type: 'input',
          name: 'title',
          message: 'Issue title:',
          when: !title,
          validate: (v) => v.trim() ? true : 'Title is required',
        },
        {
          type: 'list',
          name: 'teamId',
          message: 'Team:',
          choices: teams.map((t) => ({ name: `${t.key} — ${t.name}`, value: t.id })),
          when: !opts.team,
        },
        {
          type: 'list',
          name: 'priority',
          message: 'Priority:',
          choices: [
            { name: '○ No priority', value: 0 },
            { name: '🔴 Urgent', value: 1 },
            { name: '🟠 High', value: 2 },
            { name: '🔵 Medium', value: 3 },
            { name: '⚪ Low', value: 4 },
          ],
          default: 2,
          when: !opts.priority,
        },
        {
          type: 'editor',
          name: 'description',
          message: 'Description (optional, opens editor):',
          when: !opts.description,
        },
      ]);

      if (answers.title) title = answers.title;
      teamId = answers.teamId || (opts.team
        ? teams.find((t) => t.key.toUpperCase() === opts.team.toUpperCase())?.id
        : teams[0].id);

      const priority = parseInt(answers.priority ?? opts.priority, 10);
      const description = answers.description || opts.description || '';

      const spinner = ora({ text: chalk.dim('  Creating issue...'), spinner: 'dots' }).start();

      const result = await client.createIssue({
        title,
        teamId,
        priority,
        description: description || undefined,
      });

      const issue = await result.issue;
      spinner.succeed(chalk.bold.green(`  ✓ Issue created: ${issue.identifier}`));
      console.log('');
      console.log(`  ${chalk.dim('Title:')} ${issue.title}`);
      console.log(`  ${chalk.dim('URL:')}   ${chalk.cyan(issue.url)}`);
      console.log('');

    } catch (err) {
      console.error(chalk.red(`  ✗ ${err.message}`));
      process.exit(1);
    }
  });

// ─── update ───────────────────────────────────────────────────────────────────
program
  .command('update <identifier>')
  .description('Update an issue status (e.g. linear-cli update ENG-42)')
  .option('-s, --state <name>', 'New state name')
  .action(async (identifier, opts) => {
    banner();
    const spinner = ora({ text: chalk.dim(`  Loading ${identifier}...`), spinner: 'dots' }).start();

    try {
      const client = createClient();
      const issues = await client.issues({ filter: { identifier: { eq: identifier } }, first: 1 });
      const issue  = issues.nodes?.[0];

      if (!issue) {
        spinner.fail(chalk.red(`  Issue ${identifier} not found`));
        process.exit(1);
      }

      const team   = await issue.team;
      const states = await team.states();
      spinner.stop();

      let newState = opts.state;
      if (!newState) {
        const { selected } = await inquirer.prompt([{
          type: 'list',
          name: 'selected',
          message: `Update ${identifier} to state:`,
          choices: (states.nodes || []).map((s) => ({ name: s.name, value: s })),
        }]);
        newState = selected;
      } else {
        newState = (states.nodes || []).find((s) => s.name.toLowerCase() === newState.toLowerCase());
        if (!newState) {
          console.error(chalk.red(`  State "${opts.state}" not found`));
          process.exit(1);
        }
      }

      const updateSpinner = ora({ text: chalk.dim('  Updating...'), spinner: 'dots' }).start();
      await client.updateIssue(issue.id, { stateId: newState.id });
      updateSpinner.succeed(chalk.bold.green(`  ✓ ${identifier} updated to "${newState.name}"`));
      console.log('');

    } catch (err) {
      spinner.fail(chalk.red('  Failed'));
      console.error(chalk.red(`  ${err.message}`));
      process.exit(1);
    }
  });

// ─── comment ──────────────────────────────────────────────────────────────────
program
  .command('comment <identifier>')
  .description('Add a comment to an issue')
  .argument('[body]', 'Comment body (or enter interactively)')
  .action(async (identifier, body) => {
    banner();

    try {
      const client = createClient();
      const issues = await client.issues({ filter: { identifier: { eq: identifier } }, first: 1 });
      const issue  = issues.nodes?.[0];

      if (!issue) {
        console.error(chalk.red(`  Issue ${identifier} not found`));
        process.exit(1);
      }

      let commentBody = body;
      if (!commentBody) {
        const { input } = await inquirer.prompt([{
          type: 'editor',
          name: 'input',
          message: `Add comment to ${identifier}:`,
        }]);
        commentBody = input;
      }

      if (!commentBody?.trim()) {
        console.log(chalk.dim('  Aborted (empty comment)'));
        return;
      }

      const spinner = ora({ text: chalk.dim('  Posting comment...'), spinner: 'dots' }).start();
      await client.createComment({ issueId: issue.id, body: commentBody });
      spinner.succeed(chalk.bold.green(`  ✓ Comment added to ${identifier}`));
      console.log('');

    } catch (err) {
      console.error(chalk.red(`  ✗ ${err.message}`));
      process.exit(1);
    }
  });

// ─── assign ───────────────────────────────────────────────────────────────────
program
  .command('assign <identifier>')
  .description('Assign an issue to yourself or a team member')
  .option('-u, --user <name>', 'User display name (or "me")')
  .action(async (identifier, opts) => {
    banner();
    const spinner = ora({ text: chalk.dim(`  Loading ${identifier}...`), spinner: 'dots' }).start();

    try {
      const client = createClient();

      const [issueResult, viewer] = await Promise.all([
        client.issues({ filter: { identifier: { eq: identifier } }, first: 1 }),
        client.viewer,
      ]);

      const issue = issueResult.nodes?.[0];
      if (!issue) {
        spinner.fail(chalk.red(`  Issue ${identifier} not found`));
        process.exit(1);
      }

      let userId;
      if (opts.user === 'me' || !opts.user) {
        userId = viewer.id;
      } else {
        const usersResult = await client.users({ filter: { displayName: { containsIgnoreCase: opts.user } } });
        const user = usersResult.nodes?.[0];
        if (!user) {
          spinner.fail(chalk.red(`  User "${opts.user}" not found`));
          process.exit(1);
        }
        userId = user.id;
      }

      spinner.stop();
      const updateSpinner = ora({ text: chalk.dim('  Assigning...'), spinner: 'dots' }).start();
      await client.updateIssue(issue.id, { assigneeId: userId });

      const assigneeName = opts.user === 'me' || !opts.user ? viewer.name : opts.user;
      updateSpinner.succeed(chalk.bold.green(`  ✓ ${identifier} assigned to ${assigneeName}`));
      console.log('');

    } catch (err) {
      spinner.fail(chalk.red('  Failed'));
      console.error(chalk.red(`  ${err.message}`));
      process.exit(1);
    }
  });

// ─── teams ────────────────────────────────────────────────────────────────────
program
  .command('teams')
  .description('List all teams in your workspace')
  .action(async () => {
    banner();
    const spinner = ora({ text: chalk.dim('  Loading teams...'), spinner: 'dots' }).start();

    try {
      const client = createClient();
      const result = await client.teams();
      spinner.succeed(chalk.green(`  Found ${result.nodes.length} teams`));
      console.log('');
      for (const team of result.nodes) {
        console.log(`  ${chalk.bold.hex('#5E6AD2')(team.key.padEnd(8))} ${chalk.white(team.name)}`);
      }
      console.log('');
    } catch (err) {
      spinner.fail(chalk.red('  Failed'));
      console.error(chalk.red(`  ${err.message}`));
      process.exit(1);
    }
  });

program.addHelpText('after', `
  ${chalk.bold('Setup:')}
    linear-cli auth                        Set your API key
    Get your key at: https://linear.app/settings/api

  ${chalk.bold('Examples:')}
    ${chalk.cyan('$ linear-cli issues --assignee me')}           Your assigned issues
    ${chalk.cyan('$ linear-cli issues --team ENG --state "In Progress"')}
    ${chalk.cyan('$ linear-cli create --title "Fix login bug"')}
    ${chalk.cyan('$ linear-cli view ENG-42')}
    ${chalk.cyan('$ linear-cli update ENG-42 --state "Done"')}
    ${chalk.cyan('$ linear-cli comment ENG-42 "Looking into this now"')}
    ${chalk.cyan('$ linear-cli assign ENG-42 --user me')}

  ${chalk.bold('Support:')}
    SOL: DScse4Skd1JpW3sc7RrdMeJdZVkUpXw6X98B28Uv9Gmp
    BTC: bc1pzwa89e05x3ym25729tdduc0t77ktpe2xf24mwlw6ryamx3dz6v9q478eul
`);

program.parse(process.argv);

if (!process.argv.slice(2).length) {
  banner();
  program.outputHelp();
}
