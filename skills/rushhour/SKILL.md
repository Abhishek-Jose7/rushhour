---
name: rushhour
description: Audit and fix performance and scalability problems in supported web apps using deterministic static checks.
---

# rushhour

Use this skill when a developer asks to audit, improve, recheck, or report performance or scalability in a web application. The installed skill runs in the agent chat with the app project open; the developer does not need to add rushhour as a dependency to that app.

## Choose the requested mode

| Request | Work to perform | Change app files? |
| --- | --- | --- |
| `/rushhour audit` or “audit this app” | Read-only scan, prioritize, explain the findings | No |
| `/rushhour` | Detect, scan, work through safe fixes, recheck, and summarize | Yes, for relevant fixes |
| `/rushhour fix` | Work through scan findings one at a time and recheck each changed family | Yes, for relevant fixes |
| `/rushhour fix rh-<id>` | Focus the fix workflow on the dashboard finding with that ID | Yes, for relevant fixes |
| `/rushhour recheck` | Compare the current scan with the saved snapshot and open the visual report | No source fixes |
| `/rushhour report` | Refresh the snapshot, report, and dashboard | No source fixes |
| `/rushhour coverage` | Show catalog and implemented-rule coverage | No |

Follow the requested mode. In particular, an audit stays read-only: do not fix code or create `.rushhour/` state during it. A request to fix findings authorizes small, relevant source changes, but it does not authorize unrelated refactors or external publishing.

## Find the project and scanner

1. Scan the project the developer has open. Use its repository root as `--root`; when the agent is already running at that root, the scanner defaults to the current directory.
2. Resolve the installed skill directory from this `SKILL.md`. The bundled scanner is at `<skill-root>/scripts/dist/rushhour.js`.
3. Run it with plain Node.js 20 or newer. The target app does not need to install rushhour or any npm package.
4. Do not copy a repository to a scratch directory as a workaround for scanner errors. If scanning fails, report the failure and its cause instead of presenting a partial scratch scan as if it were the project scan.

Example direct invocation:

```sh
node "<skill-root>/scripts/dist/rushhour.js" scan --root "<app-repo>"
```

The normal interface is the agent command (`/rushhour`). Direct CLI commands are useful for diagnosis, CI, or when the user asks for them.

## What the scanner does

Rushhour inventories routes and runs deterministic source and configuration checks. Supported stacks include Next.js and React, with ORM-specific checks for Prisma and Drizzle and configuration checks for Postgres, Vercel, and Docker. It does not run the app, browse pages, benchmark endpoints, or measure production latency.

Source findings have `static` evidence; configuration findings have `config` evidence. They are hypotheses based on visible code and configuration, not runtime measurements. Do not describe a static finding as a proven production incident or claim that a fix improved latency unless a real measurement supports that claim.

The catalog is broader than the implemented detector set. `UNVERIFIED`, `MANUAL`, `not applicable`, `not yet`, reference, and separate-pack entries are not clean passes. If the stack is unsupported, report that and stop framework-specific analysis.

## Scan behavior and options

- Discovery honors the app's `.gitignore` before parsing source. It always excludes `node_modules`, `.next`, `.git`, `dist`, `build`, `coverage`, `.agents`, `.rushhour`, and `.env*` paths.
- By default it also skips `tests`, `scripts`, `e2e`, `migrations`, and files named `*.test.*`, `*.spec.*`, or `*.stories.*`. `--include-tests` includes these default-excluded paths, while `.gitignore` and the always-excluded paths still apply.
- Files are added in batches, and the AST is released after the scan. The default source-file cap is 5,000. If the cap is reached, the scanner includes a warning and marks the scan partial; say that the result is incomplete. Raise the cap with `--max-files N` only when a fuller scan is useful.
- Default `scan` output includes a per-rule finding count and confidence, then at most 20 prioritized findings. It rotates across rules and routes and shows no more than three findings per rule. High-confidence, lower-count rule families get earlier attention.
- `truncated: true` means the default finding list omitted additional findings. It is separate from a source-file-cap warning. Use `--all` when the full finding list is needed; use `--rule <family> --all` to inspect every result for one family.
- Findings can name a shared file as `(shared; reachable from N routes: …)`. Treat the route list as context for prioritization, not proof that every route executes the code on every request.
- Severity reflects confidence, route importance, and configured scale. Medium-confidence findings cannot be high or critical. Until both expected users and peak requests per second are configured, severity is capped at medium.

