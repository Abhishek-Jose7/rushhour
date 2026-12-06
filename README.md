<div align="center">

<h1>rushhour</h1>

<strong>Find the bottlenecks before traffic does.</strong>

An installable agent skill for auditing and fixing performance and scalability issues in web apps.

<img alt="Portable agent skill" src="https://img.shields.io/badge/agent%20skill-portable-167D8D?style=flat-square">
<img alt="Node.js 20 or newer" src="https://img.shields.io/badge/Node.js-20%2B-43853D?style=flat-square&logo=node.js&logoColor=white">
<img alt="Static and configuration evidence" src="https://img.shields.io/badge/evidence-static%20%2B%20config-6658C7?style=flat-square">

[Install](#install) · [Use in an agent](#use-in-an-agent) · [Example](#example-finding) · [Coverage](#coverage)

</div>

---

`rushhour` packages a portable `SKILL.md` workflow with a deterministic scanner. Install it in Codex, Claude Code, Cursor, or another supported agent; open your app repository; then ask the agent to audit or fix it. The agent runs the scanner against the open repository and handles the findings there.

**Stack coverage:** Next.js · React · Prisma · Drizzle · Postgres · Vercel · Docker · Anthropic, OpenAI, and Vercel AI SDKs

## Install

Run this from the app repository. Replace `OWNER/REPO` with the published GitHub repository:

```sh
npx skills add OWNER/REPO --skill rushhour
```

The Skills CLI lets you select the agents and install scope. To install globally for all agents supported by the CLI:

```sh
npx skills add OWNER/REPO --skill rushhour -g -a '*'
```

The installer currently requires Node.js 22.20+. The bundled scanner runs on Node.js 20+; the app being scanned needs no rushhour dependency.

## Use in an agent

Open the **app project** in your coding agent and invoke the installed skill:

```text
/rushhour
```

That starts the full audit-and-fix workflow. Use `/rushhour audit` for a read-only scan. If your agent uses different skill syntax, ask it: “Use rushhour to audit this repository for performance and scalability issues.”

### The workflow

```mermaid
flowchart LR
    A[Open app repository] --> B[Invoke rushhour]
    B --> C[Detect stack and scan]
    C --> D{Finding}
    D -->|Clear and safe| E[Make one focused fix]
    D -->|Unclear| F[Leave open or unverified]
    E --> G[Recheck]
    F --> G
    G --> H[Write report]
```

For a full run, the agent asks once for expected users and target requests per second if they are unknown. Leave either value unset when the team does not know; scale-gated guidance then remains `not yet`.

## Example finding

The scanner returns compact JSON. This example is from the included Next.js fixture:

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

In the agent workflow, rushhour uses the finding to inspect only the relevant code, make the smallest safe fix, and rescan that rule family before moving on. Low-confidence or unverifiable findings stay open for review.

## Commands

| In the agent | Result |
| --- | --- |
| `/rushhour` | Full detect, audit, prioritized fixes, recheck, and report |
| `/rushhour audit` | Read-only static audit |
| `/rushhour fix` | Fix findings one at a time and recheck each rule family |
| `/rushhour recheck` | Compare the current scan with the saved snapshot |
| `/rushhour report` | Write `.rushhour/report.md` and update the snapshot |
| `/rushhour coverage` | Show catalog and detector coverage |

### Direct CLI

The scanner is also available for CI, scripts, or debugging. This is optional for normal agent use:

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root .
node <skill-root>/scripts/dist/rushhour.js scan --coverage --root .
node <skill-root>/scripts/dist/rushhour.js scan --ci --fail-on critical,regression --root .
```

By default, scans return up to 20 findings grouped by route. Add `--all` to expand the result or `--rule <family>` to rescan one family. CI regression checks require a saved baseline from `report` or `recheck`.

## Coverage

The catalog tracks **301 check items across 122 rule families**.

| Tier | Families | Status |
| --- | ---: | --- |
| D1 | 29 | Implemented with static detectors |
| D2 | 73 | 2 implemented; 71 explicitly `UNVERIFIED` |

Evidence in v1 is `static` (source or AST structure) or `config` (explicit budgets or deployment configuration). Catalog entries without a detector are not passes. The scanner does not claim runtime, production, or benchmark results.

## Reports and budgets

`report` and `recheck` create or update these files in the app repository:

```text
.rushhour/
├── config.json
├── budgets.json
├── waivers.json
├── state.json
└── report.md
```

Default per-route budgets: **5** database calls · **5** outbound fetches · **3** sequential awaits · **2** client components · **0** heavy imports. Tune route limits in `.rushhour/budgets.json`. The default scale gate is 10,000 expected users or 100 target RPS; configure it in `.rushhour/config.json`.

## Scope and guardrails

- Performance and scalability only; security checks are outside this skill.
- Static and configuration analysis only. It does not run a browser, benchmarks, load tests, or the app's tests.
- Unsupported stacks are reported and framework-specific rules are disabled.
- `scan` and `/rushhour audit` are read-only. `report` and `recheck` are the explicit state-writing commands.

## Develop

```sh
npm ci
npm run build
npm run typecheck
npm test
```

Add recipes under `skills/rushhour/references/rules/`. Register detectors against the catalog in `docs/catalog-seed.md`, and cover new rules with bad and good fixtures. The catalog generator validates item IDs and writes `src/catalog/seed.generated.ts`; do not edit that generated file by hand.
