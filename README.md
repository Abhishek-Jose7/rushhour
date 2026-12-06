# rushhour

### Performance and scalability audits, inside your coding agent.

`rushhour` is a portable Agent Skill with a bundled static scanner. Install it for your user or a project, open an app in a supported coding agent, and ask for an audit. The agent scans that app, explains the strongest findings, and can make small, reviewable fixes.

It covers common performance risks in **Next.js, React, Prisma, Drizzle, Postgres, Vercel, Docker, and Anthropic, OpenAI, and Vercel AI SDK integrations**.

## Quick start

From the app repository, install the skill with the [Skills CLI](https://github.com/vercel-labs/skills):

```sh
npx skills add OWNER/REPO --skill rushhour
```

Replace `OWNER/REPO` with the published GitHub repository. The CLI lets you choose supported agents and whether to install for this project or your user account. To install globally for all agents supported by the CLI:

```sh
npx skills add OWNER/REPO --skill rushhour -g -a '*'
```

Start or refresh a chat with the **app repository open**, then invoke the skill:

```text
/rushhour
```

For a read-only audit, use `/rushhour audit`. In agents with different skill syntax, ask: “Use rushhour to audit this repository for performance and scalability issues.”

> The Skills CLI currently requires Node.js 22.20+. The bundled scanner runs on Node.js 20+; target apps do not need a rushhour package or dependency.

## What a run looks like

With `/rushhour audit`, the agent detects the stack and reports high-priority findings without editing files. A full `/rushhour` run detects, audits, prioritizes, fixes safe findings one at a time, rescans, and writes a report.

Example finding from the included Next.js fixture:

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

The report identifies the route and code location, explains the likely impact, and labels the evidence. Findings are static or configuration-based; they are not runtime measurements.

During a full run, if expected users or target requests per second are missing, the agent asks once. If the team does not know, the values can remain unset and scale-gated guidance stays marked `not yet`.

## Commands

| Invocation | What it does |
| --- | --- |
| `/rushhour` | Full detect, audit, prioritized fixes, recheck, and report |
| `/rushhour audit` | Read-only static audit |
| `/rushhour fix` | Fix findings one at a time and recheck each rule family |
| `/rushhour recheck` | Compare the current scan with the saved snapshot |
| `/rushhour report` | Write `.rushhour/report.md` and update the snapshot |
| `/rushhour coverage` | Summarize catalog and detector coverage |

## Run the scanner directly

The direct CLI is useful for CI, scripting, and debugging. In the app repository, run the bundled scanner from the installed skill directory:

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root .
```

Useful options:

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root . --all
node <skill-root>/scripts/dist/rushhour.js scan --coverage --root .
node <skill-root>/scripts/dist/rushhour.js scan --rule n-plus-one --root .
node <skill-root>/scripts/dist/rushhour.js scan --ci --fail-on critical,regression --root .
```

Default scans return up to 20 findings grouped by route. `--all` expands the output. The CI regression check requires a saved baseline from `report` or `recheck`.

## Coverage and evidence

The catalog contains **301 check items across 122 rule families**. All 29 D1 families have static detectors. Two high-confidence D2 checks are implemented; the other 71 D2 families remain explicitly `UNVERIFIED` until detectors are available.

Evidence emitted in v1:

- **`static`** — source or AST structure, with file, line, and SHA-256 hash.
- **`config`** — explicit static budgets or deployment configuration.

The scanner does not claim runtime, production, or benchmark results. Catalog entries without a detector do not count as passes.

## State and budgets

`report` and `recheck` create or update these commit-friendly files in the app repository:

```text
.rushhour/
├── config.json
├── budgets.json
├── waivers.json
├── state.json
└── report.md
```

Default per-route budgets are 5 database calls, 5 outbound fetches, 3 independent sequential awaits, 2 client components, and 0 heavy imports. Adjust defaults or route-specific limits in `.rushhour/budgets.json`. The default scale gate is 10,000 expected users or 100 target RPS and can be changed in `.rushhour/config.json`.

`scan` and `/rushhour audit` are read-only. State-writing commands are explicit: `report` and `recheck`.

## Scope

`rushhour` audits performance and scalability. It does not inspect security issues, run a browser, benchmark the app, or run the target app's tests. Automated analysis is static; runtime-only checks remain unverified. Unsupported stacks are reported, and framework-specific rules are disabled.

## Contributing

To add a detector:

1. Register a `RuleDefinition` for a family in `docs/catalog-seed.md`, including applicability, evidence, confidence, impact, and recipe path.
2. Add its evidence-based recipe under `skills/rushhour/references/rules/`.
3. Add the issue to the bad fixture and keep the good fixture clear; cover both outcomes in a test.
4. Build and verify the scanner, then commit the rebuilt bundle.

```sh
npm ci
npm run build
npm run typecheck
npm test
```

The catalog generator validates item IDs and generates `src/catalog/seed.generated.ts`; do not edit that generated file by hand.
