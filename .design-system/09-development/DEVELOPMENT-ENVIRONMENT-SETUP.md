# Development Environment Setup

Status as of 2026-12-11. This file records what the coding agents' tooling looks like for this repo, what was installed and how it was checked. It's a record, not a spec: when it disagrees with `AGENTS.md`, `CLAUDE.md` or `.design-system/README.md`, they win.

## 1. Repository verification

| Check | Result |
|---|---|
| Working directory | the repository root: any folder you clone into (`git clone <repository URL>`, then `pnpm install` there) |
| `git remote -v` | `origin https://github.com/surajqualityze/test-mussel.git` (fetch and push; matches) |
| Branch | `feat/f2-public-website` |
| HEAD | `d0c8533 feat(f2): complete frontend data foundation` |
| Working tree at start | 72 modified, 3 renamed (`RM`), 95 untracked; 0 stashes; `git diff --stat HEAD`: 77 files, +1498 / −311 |

Recent commits: `d0c8533` (F2 complete), `bfe6856` (F2d), `ab2ffb9` (F2a–F2c), `2ef8606` (F3.1–F3.5b), `2f767a2` (foundation).

All of the uncommitted work was left as found. No commit, push, merge, rebase, reset, clean, stash, branch switch, deploy or DNS/Vercel change was made.

## 2. Runtime and package manager

| Tool | Installed | Project requirement | Note |
|---|---|---|---|
| Node.js | 24.14.1 | `.nvmrc` = `22`; `engines.node` `>=22`; C-39 says Node 22 LTS | Works because engines allow ≥22, but local Node is newer than the pinned LTS. CI and Vercel should use 22 unless C-39 changes. |
| pnpm | 10.33.0 | `packageManager: pnpm@10.33.0`; `engines.pnpm` `>=10 <11` | Matches. |
| Claude Code CLI | 2.1.339 | n/a | Supports `claude plugin install`. |
| `gh` CLI | not installed | n/a | Not needed for this setup. |

`.npmrc` has `engine-strict=true`; `pnpm-workspace.yaml` ignores build scripts for `sharp` and `unrs-resolver`.

## 3. Agent skills and plugins

### 3.1 Before this setup

