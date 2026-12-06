# rushhour

`rushhour` is a cross-agent skill and deterministic static scanner for performance and scalability in Next.js, React, Prisma/Drizzle, Postgres, Vercel/Docker, and Anthropic/OpenAI/Vercel AI SDK projects. It does not inspect security concerns, run a browser, benchmark an app, or run the target repo's tests.

## Install

Install the skill from this repository with the Skills CLI:

```sh
npx skills add <repo>
```

The skill entrypoint is `skill/rushhour/SKILL.md`. The committed bundle in `skill/rushhour/scripts/dist/` runs on plain Node 20+; the target app does not need a rushhour dependency.

## Use

Invoke `/rushhour` for a full detect, audit, prioritize, fix, recheck, and report flow. Natural-language subcommands are:

```text
/rushhour audit       # read-only scan
/rushhour fix         # apply findings one at a time
/rushhour recheck     # compare with the saved snapshot
/rushhour report      # write .rushhour/report.md and state
/rushhour coverage    # show compact catalog coverage
```

For a direct scan, run the bundled CLI from the app repository:

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root .
node <skill-root>/scripts/dist/rushhour.js scan --root . --all
node <skill-root>/scripts/dist/rushhour.js scan --coverage --root .
node <skill-root>/scripts/dist/rushhour.js scan --ci --fail-on critical,regression --root .
```

Default scans return compact JSON with up to 20 findings grouped by route. `--all` expands the result. `--rule <family>` limits a rescan to one rule. An unsupported stack is reported and framework-specific rules are disabled.

## State and evidence

`report` initializes commit-friendly `.rushhour/config.json`, `budgets.json`, `waivers.json`, `state.json`, and `report.md`. The team can set expected users and target RPS once; unset values stay null. The default scale gate is 10,000 expected users or 100 RPS and is configurable in `config.json`. Active scale-gated entries are advisory; below the gate or with unknown scale they are `not yet` and are not recommended.

Default route budgets are 5 database calls, 5 outbound fetches, 3 independent sequential awaits, 2 client components, and 0 heavy imports. Change defaults or per-route limits in `.rushhour/budgets.json`. CI reads the saved snapshot; `--fail-on regression` requires a prior `report` or `recheck` snapshot.

Evidence levels emitted by v1:

- `static`: AST or source/config structure, with file, line, and SHA-256 hash.
- `config`: explicit static budgets or deployment configuration.

`claimed`, `measured`, and `production` are not emitted in v1. No evidence means no pass. D2 families without a detector remain `UNVERIFIED`; the Dockerfile production-dependency and heavy health-probe checks are implemented with static/config evidence. Runtime-only checks remain unverified and point to the opt-in measurement design. `scan` and `audit` do not write the repo. `report` and `recheck` are explicit state-writing commands.

## Add a rule

1. Register a `RuleDefinition` for an existing family from `docs/catalog-seed.md` with its tier, applicability, minimum evidence, confidence, detector, impact, and recipe path.
2. Add the one-finding-per-family recipe under `skill/rushhour/references/rules/` and keep advice conditional on the finding's evidence.
3. Seed the bad Next.js fixture with the issue and keep the good fixture clean. Add a fixture test that asserts both outcomes.
4. Run `npm run build`, `npm run typecheck`, and `npm test`; commit the rebuilt `scripts/dist/rushhour.js`.

The catalog generator reads the seed file and rejects missing, extra, duplicate, or misassigned item IDs. Do not hand-edit `src/catalog/seed.generated.ts`.

## Developer checks

```sh
npm install
npm run build
npm run typecheck
npm test
```

These developer-side Vitest checks exercise the scanner against fixtures. The installed skill never runs tests in the app it scans.
