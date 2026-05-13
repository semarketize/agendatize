# Git Hooks — Security Pre-Commit

This directory contains Git hooks for local development security checks.

## Available Hooks

### `pre-commit`

Blocks commits that include `.env` files or other environment configuration files.

**What it checks:**
- Any file starting with `.env` in the staged changes (e.g., `.env`, `.env.local`, `.env.production`)
- Warns about hardcoded secrets in staged TypeScript/JavaScript/JSON files (interactive — allows override with `y`)

**What it does on violation:**
- Prints a clear error message with the blocked files
- Suggests the exact commands to fix the issue
- Exits with code 1, aborting the commit

## Setup

Activate the hooks for this repository:

```bash
git config core.hooksPath .githooks
```

To verify it's working:

```bash
touch .env.test
git add .env.test
git commit -m "test"
# Should fail with: "❌ COMMIT BLOCKED"
```

## Deactivate

If you need to bypass temporarily (not recommended):

```bash
git config --unset core.hooksPath
```

Or use `--no-verify` flag (emergencies only):

```bash
git commit --no-verify -m "..."
```

## CI Integration

For server-side enforcement, see `.github/workflows/block-env-files.yml`.
The CI runs independently and will block pushes/PRs even if the local hook is not installed.
