# Future opt-in measurement design

These measurements are a future human- or CI-operated workflow. The rushhour agent and bundled v1 scanner never start them.

- Use the official `grafana/k6` container to run a deliberately small, documented set of route journeys against an isolated deployment.
- Use a Docker Postgres fixture with synthetic data for repeatable query-load measurements; do not point load tests at production by default.
- Use Lighthouse for page performance checks after the app is reachable, and retain the environment, route, device profile, and run command with results.
- A human or CI owner selects traffic shape, duration, concurrency, and safety limits. Stop on service-health errors or unexpected cost.
- Summarize results as route, sample count, p50/p95/p99, error rate, and run context in at most 20 lines. Never print environment values or connection strings.

This file describes the future design only; no k6, Lighthouse, Docker Postgres, or scale-simulator scripts are implemented here.
