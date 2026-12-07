# Route budgets and CI

Budgets are not code findings. The first `report` or `recheck` records each route's observed counters as its initial ratchet. Later runs flag increases; they never silently raise a budget. When a counter falls, its ratchet tightens to the improved value.

Database call counts follow calls reachable from exported route handlers and functions they invoke. The broader count of calls in imported files is only an upper bound and must be labeled as reachable-file context, not route execution.

Use `scan --ci --fail-on critical,new` to gate critical findings and findings added since the last saved report. With no previous run, CI reports the missing comparison explicitly.