Never read or print `.env` values. Do not copy credentials, database URLs, private data, or secret-bearing source into the chat or report. The scanner emits compact finding records; inspect only the referenced source needed to confirm a proposed fix.

## Read a finding

Each compact finding includes:

| Field | Meaning |
| --- | --- |
| `id` | Stable short identifier used by `/rushhour fix rh-<id>` |
| `rule` | Implemented detector family, such as `n-plus-one` |
| `route` | Route directly owning the file, or routes that reach a shared file |
| `file`, `line` | Source or configuration location to inspect |
| `message` | Static pattern the detector found |
| `severity` | Prioritization based on confidence, route importance, and configured scale |
| `confidence` | Strength of the static evidence: high, medium, or low |
| `evidence` | `static` source evidence or `config` configuration evidence |

When the developer gives a dashboard ID, run `scan --all` and select the finding whose `id` exactly matches it; do not substitute a different finding. If no ID matches, report that and ask which item they mean. Use severity to order review, not to decide whether a code change is safe. Confirm that the pattern exists at the reported location, check its callers and data flow, and look for existing bounds, cancellation, caching, or concurrency controls that the detector may not see.

### Example: N+1 query

A loop that issues a related query for each user can multiply database round trips:

```ts
for (const user of users) {
  await prisma.post.findMany({ where: { userId: user.id } });
}
```

The scan may report `n-plus-one` with `static` evidence. Before changing it, inspect how the result is used, how many users can be present, and whether `userId` is an authorization boundary. A batch query or ORM relation load may help, but preserve the authorization filter, ordering, and response shape. Recheck the rule after the change; do not claim a measured speedup without measurement.

## Workflow: read-only audit

1. Run `scan` once against the actual app root. If useful, run `detect` to confirm framework, ORM, and route inventory.
2. Check `supported`, route count, warnings, and `ruleSummary`. State whether the result is complete or partial.
3. Review the default top findings. Use `--all` only when the user requests a full inventory or when a specific investigation needs it; otherwise, prefer `--rule <family> --all` to keep the review focused.
4. For each reported item, explain the route, rule, location, evidence type, confidence, and likely impact. Separate high-confidence findings from heuristic findings.
5. Do not edit app files, initialize state, or write a report file in audit mode. End with the most useful next step, such as fixing one high-confidence finding or inspecting a specific family.

If the stack is unsupported, say that no framework-specific checks ran. If a file-cap warning appears, explicitly label the audit partial and do not describe missing findings as clean.

## Workflow: full run and fixes

Use this workflow for `/rushhour` or `/rushhour fix`:

