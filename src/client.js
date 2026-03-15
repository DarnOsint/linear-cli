'use strict';

const { LinearClient } = require('@linear/sdk');
const fs   = require('fs');
const path = require('path');
const os   = require('os');

const CONFIG_PATH = path.join(os.homedir(), '.linear-cli.json');

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), 'utf8');
}

function getApiKey() {
  const cfg = loadConfig();
  const key = cfg.apiKey || process.env.LINEAR_API_KEY;
  if (!key) {
    throw new Error(
      'Linear API key not set.\n' +
      'Run: linear-cli auth\n' +
      'Or set: export LINEAR_API_KEY=your_key_here\n' +
      'Get your key at: https://linear.app/settings/api'
    );
  }
  return key;
}

function createClient() {
  return new LinearClient({ apiKey: getApiKey() });
}

module.exports = { createClient, loadConfig, saveConfig, getApiKey };