| Item | State for this repo |
|---|---|
| `vercel@claude-plugins-official` 0.56.0 | user scope, enabled (its bundled packages need `bun`, which isn't installed) |
| `figma` 2.2.211 | synced from claude.ai, loaded |
| Ponytail 5.3.3 | **not installed here.** Installed at project scope for another repo and local scope for `cms-dashboard`. |
| Superpowers | not installed anywhere |
| Modern Web Guidance | **not installed for Claude Code.** A Gemini copy, v1.0.4, sits at `~/.gemini/config/plugins/modern-web-guidance-plugin/`. Nothing in `~/.claude`, the repo or `~/.agents`. |
| Repo `.claude/` | only `launch.json` (modified, uncommitted: adds a `musclehub-3001` config) |

### 3.2 Ponytail (`dietrichgebert/ponytail`)

- **Latest:** 5.3.3; GitHub HEAD `14f133a` (2026-12-11).
- **Action:** installed at project scope. The version was current, so nothing needed upgrading; it simply wasn't installed for this repo.
  `claude plugin install ponytail@ponytail --scope project`
- **Recorded install:** scope `project`, version 5.3.3, commit `14f133a`, path `~/.claude/plugins/cache/ponytail/ponytail/5.3.3`.
- **Side effect to know about:** the install refreshed the `ponytail` marketplace clone (`ebd8654` → `14f133a`). The versioned cache folder `.../ponytail/5.3.3` is shared by every project that has 5.3.3, so the other repos' installs now load the `14f133a` files too. The version is the same; only post-release commits changed.
- **Skills:** `ponytail:ponytail`, `ponytail-audit`, `ponytail-debt`, `ponytail-gain`, `ponytail-help`, `ponytail-review`.
- **Hooks:** `hooks/claude-codex-hooks.json` and `hooks/claude-band.json`, which inject the ruleset and run a status band.
- **User config, not set (defaults apply):** `ledger` = true, which writes one row per task (cost, turns, tokens) to `~/.config/ponytail/band/<project>.csv` on this machine only. `webhookUrl` is empty, so nothing leaves the machine. `webhookToken` and `sendNames` are inert while there's no webhook. Run `/plugin configure ponytail@ponytail` to turn the ledger off.

### 3.3 Superpowers (`obra/superpowers`)

- **Latest:** 7.0.2. `claude-plugins-official` pins sha `22f0b46`, which is the `v7.0.2` tag, so the official marketplace was used rather than adding `obra/superpowers-marketplace`.
- **Action:** `claude plugin install superpowers@claude-plugins-official --scope project`
- **Recorded install:** scope `project`, version 7.0.2, commit `22f0b46`, path `~/.claude/plugins/cache/claude-plugins-official/superpowers/7.0.2`.
- **Skills:** `brainstorming`, `diagnosing-superpowers`, `dispatching-parallel-agents`, `executing-plans`, `finishing-a-development-branch`, `receiving-code-review`, `requesting-code-review`, `subagent-driven-development`, `systematic-debugging`, `test-driven-development`, `using-git-worktrees`, `using-superpowers`, `verification-before-completion`, `writing-plans`, `writing-skills`.
- **Hook:** a SessionStart hook (`hooks/run-hook.cmd session-start`) that loads `using-superpowers`.

### 3.4 Project file written by the installs

Both installs created `.claude/settings.json` (new and untracked; commit it only with the owner's approval):

```json
{
  "enabledPlugins": {
    "ponytail@ponytail": true,
    "superpowers@claude-plugins-official": true
  }
}
```

### 3.5 Google Modern Web Guidance (`GoogleChrome/modern-web-guidance`)

- **Latest:** npm `modern-web-guidance` 1.0.4 (publisher GoogleChrome, provenance attested; source repo `GoogleChrome/modern-web-guidance-src`). It provides the skills `modern-web-guidance` (124 guides) and the optional `chrome-extensions`.
- **Status: not installed.** `install` is an interactive wizard that asks which agents and scope to use, so it can't run in the agent's non-interactive shell. The owner has to run it (§6).
- **Telemetry:** on by default. It covers installation, plus every `search` and `retrieve` the agent runs later. Setting `DISABLE_TELEMETRY=1` turns all of it off. Setting it only in the install terminal covers only the install, so set it at user level as well (§6). The variable is generic: Claude Code honours `DISABLE_TELEMETRY` too, so this also turns off Claude Code's own usage telemetry.
- **Package-manager conflict:** the official command uses `npx`, and `AGENTS.md` and C-33 forbid `npx` in this repo. The rule exists for project dependency management and this is a user-level agent tool, but to stay inside the rule use `pnpm dlx` (§6). The two are equivalent: both fetch the same npm package and run its bin.
- **Existing rules to inspect before installing:** the wizard may offer to write into `.claude/` or `AGENTS.md`. Choose user scope (`~/.claude/skills/`) or project `.claude/skills/`, and don't let it edit `AGENTS.md` or `CLAUDE.md`: those files carry the project rules.

## 4. Conflicts with project rules (project rules win)

| New guidance | Project rule | Resolution |
|---|---|---|
| Ponytail plugin injects its full ruleset every session | `CODING-STANDARDS.md` §1 already adopts the Ponytail rules, adapted (rules 1–9) | Duplicate, not a conflict. §1 is the binding version; for example its rule 9 requires the "skipped / not checked / risks" closing. |
| Superpowers `using-git-worktrees`, `finishing-a-development-branch` (offer branches, merges, PRs) | No branch switch, commit, push or merge without explicit owner approval | Those steps still need owner approval. Superpowers itself says CLAUDE.md and AGENTS.md take precedence over its skills. |
| Superpowers `test-driven-development` (red/green for everything) | Verification strategy: targeted checks while building, full suite at milestone end; `CODING-STANDARDS` §1.5 tests non-trivial logic | Use TDD for non-trivial logic (§1.5). Don't apply it to copy or layout. |
| Superpowers `brainstorming` and `writing-plans` before coding | Milestone-by-milestone, question-first, spec is the source of truth | Compatible. Plans go in `.design-system/09-development/`, not a new folder. |
| Superpowers `dispatching-parallel-agents` and `subagent-driven-development` | Not a rule conflict | Use only when the owner asks; parallel writers must not touch the same files. |
| Modern Web Guidance (newest platform APIs) | Browser support is Baseline **Widely available** (`PERFORMANCE.md`) | Only use guides for Widely-available features, or ones with the fallback the guide documents. Newly-available or limited-availability APIs need progressive enhancement. |
| Modern Web Guidance `npx` command | pnpm only (C-33) | Use `pnpm dlx`. |

**Brand spelling: decided 2026-12-11, C-79 (MuscleHub).** Background: The brief for this run calls the brand "musclehub" and the domain `musclehub.com`, with demo users `sarah@musclehub.com` and `bharat@musclehub.com`. The spec says the opposite: README (*"Mussel Hub" is intentional. Never "Muscle Hub"*), C-01, and CODING-STANDARDS §6 (*never "muscle"*). Nothing in `src/` or `tests/` uses "musclehub" today. Nothing has been renamed. The owner should decide, and record the decision in `DECISIONS-LOG.md`, before any copy, metadata, URL or demo account uses either spelling.

## 5. Verification

| Check | Command | Result |
|---|---|---|
| Plugin records | `claude plugin list` (run in this repo) | `ponytail@ponytail` 5.3.3 project ✔ enabled; `superpowers@claude-plugins-official` 7.0.2 project ✔ enabled |
| Install records | `~/.claude/plugins/installed_plugins.json` | mussel-hub `projectPath` entries for both, with commits `14f133a` and `22f0b46` |
| Skills load in a fresh session here | `claude -p --model haiku --max-turns 1 "list skills containing superpowers or ponytail"` | All 6 Ponytail and all 15 Superpowers skills listed |
| Hook health | same run | Superpowers and Ponytail hooks ran without error. One `SessionEnd` hook was cancelled, and it belongs to the **Vercel** plugin (`session-end-cleanup.mjs`), not to the new installs. |
| Modern Web Guidance | n/a | Not installed yet, so not verified |

The current Claude Code session was started before the installs. New skills appear in the next session or after `/reload-plugins`.

## 6. Remaining manual setup (owner)

1. **Turn off Modern Web Guidance telemetry at user level** so later `search` and `retrieve` calls are covered too. This writes `HKCU\Environment`; open a new terminal and restart Claude Code afterwards:

   ```powershell
   setx DISABLE_TELEMETRY 1
   ```

2. **Run the Modern Web Guidance wizard** in a terminal. In the wizard choose Claude Code, and user scope or project `.claude/skills/`, and decline any edits to `AGENTS.md` or `CLAUDE.md`:

   ```powershell
   $env:DISABLE_TELEMETRY = "1"; pnpm dlx modern-web-guidance@latest install
   ```

   The command as originally requested, if you prefer it despite the pnpm-only rule:

   ```powershell
   $env:DISABLE_TELEMETRY = "1"; npx modern-web-guidance@latest install
   ```

3. **Optional:** turn off the Ponytail local ledger with `/plugin configure ponytail@ponytail`.
4. ~~Decide the brand spelling~~: decided, MuscleHub (C-79), and renamed in code, spec and Figma on 2026-12-11.
5. **Commit `.claude/settings.json`** only when you approve.

After step 2, the agent should verify the files the wizard wrote, that `modern-web-guidance` shows up in a fresh session's skill list, and that `DISABLE_TELEMETRY` is `1` in a new shell (`[Environment]::GetEnvironmentVariable('DISABLE_TELEMETRY','User')`).
