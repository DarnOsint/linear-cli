# 📋 linear-cli

> Terminal client for Linear issue tracking — list, create, update, assign, and comment on issues without leaving your terminal.

[![npm version](https://img.shields.io/badge/npm-1.0.0-blue.svg)](https://www.npmjs.com/package/linear-cli)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D14-brightgreen.svg)](https://nodejs.org)
[![Linear](https://img.shields.io/badge/Linear-API-5E6AD2.svg)](https://linear.app)

---

## ✨ Features

- **List issues** — filter by team, state, assignee, or project
- **View issue** — full detail with description, status, assignee, and comments
- **Create issue** — interactive prompts for title, team, priority, and description
- **Update status** — change issue state from the terminal
- **Assign issues** — assign to yourself or any team member
- **Comment** — add comments to any issue
- **List teams** — see all teams in your workspace
- **Color-coded output** — priority icons, state colors, assignee highlighting

---

## 📦 Installation

```bash
npm install -g linear-cli
```

**Setup your API key:**
```bash
linear-cli auth
```
Get your API key at [linear.app/settings/api](https://linear.app/settings/api)

---

## 🚀 Usage

### Authenticate

```bash
linear-cli auth
```

### List Issues

```bash
# All issues
linear-cli issues

# Your assigned issues
linear-cli issues --assignee me

# Filter by team and state
linear-cli issues --team ENG --state "In Progress"

# Limit results
linear-cli issues --limit 10
```

### View Issue Detail

```bash
linear-cli view ENG-42
```

### Create Issue

```bash
# Interactive mode
linear-cli create

# With flags
linear-cli create --title "Fix login bug" --team ENG --priority 2
```

### Update Issue Status

```bash
# Interactive state picker
linear-cli update ENG-42

# Direct update
linear-cli update ENG-42 --state "Done"
```

### Assign Issue

```bash
# Assign to yourself
linear-cli assign ENG-42

# Assign to team member
linear-cli assign ENG-42 --user "Jane Doe"
```

### Add Comment

```bash
# Opens editor
linear-cli comment ENG-42

# Inline comment
linear-cli comment ENG-42 "Looking into this now"
```

### List Teams

```bash
linear-cli teams
```

---

## 📁 Project Structure

```
linear-cli/
├── src/
│   ├── index.js    # CLI commands
│   ├── client.js   # Linear SDK client + config
│   └── format.js   # Output formatting utilities
├── package.json
├── .gitignore
├── LICENSE
└── README.md
```

---

## 📝 License

MIT — see [LICENSE](LICENSE)

---

## 💖 Support This Project

If this tool helped you, please consider donating to support continued development:

- **Solana (SOL):** `DScse4Skd1JpW3sc7RrdMeJdZVkUpXw6X98B28Uv9Gmp`
- **Bitcoin (BTC):** `bc1pzwa89e05x3ym25729tdduc0t77ktpe2xf24mwlw6ryamx3dz6v9q478eul`

Every satoshi and lamport counts. Thank you! 🙏
