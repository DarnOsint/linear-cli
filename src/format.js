'use strict';

const chalk = require('chalk');

const STATE_COLORS = {
  backlog:    chalk.gray,
  unstarted:  chalk.gray,
  started:    chalk.blue,
  inProgress: chalk.blue,
  done:       chalk.green,
  completed:  chalk.green,
  cancelled:  chalk.red,
  duplicate:  chalk.red,
};

const PRIORITY_LABELS = {
  0: chalk.gray('No priority'),
  1: chalk.red('Urgent'),
  2: chalk.yellow('High'),
  3: chalk.blue('Medium'),
  4: chalk.dim('Low'),
};

const PRIORITY_ICONS = {
  0: '○', 1: '🔴', 2: '🟠', 3: '🔵', 4: '⚪',
};

function formatState(state) {
  if (!state) return chalk.dim('—');
  const colorFn = STATE_COLORS[state.type] || chalk.white;
  return colorFn(state.name);
}

function formatPriority(priority) {
  return PRIORITY_LABELS[priority] || chalk.dim('—');
}

function formatPriorityIcon(priority) {
  return PRIORITY_ICONS[priority] || '○';
}

function formatAssignee(assignee) {
  if (!assignee) return chalk.dim('Unassigned');
  return chalk.cyan(assignee.displayName || assignee.name);
}

function formatDate(dateStr) {
  if (!dateStr) return chalk.dim('—');
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays === 0) return chalk.dim('today');
  if (diffDays === 1) return chalk.dim('yesterday');
  if (diffDays < 7) return chalk.dim(`${diffDays}d ago`);
  return chalk.dim(d.toLocaleDateString());
}

function formatIssueRow(issue, idx) {
  const id       = chalk.dim(issue.identifier || `#${idx + 1}`);
  const priority = formatPriorityIcon(issue.priority);
  const state    = formatState(issue._state || issue.state);
  const title    = chalk.white(issue.title?.substring(0, 60) || '(no title)');
  const assignee = formatAssignee(issue._assignee || issue.assignee);
  const date     = formatDate(issue.updatedAt || issue.createdAt);

  return `  ${priority} ${id.padEnd(10)} ${state.padEnd(20)} ${title.padEnd(62)} ${assignee.padEnd(20)} ${date}`;
}

function formatIssueDetail(issue) {
  const lines = [];

  lines.push('');
  lines.push(chalk.bold.white(`  ${issue.identifier || ''} — ${issue.title}`));
  lines.push('');
  lines.push(`  ${chalk.dim('Status:')}     ${formatState(issue._state || issue.state)}`);
  lines.push(`  ${chalk.dim('Priority:')}   ${formatPriority(issue.priority)}`);
  lines.push(`  ${chalk.dim('Assignee:')}   ${formatAssignee(issue._assignee || issue.assignee)}`);
  lines.push(`  ${chalk.dim('Team:')}       ${chalk.dim(issue._team?.name || '—')}`);
  lines.push(`  ${chalk.dim('Created:')}    ${formatDate(issue.createdAt)}`);
  lines.push(`  ${chalk.dim('Updated:')}    ${formatDate(issue.updatedAt)}`);
  if (issue.dueDate) lines.push(`  ${chalk.dim('Due:')}        ${chalk.yellow(issue.dueDate)}`);
  if (issue.url) lines.push(`  ${chalk.dim('URL:')}        ${chalk.cyan(issue.url)}`);
  lines.push('');

  if (issue.description) {
    lines.push(`  ${chalk.bold('Description:')}`);
    lines.push('');
    for (const line of (issue.description || '').split('\n').slice(0, 20)) {
      lines.push('  ' + chalk.dim(line));
    }
    lines.push('');
  }

  return lines.join('\n');
}

module.exports = { formatIssueRow, formatIssueDetail, formatState, formatPriority, formatAssignee };
