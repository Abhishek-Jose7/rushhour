# Decisions

## 2026-12-06 — Initial implementation

- Keep the single rename point in `src/product.ts` as `PRODUCT_NAME`; scripts derive their user-facing label and local state directory from it.
- Keep the skill framework-neutral. `skills/rushhour/SKILL.md` is the install entry point and documents equivalent invocation for Codex, Claude Code, and Cursor.
- Treat missing scale configuration as unknown. Scale-gated catalog items stay `not yet` until `.rushhour/config.json` provides a target; the tool will not invent expected user or RPS figures.
- Make `scan` and `audit` read-only. `report` and `recheck` are the explicit commands that write `.rushhour/` state and report files.
- Bundle TypeScript, ts-morph, and the scanner with esbuild so installed users only need Node 20+ and the repository being scanned.
- Use static evidence only. Detector confidence is recorded per finding; unavailable evidence remains unverified.
- Represent each seed family once and derive all 301 item classes/statuses from its family row; generation fails on missing, extra, duplicated, or misassigned IDs.
- Keep the initial M1 detector set to `n-plus-one` and `missing-timeout`; coverage labels other D1 entries `UNVERIFIED (D1 pending)` until M2 implements them.
- Use a conservative static heuristic for M1 findings: database calls inside loop constructs and outbound `fetch` calls without a visible timeout or abort signal.
- Use CommonJS bundles for Node 20 compatibility with ts-morph's TypeScript compiler dependency; the dist directory declares its local module type so the root repository can remain ESM.
- For M2, keep detectors AST-backed for TS/JS code and use narrowly scoped source/config parsing where ASTs do not apply (Prisma schema and deployment regions); findings contain metadata only, never source snippets.
- Restrict whole-library import findings to client files, and label each detector's confidence so static heuristics do not imply runtime measurements.
- Seed the bad fixture with at least one example for every implemented D1 family; keep the good fixture free of findings to catch broad heuristics.
- Use one portable `SKILL.md` workflow for Codex, Claude Code, and Cursor; keep the main instructions under 150 lines and load only the relevant tier and rule recipe.
- Keep `audit` read-only and expose `scan --rule <family>` so a single changed rule can be rechecked without printing the full finding set.
- During a full skill run, ask once for expected users and target RPS when unset; preserve nulls when the team does not know so scale-gated items remain not-yet.
- Rank routes as home (4), auth/dashboard (3), list/API (2), and other (1); order route groups by their highest severity × confidence × route-rank score, then order findings within a route by risk and tier. Route-map work counts include relative-import component trees and independent awaited statements.
- Use default static budgets of 5 DB calls, 5 outbound fetches, 3 sequential awaits, 2 client components, and 0 heavy imports per route; teams may override these in `.rushhour/budgets.json`.
- Default scale gate is 10,000 expected users or 100 target RPS, configurable in `.rushhour/config.json`; either threshold enables advisory-only scale-gated entries.
- Treat an unavailable CI regression baseline as a failing check when `regression` is requested, rather than reporting an unverifiable pass.
- Preserve the most recent recheck diff in state so a following report retains the static deltas and stale-evidence list.
- Register all 73 D2 families with generated recipe stubs. Implement only two clear static/config cases in M5: production dependency handling in Dockerfiles that declare dev dependencies, and DB/upstream work inside health probes. Leave the other 71 planned, low-confidence families UNVERIFIED; do not turn absence of optional telemetry or deployment config into a finding.
