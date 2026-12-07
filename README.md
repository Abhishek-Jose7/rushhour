<div align="center">

<img src="docs/rushhour-mark.svg" alt="rushhour logo: a road-shaped R with a forward arrow" width="88" height="88">

<h1>rushhour</h1>

<strong>Find the bottlenecks before traffic does.</strong>

Installable agent skill · Static performance scanner · Reviewable fixes

<img alt="Portable agent skill" src="https://img.shields.io/badge/agent%20skill-portable-167D8D?style=flat-square">
<img alt="Node.js 20 or newer" src="https://img.shields.io/badge/Node.js-20%2B-43853D?style=flat-square&logo=node.js&logoColor=white">
<img alt="Static and configuration evidence" src="https://img.shields.io/badge/evidence-static%20%2B%20config-6658C7?style=flat-square">

[Install](#install) · [Run an audit](#run-an-audit) · [See an example](#example-n1-query) · [Coverage](#coverage)

</div>

---

`rushhour` teaches a coding agent how to inspect an app for performance and scalability risks, use a bundled deterministic scanner, and work through findings safely. The scan runs against the app repository you already have open; you do not add a rushhour dependency to that app.

<table>
  <tr>
    <th align="left">Find</th>
    <th align="left">Fix</th>
    <th align="left">Verify</th>
  </tr>
  <tr>
    <td>Static and configuration findings, grouped by route.</td>
    <td>One focused change at a time, with uncertain items left open.</td>
    <td>Rescan each changed rule and write a report of the remaining work.</td>
  </tr>
</table>

**Stack coverage:** Next.js · React · Prisma · Drizzle · Postgres · Vercel · Docker · Anthropic, OpenAI, and Vercel AI SDKs

## Install

From the app repository, install with the [Skills CLI](https://github.com/vercel-labs/skills). Replace `OWNER/REPO` with the published GitHub repository:

```sh
npx skills add OWNER/REPO --skill rushhour
```

The CLI lets you choose the agent and install scope. To install globally for all agents supported by the CLI:

```sh
npx skills add OWNER/REPO --skill rushhour -g -a '*'
```

The installer currently requires Node.js 22.20+. The bundled scanner runs on Node.js 20+.

## Run an audit

Open the **app project** in your coding agent and invoke the installed skill:

```text
/rushhour
```

For a read-only audit, use `/rushhour audit`. If an agent uses another skill syntax, ask: “Use rushhour to audit this repository for performance and scalability issues.”

### The full run

The skill guides the agent through this loop. You see findings as it goes, and the agent keeps changes small enough to review.

<p align="center">
  <img src="docs/rushhour-workflow.svg" alt="Rushhour workflow: open the app, scan and prioritize findings, fix or leave each finding open, then recheck and report" width="100%">
</p>

1. **Detect the app.** Identify the supported stack and route map. If the stack is unsupported, stop framework-specific analysis.
2. **Scan and prioritize.** Run deterministic static checks; order findings by tier, severity, confidence, and route.
3. **Resolve one finding at a time.** Make a minimal safe change. If evidence is weak or a behavior change is unclear, leave the item open for review.
4. **Recheck and report.** Rescan the changed rule family, compare the result with the snapshot, and summarize fixed and remaining findings.

On the first full run, if expected users or target requests per second are unset, the agent asks once. Unknown values can stay unset; scale-gated advice then stays `not yet`.

## Example: N+1 query

The scanner may report a database call inside a loop:

```ts
for (const user of users) {
  await prisma.post.findMany({ where: { userId: user.id } });
}
```

That pattern can issue one query for each user. The scanner reports the code location and static evidence; it does not claim to have measured database latency.

```json
{
  "rule": "n-plus-one",
  "route": "/api/users",
  "file": "app/api/users/route.ts",
  "line": 9,
  "message": "Database query runs inside an iteration.",
  "severity": "high",
  "confidence": "high",
  "evidence": "static"
}
```

A possible remedy is to load the related rows with the ORM relation or a single `in` query. The agent checks which option fits the schema and preserves authorization filters and the response shape. If it cannot establish a safe change, it reports the finding without guessing.

## What it checks

| Area | Examples |
| --- | --- |
| App and routes | N+1 calls, duplicate requests, sequential awaits, unbounded lists, missing cancellation |
| Database | Missing indexes, expensive queries, unsafe pagination, connection-pool and transaction patterns |
| Delivery | Cache configuration, large imports, images and scripts, Docker and serverless settings |
| AI calls | Missing timeouts, retry handling, non-streaming responses, token budgets and call waterfalls |

`scan --coverage` currently reports **301 catalog items across 122 families**. **31 families currently have detectors: 29 D1 and 2 D2.**

| Tier | Families | Status |
| --- | ---: | --- |
| D1 | 29 | Implemented with static detectors |
| D2 | 73 | 2 implemented; 71 remain `UNVERIFIED` |

Catalog entries without a detector are not passes. Evidence in v1 is `static` (source or AST structure) or `config` (explicit budgets or deployment configuration). Runtime-only checks stay unverified.

## Commands

| In the agent | Result |
| --- | --- |
| `/rushhour` | Full detect, audit, prioritized fixes, recheck, and report |
| `/rushhour audit` | Read-only static audit |
| `/rushhour fix` | Fix findings one at a time and recheck each rule family |
| `/rushhour recheck` | Compare with the saved snapshot and open the visual report |
| `/rushhour report` | Write the Markdown report and visual dashboard |
| `/rushhour coverage` | Show catalog and detector coverage |

### Direct CLI

The CLI is useful for CI, scripts, and debugging; it is optional for normal agent use.

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root .
node <skill-root>/scripts/dist/rushhour.js scan --coverage --root .
node <skill-root>/scripts/dist/rushhour.js scan --ci --fail-on critical,regression --root .
node <skill-root>/scripts/dist/rushhour.js recheck --open --root .
```

Default output starts with a count and confidence summary for each implemented rule, then shows at most 20 prioritized findings. It rotates across rules and routes and shows no more than three findings per rule. Add `--all` for the full result set or `--rule <family>` to rescan one family. CI regression checks require a saved baseline from `report` or `recheck`.

The scanner honors `.gitignore` and always skips dependency, build, coverage, generated, agent-state, and `.env*` paths before parsing source. It also skips `tests`, `scripts`, `e2e`, migrations, and test/spec/story files by default. Use `--include-tests` to include those default-excluded paths. The scanner processes source files in batches, disposes its AST after the scan, and caps a scan at 5,000 files by default; it reports a warning when the cap makes a scan partial. Raise the limit with `--max-files N`.

## Reports and budgets

`report` and `recheck` create or update this state in the app repository:

```text
.rushhour/
├── config.json
├── budgets.json
├── waivers.json
├── state.json
├── report.md
└── report.html
```

The HTML dashboard compares the current scan with the saved baseline, summarizes open findings by rule and severity, shows changed route metrics, and highlights the highest-priority items. It is self-contained and works offline. Use `recheck --open` or `report --open` to open it in your system browser. A normal `/rushhour` remediation run opens the dashboard after its final recheck; `/rushhour audit` remains read-only and does not create report files.

Default per-route budgets:

| Database calls | Outbound fetches | Sequential awaits | Client components | Heavy imports |
| ---: | ---: | ---: | ---: | ---: |
| 5 | 5 | 3 | 2 | 0 |

Adjust them in `.rushhour/budgets.json`. The default scale gate is 10,000 expected users or 100 target RPS; configure it in `.rushhour/config.json`.

## Boundaries

- Performance and scalability only; security checks are outside this skill.
- Static and configuration analysis only. It does not run browsers, benchmarks, load tests, or the app's tests.
- Unsupported stacks are reported and framework-specific rules are disabled.
- `scan` and `/rushhour audit` are read-only. `report` and `recheck` are the explicit state-writing commands.

## Develop

```sh
npm ci
npm run build
npm run typecheck
npm test
```

Add recipes under `skills/rushhour/references/rules/`. Register detectors against `docs/catalog-seed.md` and cover new rules with bad and good fixtures. The catalog generator validates item IDs and writes `src/catalog/seed.generated.ts`; do not edit that generated file by hand.
