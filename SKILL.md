---
name: fub-lead-nurture
description: |
  Prevent leads from falling through the cracks in Follow Up Boss.
  Finds contacts in nurture stages with no pending follow-up and creates tasks.
  Use when: checking for orphaned leads, automating follow-up creation, 
  running nurture audits, or setting up automated lead care.
  Triggers: "check nurture", "orphaned leads", "missing follow-ups", 
  "FUB audit", "lead gaps", "nurture check".
---

# FUB Lead Nurture

Find leads slipping through the cracks. Auto-create follow-ups.

## Setup

Requires `FUB_API_KEY` environment variable in `~/.openclaw/.env`:
```
FUB_API_KEY=your_api_key_here
```

Get your API key: FUB Admin → API

## Quick Commands

```bash
# Check a specific stage for orphaned leads (dry run)
node scripts/fub-nurture-check.js --stage "Probate Nurture" --dry-run

# Check and create tasks for missing follow-ups
node scripts/fub-nurture-check.js --stage "Probate Nurture" --create-tasks

# Check all nurture stages
node scripts/fub-nurture-check.js --all-nurture --dry-run

# Assign tasks to specific user (default: API key owner)
node scripts/fub-nurture-check.js --stage "Probate Nurture" --assignee 1 --create-tasks
```

## How It Works

1. **Query FUB** → Get all contacts in the specified stage
2. **Check tasks** → For each contact, look for pending tasks
3. **Find gaps** → Contacts with no next action = at risk
4. **Create tasks** → Auto-generate follow-up tasks (if --create-tasks)
5. **Report** → Output summary of findings and actions

## Workflows

### Weekly Nurture Audit (Cron)
Schedule to run weekly (e.g., Monday 7 AM):
```
node scripts/fub-nurture-check.js --stage "Probate Nurture" --create-tasks
```
Creates same-day follow-up tasks for any contact without pending actions.

### Manual Audit
Run anytime to see who's being neglected:
```
node scripts/fub-nurture-check.js --stage "Past Clients" --dry-run
```

### Multi-Stage Check
Check all stages containing "Nurture":
```
node scripts/fub-nurture-check.js --all-nurture --dry-run
```

## Configuration

| Option | Description | Default |
|--------|-------------|---------|
| `--stage` | Stage name to check | Required (or --all-nurture) |
| `--all-nurture` | Check all stages with "Nurture" in name | false |
| `--dry-run` | Report only, don't create tasks | false |
| `--create-tasks` | Create follow-up tasks for gaps | false |
| `--assignee` | User ID to assign tasks to | API key owner |
| `--due` | Due date for tasks (today, tomorrow, +3d) | today |
| `--task-type` | Task type (Follow Up, Call, Email) | Follow Up |

## Output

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

## API Reference

See `references/fub-api.md` for endpoint details.

Key endpoints used:
- `GET /v1/people` — Query contacts by stage
- `GET /v1/tasks` — Check pending tasks for a person
- `POST /v1/tasks` — Create new tasks
- `GET /v1/stages` — List available stages
