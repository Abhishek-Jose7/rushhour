<div align="center">

<img src="docs/rushhour-mark.svg" alt="rushhour logo: a road-shaped R with a forward arrow" width="88" height="88">

<h1>rushhour</h1>

<strong>Find the bottlenecks before traffic does.</strong>

Agent skill · npx CLI · Static performance scanner · Reviewable fixes

<img alt="Portable agent skill" src="https://img.shields.io/badge/agent%20skill-portable-167D8D?style=flat-square">
<img alt="Node.js 20 or newer" src="https://img.shields.io/badge/Node.js-20%2B-43853D?style=flat-square&logo=node.js&logoColor=white">
<img alt="Static and configuration evidence" src="https://img.shields.io/badge/evidence-static%20%2B%20config-6658C7?style=flat-square">

[Install](#install) · [Run an audit](#run-an-audit) · [See an example](#example-n1-query) · [Coverage](#coverage)

</div>

<p align="center">
  <img src="docs/rushhour-quickstart.svg" alt="Choose Rushhour's recommended coding-agent skill for in-chat reviews and fixes, or use the CLI for terminal and CI scans" width="100%">
</p>

---

<table>
  <tr>
    <th align="left" width="50%">🤖 Recommended · Agent skill</th>
    <th align="left" width="50%">⌘ npm CLI</th>
  </tr>
  <tr>
    <td>Use <code>/rushhour</code> when you want the coding agent to inspect findings in context, make requested fixes, and recheck the app.</td>
    <td>Use <code>npx rushhour</code> for direct scans, scripts, and CI. It reports findings; it does not edit app code.</td>
  </tr>
</table>

<p><strong>Checks:</strong> Next.js · React · Prisma · Drizzle · Postgres · Vercel · Docker · Anthropic, OpenAI, and Vercel AI SDKs</p>

## Install

### Recommended: use the agent skill

Use the skill when you want Rushhour to work with your coding agent inside the app project: it can review findings in context, make requested fixes, recheck them, and open the dashboard.

```sh
npx skills add Abhishek-Jose7/rushhour --skill rushhour
```

The [Skills CLI](https://github.com/vercel-labs/skills) lets you choose the agent and install scope. To install globally for all agents supported by the CLI:

```sh
npx skills add Abhishek-Jose7/rushhour --skill rushhour -g -a '*'
```

Pushing a change to this GitHub repository does **not** automatically change skill copies already installed on people's computers. Check for an update, then pull it with the [Skills CLI](https://github.com/vercel-labs/skills/blob/main/docs/commands.md):

```sh
npx skills check
npx skills update rushhour -p   # project install, run from that project
npx skills update rushhour -g   # global install
```

The update command fetches the latest skill from its recorded GitHub source. Project and global installations update separately. The installer currently requires Node.js 22.20+. The bundled scanner runs on Node.js 20+.

### Use the npm CLI for terminal and CI scans

Run the standalone scanner without adding Rushhour to your app's dependencies:

```sh
npx rushhour --help
npx rushhour scan --root .
```

`npx rushhour` scans the current folder by default. Run it inside your app, or pass the app folder explicitly. For example, `--root .` from `C:\readiness` scans the Rushhour source repo, not your app, and can correctly report an unsupported stack.

```powershell
# from the app folder
npx rushhour scan --root .

# or from another folder
npx rushhour scan --root C:\path\to\your\app
```

## Run an audit

Open the **app project** in your coding agent and invoke the installed skill:

```text
/rushhour
```

For a read-only audit, use `/rushhour audit`. If an agent uses another skill syntax, ask: “Use rushhour to audit this repository for performance and scalability issues.”

### The full run

The skill guides the agent through this loop, keeping each proposed change small enough to review.

<p align="center">
  <img src="docs/rushhour-workflow.svg" alt="Rushhour workflow: open the app, scan and prioritize findings, fix or leave each finding open, then recheck and report" width="100%">
</p>

On the first full run, if expected users or peak requests per second are unset, the agent asks once. Until both are configured, severity is capped at medium.

## Example: N+1 query

Repeated database requests inside a loop can make a page slow as the list grows. The agent checks the real code before suggesting a safe batch-loading fix.

<details>
  <summary>See the code pattern and example finding</summary>

```ts
for (const user of users) {
  await prisma.post.findMany({ where: { userId: user.id } });
}
```

That pattern can issue one query for each user. The scanner reports the code location and static evidence; it does not claim to have measured database latency.

```json
{
  "rule": "n-plus-one",
  "id": "rh-8a4f13c2",
  "route": "/api/users",
  "file": "app/api/users/route.ts",
  "line": 9,
  "message": "Database query runs inside an iteration.",
  "severity": "high",
  "confidence": "high",
  "evidence": "static"
}
```

The exact fix depends on your schema and authorization rules; the agent should preserve both when batching the lookup.

</details>

## What Rushhour looks for

| 🧭 App behavior | 🗄️ Database | 📦 Delivery | ✨ AI requests |
| --- | --- | --- | --- |
| Duplicate work, slow lists, requests that keep running after you leave | Unbounded reads, repeated lookups, missing indexes, unsafe paging | Cache setup, large imports, images, scripts, serverless settings | Missing timeouts, instant retries, repeated calls, response streaming |

### Coverage today

<table>
  <tr>
    <td align="center"><strong>301</strong><br>catalog items</td>
    <td align="center"><strong>122</strong><br>families</td>
    <td align="center"><strong>30</strong><br>families with detectors</td>
    <td align="center"><strong>71</strong><br>D2 families still unverified</td>
  </tr>
</table>

Rushhour does **not** automatically check all 301 catalog items. The remaining entries include planned work, manual reviews, runtime measurements, references, and a separate security pack. Unverified items are not passes.

<details>
  <summary>See the detector coverage by tier</summary>

| Tier | Families | Status |
| --- | ---: | --- |
| D1 | 28 | Implemented with static detectors |
| D2 | 73 | 2 implemented; 71 remain unverified |

Route budgets are tracked separately. Findings use source patterns (`static`) or explicit configuration (`config`); Rushhour does not measure production latency.

</details>

## Commands

| In the agent | Result |
| --- | --- |
| `/rushhour` | Full detect, audit, prioritized fixes, recheck, and report |
| `/rushhour audit` | Read-only static audit |
| `/rushhour fix` | Fix findings one at a time and recheck each rule family |
| `/rushhour fix rh-<id>` | Focus on a specific card from the dashboard |
| `/rushhour recheck` | Compare with the saved snapshot and open the visual report |
| `/rushhour report` | Write the Markdown report and visual dashboard |
| `/rushhour coverage` | Show catalog and detector coverage |

### Direct CLI

The CLI is useful for CI, scripts, and debugging; it is optional for normal agent use.

```sh
npx rushhour --help
npx rushhour scan --root .
npx rushhour scan --coverage --root .
npx rushhour report --open --root .
```

For an installed agent skill, you can also run its bundled CLI directly:

```sh
node <skill-root>/scripts/dist/rushhour.js scan --root .
node <skill-root>/scripts/dist/rushhour.js scan --coverage --root .
node <skill-root>/scripts/dist/rushhour.js scan --ci --fail-on critical,new --root .
node <skill-root>/scripts/dist/rushhour.js recheck --open --root .
node <skill-root>/scripts/dist/rushhour.js config --expected-users 10000 --target-rps 100 --root .
```

The npm CLI is published separately from the GitHub agent skill. Updating one does not automatically update the other.

Replace the sample scale values with your own expected users and peak requests per second. Until both values are set, finding severity is capped at medium.

<details>
  <summary>Advanced scan options and file limits</summary>

Default output starts with a count and confidence summary for each implemented rule, then shows at most 20 prioritized findings. It rotates across rules and routes and shows no more than three findings per rule. Add `--all` for the full result set or `--rule <family>` to rescan one family. CI checks for new findings compare against the last saved `report` or `recheck`.

The scanner honors `.gitignore` and always skips dependency, build, coverage, generated, agent-state, and `.env*` paths before parsing source. It also skips `tests`, `scripts`, `e2e`, migrations, and test/spec/story files by default. Use `--include-tests` to include those default-excluded paths. The scanner processes source files in batches, disposes its AST after the scan, and caps a scan at 5,000 files by default; it reports a warning when the cap makes a scan partial. Raise the limit with `--max-files N`.

</details>

## Reports and budgets

<table>
  <tr>
    <th align="left">🔎 Scan</th>
    <th align="left">📊 Report</th>
    <th align="left">🔁 Recheck</th>
  </tr>
  <tr>
    <td>Read-only results; no report files created.</td>
    <td>Save a snapshot and open the visual dashboard.</td>
    <td>Compare the app with the previous saved snapshot.</td>
  </tr>
</table>

The dashboard compares the last check with the current one, shows what remains to fix, and keeps exact code locations in folded technical details. It works offline and makes no runtime-performance claims.

<details>
  <summary>Files, place labels, and route budgets</summary>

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

Friendly place names are inferred from your app paths. Override any name by creating `.rushhour/labels.json` with a JSON object from route names to labels. For example, `/api/v1/export/account.json` can appear as “Account export.” Keep labels stable between runs so the comparison can match the same issue.

Route budgets are learned from the first saved report. Each route starts with its observed counters; later runs flag increases and lower the ratchet when a counter improves. Budget changes are shown separately from code findings. Database call budgets count calls reachable through invoked route handlers; imported-file call counts are labeled separately as an upper bound, not executed work.

Set scale targets with the `config` command above or edit `.rushhour/config.json`. No sample threshold is applied automatically.

</details>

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