1. Check the repository state before editing. Preserve the developer's existing changes and work only in files relevant to the selected finding.
2. Detect the stack and routes. If unsupported, stop framework-specific work and report the limitation.
3. If expected users or peak requests per second are unset, ask once for both values during a full run. Save confirmed values with `config --expected-users N --target-rps N` before the first report. If the developer does not know, leave them `null`; severity stays capped at medium.
4. Preserve a pre-fix snapshot with `report` when beginning a full remediation run. This records current route metrics as ratchets. Later runs flag increases only and tighten ratchets when metrics improve. `report` and `recheck` write `.rushhour/` state; do not use either in a read-only audit.
5. Prioritize by tier, then severity and confidence, with core user-facing and API routes considered first. Read only the relevant `references/tier-N.md` and `references/rules/<family>.md` when more guidance is needed.
6. Confirm one finding in the source. Consider whether the detector could have missed a bound or dependency. Do not make speculative changes for low-confidence findings; leave them open with the reason.
7. Make the smallest change that addresses the confirmed issue. Preserve authentication and ownership filters, transaction boundaries, stable ordering, pagination semantics, retries, cancellation, and response contracts. Do not combine unrelated cleanup with the fix.
8. Recheck every changed family with `scan --rule <family> --all`. Confirm the finding is gone and that related behavior remains intact. If a scanner warning makes the recheck partial, state that instead of calling it clear.
9. Run typecheck or app tests only when the developer asks or repository instructions require them. Do not run browser, load, benchmark, or performance suites as part of a static fix unless explicitly requested.
10. After the fixes, run `recheck --open` to compare against the last run, write `.rushhour/report.md` and `.rushhour/report.html`, and open the visual dashboard in the system browser. This is the final step before the chat summary. If automatic opening is unavailable, give the user a direct link to `.rushhour/report.html`. Summarize resolved, needs-review, new, remaining, and unverified items accurately.

If a change exposes a new dependency or the result differs from the hypothesis, stop and reassess that finding before proceeding. Do not force a fix to make the scanner quiet.

## Coverage and status

Run `/rushhour coverage` or `scan --coverage`. Explain catalog totals separately from detector coverage. For implemented rules, coverage can report:

- `finding (N)`: the detector found N static instances.
- `clean`: the rule applied to this supported stack and found no matching pattern.
- `not applicable`: the stack, configuration, or required feature does not meet the rule's conditions.
- `unsupported stack`: framework-specific analysis could not run.
- `UNVERIFIED (planned)`: no detector exists for that catalog family yet.

Do not turn a clean static result into a guarantee of runtime performance. Keep manual and measurement-only checks clearly unverified.

## Direct CLI reference

```sh
# Read-only route and stack inventory
node "<skill-root>/scripts/dist/rushhour.js" detect --root "<app-repo>"

# Read-only scan and coverage
node "<skill-root>/scripts/dist/rushhour.js" scan --root "<app-repo>"
node "<skill-root>/scripts/dist/rushhour.js" scan --coverage --root "<app-repo>"

# Focused and expanded findings
node "<skill-root>/scripts/dist/rushhour.js" scan --rule n-plus-one --all --root "<app-repo>"
node "<skill-root>/scripts/dist/rushhour.js" scan --all --root "<app-repo>"

# Optional CI gate; new-finding checks need a saved report/recheck from the last run
node "<skill-root>/scripts/dist/rushhour.js" scan --ci --fail-on critical,new --root "<app-repo>"

# Set expected users and peak requests per second (use the app's actual targets)
node "<skill-root>/scripts/dist/rushhour.js" config --expected-users 10000 --target-rps 100 --root "<app-repo>"

# State-writing operations
node "<skill-root>/scripts/dist/rushhour.js" recheck --open --root "<app-repo>"
node "<skill-root>/scripts/dist/rushhour.js" report --open --root "<app-repo>"
```

The CLI's `audit` and `fix` commands are scan aliases; the CLI itself never edits application code. Fixes happen in the coding agent workflow described above.

## State, waivers, and final response

`report` and `recheck` create or update `.rushhour/config.json`, `budgets.json`, `waivers.json`, `state.json`, `report.md`, and the self-contained visual dashboard `report.html`. Budget ratchets are captured per route from the first report and are not findings. Add `--open` to launch the dashboard in the system browser; use it after the final recheck in a full run. Treat these as project state and mention when they are created. `scan`, `detect`, and `scan --coverage` are read-only and do not generate a dashboard.

Record a waiver only when the developer accepts a finding and provides a reason. Include an expiry date in `.rushhour/waivers.json`; expired waivers return to open status. Do not use waivers to hide uncertainty.

Keep the final chat summary concise but complete: scan scope and stack, the highest-priority findings, what changed, what rechecks or requested validations passed, what remains open or unverified, whether state/report files were written, and any partial-scan warning. Never call a static result a benchmark.
