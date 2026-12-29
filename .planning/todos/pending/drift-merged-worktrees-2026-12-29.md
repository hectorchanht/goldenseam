# Remove merged worktrees and branches

Severity: low. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F11).

**Problem:** 7 older worktrees under `.claude/worktrees/` and their branches, plus `focus-lock-difficulty`, `icon-law` and `visible-affordance`, have no commit missing from `main`.

**Suggested fix:** For each worktree check for uncommitted files and a live session, then `git worktree remove` (no `--force`) and `git branch -d`.

**Done when:** `git worktree list` shows only active work.
