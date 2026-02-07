# FUB Lead Nurture

An [OpenClaw](https://openclaw.ai) skill that prevents Follow Up Boss leads from falling through the cracks.

## What It Does

Finds contacts in nurture stages that have **no pending follow-up tasks** — leads that are being neglected. Optionally creates follow-up tasks automatically.

## Requirements

- [OpenClaw](https://openclaw.ai) (or run standalone with Node.js)
- Follow Up Boss account with API access
- `FUB_API_KEY` environment variable

## Installation

### As an OpenClaw Skill

Copy the `fub-lead-nurture` folder to your OpenClaw skills directory:

```bash
cp -r fub-lead-nurture ~/.openclaw/skills/
```

### Standalone

```bash
git clone https://github.com/jmkritt/fub-lead-nurture.git
cd fub-lead-nurture
export FUB_API_KEY="your_api_key_here"
```

## Usage

```bash
# Check a stage for orphaned leads (dry run)
node scripts/fub-nurture-check.js --stage "Probate Nurture" --dry-run

# Create follow-up tasks for orphaned leads
node scripts/fub-nurture-check.js --stage "Probate Nurture" --create-tasks

# Check all stages with "Nurture" in the name
node scripts/fub-nurture-check.js --all-nurture --dry-run

# Assign tasks to a specific user
node scripts/fub-nurture-check.js --stage "Past Clients" --assignee 1 --create-tasks
```

## Options

| Option | Description | Default |
|--------|-------------|---------|
| `--stage <name>` | Stage name to check | Required |
| `--all-nurture` | Check all stages containing "Nurture" | false |
| `--dry-run` | Report only, don't create tasks | false |
| `--create-tasks` | Create follow-up tasks for gaps | false |
| `--assignee <id>` | User ID to assign tasks to | API key owner |
| `--due <when>` | Due date: today, tomorrow, +3d | today |
| `--task-type <type>` | Follow Up, Call, Email | Follow Up |

## Example Output

```
=== FUB Lead Nurture Check ===
Stage: Probate Nurture
Found: 45 contacts

Contacts missing follow-up (18):
  • John Smith (id: 12345) - last activity: 14 days ago
  • Jane Doe (id: 12346) - last activity: 21 days ago
  ...

✓ Created 18 follow-up tasks
```

## Automation

Set up a cron job to run weekly:

```bash
# Every Monday at 7 AM
0 7 * * 1 cd /path/to/skill && node scripts/fub-nurture-check.js --stage "Probate Nurture" --create-tasks
```

Or use OpenClaw's built-in cron scheduler.

## Getting Your FUB API Key

1. Log into Follow Up Boss
2. Go to **Admin → API**
3. Copy your API key
4. Set it as an environment variable:
   ```bash
   export FUB_API_KEY="your_key_here"
   ```
   Or add to `~/.openclaw/.env` for OpenClaw.

## License

MIT — use it, modify it, share it.

## Author

Built by [Jeremy Kritt](https://github.com/jmkritt) with [OpenClaw](https://openclaw.ai).
