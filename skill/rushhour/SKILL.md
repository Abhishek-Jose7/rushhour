---
name: rushhour
description: Audit and fix performance and scalability problems in supported web apps using deterministic static checks.
---

# rushhour

Use this skill when a developer asks to audit, improve, recheck, or report performance or scalability in a web application.

## Invocation

Treat `/rushhour` with no subcommand as a full run: detect the stack, audit, prioritize, fix findings one at a time, recheck, and write a report. Support the natural-language subcommands `audit`, `fix`, `recheck`, `report`, and `coverage` with the meanings below. Codex, Claude Code, and Cursor should follow the same workflow.

Resolve the installed skill directory from this `SKILL.md`. Run the bundled script with plain Node 20+: `node <skill-root>/scripts/dist/rushhour.js <command> --root <repo-root>`. The repo being scanned does not need to install rushhour or any npm package.

## Guardrails

- Scope is performance and scalability. Security items are cataloged for a future separate pack; do not assess or fix them here.
- Never run a browser, load test, performance test suite, or the target repo's tests. Static checks are the only automated analysis.
- `audit` is read-only. Use `scan` or `audit`; do not call `report` or `recheck` during a read-only audit.
- Read only the compact JSON fields `rule`, `route`, `file`, `line`, `message`, `severity`, `confidence`, and `evidence`. The scanner does not print source code. When fixing one selected issue, inspect only the referenced code needed for a minimal change.
- Findings carry `static` or `config` evidence only. Never call a result measured or production-verified. Unverifiable checks remain `UNVERIFIED`, `MANUAL`, `not yet`, or reference-only.
- Never read or print `.env` values. Do not copy credentials or connection strings into reports, chat, or fixes.
- If the detected stack is unsupported, say so and stop framework-specific analysis. Do not guess how another stack behaves.
- Default scans return at most 20 findings, grouped by route. Use `--all` only when needed. Never request or print source snippets from the scanner.

## Workflow

### `audit`

Run `scan` once. Explain the detected stack and the highest-priority findings using only compact fields. Do not edit files or write `.rushhour/` state. If unsupported, state that rules were disabled.

### Full run (no subcommand) and `fix`

1. Run `detect`, then `report` once to initialize `.rushhour/` and preserve the pre-fix snapshot. `report` writes only `.rushhour/config.json`, `budgets.json`, `waivers.json`, `state.json`, and `report.md`.
2. If expected users or target RPS are unset, ask for both once during a full run and save the answers in `.rushhour/config.json`. If the developer does not know, leave the values `null`; scale-gated items stay `not yet` and must not be recommended.
3. Prioritize by tier, then severity and confidence, with home, auth, dashboard, and list routes first. Read the matching `references/tier-N.md` and that rule's recipe under `references/rules/` only when needed.
4. Fix one finding at a time with the smallest safe diff. Do not make speculative changes for low-confidence findings; report them as open or unverified.
5. If the repo has `tsconfig.json`, run `tsc --noEmit` after each fix. If it reports new type errors, revert only that fix and keep the finding open. Do not run tests.
6. Rescan the selected family with `scan --rule <family>`. Continue to the next finding only after the rescan.
7. Run `recheck` after all fixes, then `report`. Summarize static deltas, remaining findings, stale evidence, and coverage.

### `recheck`

Run `recheck` to rescan and compare with `.rushhour/state.json`. If a referenced file hash changed, treat the old evidence as stale and review it again. Report new findings as regressions only when a prior snapshot exists.

### `report`

Run `report` to write `.rushhour/report.md` and update the deterministic snapshot. Keep each “why it hurts” explanation to at most two sentences. Describe only static/config evidence; no pass is awarded without evidence.

### `coverage`

Run `scan --coverage`. Summarize item/family counts and distinguish checked statically, `UNVERIFIED`, `not yet`, reference, `MANUAL`, not a check, and separate pack. Do not treat catalog-only items as passes.

## Output and fixes

Keep chat summaries brief: route, rule, file:line, one-line impact, confidence, and what changed. Fix only the selected finding, recheck that family, and avoid bundling unrelated refactors. Record waived items in `.rushhour/waivers.json` with a reason and expiry; expired waivers return to open status.
