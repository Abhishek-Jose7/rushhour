# Catalog seed: item coverage map

Source of truth for the catalog. 301 numbered items from three lists are each mapped to exactly one family. Read this fully before writing catalog code.

- `C01-C26`: the original app-level performance list
- `A001-A105`: the broad engineering topic list (security, data, scalability, networking, caching, infra, reliability, observability)
- `B001-B170`: the detailed candidate list (API, DB/ORM, frontend, caching, backend, AI apps, deployment, real-user)

## Rules for the implementer

1. Create one catalog entry per item id (301 entries, none dropped). Each entry: `id`, `title` (from the index below), `family`, `class`, `status`.
2. A family is the unit of detection. Many items share one family on purpose; do not write a detector per item.
3. Add a unit test that asserts every id above exists exactly once in the catalog and every entry points to a defined family.
4. Add a `coverage` command (`scan --coverage`) that prints counts by status and class, and per item: checked statically / UNVERIFIED / not yet / reference / not a check / separate pack. Keep it under 40 lines of output by default.
5. Status meaning:
   - `D1`: implement the static detector in v1 milestones M1-M4.
   - `D2`: create the catalog entry, a stub rule (`planned`), an empty fixture case and a references/ recipe stub. Implement after v1 acceptance (milestone M5). The scan must report these as UNVERIFIED until implemented.
   - `CAT`: catalog entry only. No detector in v1. Behavior by class below.
6. Class meaning:
   - `detector` / `config`: static evidence (code or config).
   - `measure-only`: needs runtime data. Never run by the agent. Report UNVERIFIED and point to the opt-in measure scripts (human/CI only).
   - `scale-gated`: report `not yet` below the scale target in config.json, with a one-line reason. Above it, report as advisory with a recipe. Never recommend below the threshold.
   - `reference`: explanation text linked from related findings. No pass/fail.
   - `advisory`: recipe text attached to related findings. No pass/fail.
   - `manual`: cannot be verified from the repo. Report MANUAL.
   - `security-pack`: separate pack and command, same engine. Catalog entries only in v1.
   - `not-a-check`: tools or team process. Show once in the report's coverage section; never score.

## Counts

- items: 301 (C 26, A 105, B 170); families: 122
- items by status: CAT 90, D1 75, D2 136
- families by status: CAT 20, D1 29, D2 73
- items by class: advisory 6, config 35, detector 176, manual 2, measure-only 19, not-a-check 6, reference 12, scale-gated 35, security-pack 10

## Families

| family | status | class | items | what it checks |
|---|---|---|---|---|
| `blocking-scripts` | D1 | detector | B061, C18 | scripts without defer/async or the framework's loading strategy |
| `budgets-and-ci` | D1 | detector | B170 | static budgets, state diff, regression detection and --ci exit codes |
| `cache-no-invalidation` | D1 | detector | A065, B074 | cached data with no invalidation or revalidation after mutations |
| `cpu-work-in-handler` | D1 | detector | B091, B092 | sync CPU work or blocking I/O in request handlers (event loop) |
| `duplicate-fetch` | D1 | detector | B004, C02 | same URL or query fetched by sibling components or twice in one render |
| `duplicate-llm-calls` | D1 | detector | B115, B116 | identical LLM calls repeated in loops, retries or rerenders |
| `full-library-import` | D1 | detector | B049 | whole-library imports (lodash, moment, icon packs) shipped to the client |
| `llm-no-timeout-or-429-handling` | D1 | detector | B125, B126 | LLM calls with no timeout and no 429/failure handling |
| `missing-fk-index` | D1 | detector | A015, C01 | foreign keys and filtered columns without an index in the schema |
| `missing-timeout` | D1 | detector | A085, B045, B107, C10 | outbound calls, SDKs and DB statements with no timeout or signal propagation |
| `n-plus-one` | D1 | detector | A017, C07 | ORM or SQL call inside a loop or per item |
| `no-upstream-cancel` | D1 | detector | B124 | client disconnect does not cancel the upstream LLM or fetch |
| `non-streaming-llm-response` | D1 | detector | B111, B112, B113, C11 | LLM output buffered instead of streamed to the client |
| `offset-pagination-large` | D1 | detector | B021 | offset pagination on tables that will grow |
| `over-fetching` | D1 | detector | A016, B024, B041, B042, C21 | no select, deep includes, whole records for a few fields |
| `overuse-use-client` | D1 | detector | B046, B048, C17 | client boundaries too high; fetching/rendering that could stay on the server |
| `public-cache-of-user-data` | D1 | detector | B084, B087 | shared or public caching on responses that depend on cookies/session (critical) |
| `region-mismatch` | D1 | detector | B136, B137, C16 | app or function region differs from the database region |
| `request-no-abort` | D1 | detector | B001, B002, B019 | fetch in effects/handlers with no abort, cleanup or cancel on navigation |
| `retry-no-backoff` | D1 | detector | A086, A087, B005, B006 | retries without backoff, jitter or a cap |
| `search-no-debounce` | D1 | detector | C03 | input handlers that fire a request on every keystroke |
| `sequential-awaits` | D1 | detector | B017, B026, B027, B166, C14 | independent awaits chained instead of parallel; client and server waterfalls |
| `serverless-pool` | D1 | detector | A018, B031, B032, B109, B148, C22 | pool settings vs serverless concurrency; no pooler; per-request clients |
| `stale-response-race` | D1 | detector | B003 | older responses can overwrite newer state |
| `unbounded-history` | D1 | detector | B117, B118 | conversation history or context grows without truncation |
| `unbounded-promise-all` | D1 | detector | A042, B093, B094, B123 | Promise.all over unbounded arrays with no concurrency limit |
| `unbounded-query` | D1 | detector | B022, B023, C04 | list queries with no limit, take or pagination |
| `unoptimized-images` | D1 | detector | B056, B057, B058 | missing dimensions, lazy loading, responsive sizes or modern formats |
| `unvirtualized-long-list` | D1 | detector | B068, C20 | long or unbounded lists rendered in full |
| `ci-build-cache` | D2 | config | A048, A071, B141 | CI and build caching missing (dependency, framework and Docker layer caches) |
| `cold-start-weight` | D2 | config | A046, B110, B140 | heavy module-level imports and large server bundles |
| `conditional-requests` | D2 | config | B011, B012 | ETag/If-None-Match and 304 handling on custom handlers |
| `cors-preflight-cache` | D2 | config | A008 | CORS preflight not cached (Access-Control-Max-Age) |
| `cron-hygiene` | D2 | config | A093 | overlapping runs, runs on every instance, no lock or timeout |
| `dockerfile-quality` | D2 | config | A069, B142, B143, B144 | image size, multi-stage builds, dev dependencies in the final image |
| `function-limits` | D2 | config | B139 | maxDuration and memory settings for serverless functions |
| `graceful-shutdown` | D2 | config | B101, B150 | no SIGTERM handling for servers and workers; no draining |
| `health-checks` | D2 | config | A082, A083, B149 | missing or heavy health/readiness endpoints |
| `http2-tls-config` | D2 | config | A003, A052 | TLS termination and HTTP/2 support at the proxy or platform |
| `invocation-volume` | D2 | config | B138 | broad middleware matchers, frequent cron, polling hitting functions |
| `k8s-resources` | D2 | config | A070, B145 | requests/limits and autoscaler config in manifests |
| `migration-tracking` | D2 | config | A032 | schema changes without tracked migrations (db push only) |
| `no-error-tracking` | D2 | config | B167 | no frontend or backend error tracking |
| `no-metrics` | D2 | config | A097 | no request metrics exposed or collected |
| `no-rum` | D2 | config | C26 | no real-user monitoring (web-vitals, Speed Insights or equivalent) wired up |
| `no-tracing` | D2 | config | A096, B165, C15 | no OpenTelemetry or tracing setup |
| `proxy-config` | D2 | config | A058 | reverse proxy compression, keep-alive and buffering settings |
| `redis-config` | D2 | config | B082 | Redis maxmemory and eviction policy in compose/config |
| `response-compression` | D2 | config | B010 | gzip/brotli missing on text responses |
| `cache-control-config` | D2 | detector | A064, B075, B076, B085, B086, B151, B152, C24 | Cache-Control, s-maxage, stale-while-revalidate, immutable assets, TTLs |
| `cache-key-composition` | D2 | detector | B072, B073, B088 | keys missing user/tenant/params; collisions; duplicate entries |
| `cache-stampede` | D2 | detector | B071, B077, B078 | simultaneous misses, penetration and missing negative caching |
| `cdn-static-assets` | D2 | detector | A063, C05 | static assets served from the origin instead of a CDN |
| `cost-signals` | D2 | detector | A047, B134 | static cost signals (model choice, max_tokens, function memory/duration) |
| `css-bloat` | D2 | detector | B069, B070 | unused CSS and oversized CSS bundles |
| `eager-heavy-components` | D2 | detector | C13 | heavy below-the-fold components loaded eagerly |
| `expensive-joins` | D2 | detector | B034 | deeply nested includes and many-join queries |
| `font-loading` | D2 | detector | B059, B060 | font loading and preloading (next/font, display, preload) |
| `hot-data-uncached` | D2 | detector | B090, C08 | identical reads repeated per request with no cache layer |
| `http-keepalive` | D2 | detector | B016, B154 | keep-alive disabled or a new HTTP client per request |
| `hydration-mismatch` | D2 | detector | B047 | render-time Date/Math.random/window use causing mismatches |
| `idempotency-missing` | D2 | detector | A088, B099 | payment, webhook and job handlers without idempotency keys |
| `index-coverage` | D2 | detector | B035, B036 | composite indexes and column order vs actual where/orderBy usage |
| `instance-local-cache` | D2 | detector | B089 | in-process caches used as shared cache on multi-instance deploys |
| `large-component-trees` | D2 | detector | B067 | oversized components and deep trees |
| `large-payloads` | D2 | detector | B009 | whole result sets returned as JSON with no select or pagination |
| `layout-shift-risks` | D2 | detector | B050 | content that shifts layout (images, embeds, injected content) |
| `layout-thrashing` | D2 | detector | B051, B052 | interleaved DOM reads and writes |
| `locking-patterns` | D2 | detector | A026, A027 | read-modify-write without version checks; missing row locks where needed |
| `logging-hygiene` | D2 | detector | A095 | console logging in hot paths and loops; unstructured or sensitive payload logging |
| `memory-leak-patterns` | D2 | detector | A043, B062, B063 | listeners and intervals without cleanup; unbounded module-level caches |
| `memory-per-request` | D2 | detector | B103 | whole-file buffering and large in-memory arrays per request |
| `missing-bulk-ops` | D2 | detector | B044 | create/update in loops instead of bulk operations |
| `missing-code-splitting` | D2 | detector | C19 | large client imports with no dynamic import or route split |
| `no-optimistic-update` | D2 | detector | C12 | mutation then refetch where an optimistic update fits (low confidence) |
| `no-rate-limit` | D2 | detector | A006, A007, B007 | public endpoints with no rate limiting or backpressure |
| `non-sargable-queries` | D2 | detector | B037 | functions on indexed columns, leading-wildcard LIKE |
| `prefetch-opportunities` | D2 | detector | B018 | predictable next requests or routes not prefetched |
| `prepared-statements` | D2 | detector | B033 | string-built SQL; prepared statement issues behind poolers |
| `prompt-caching` | D2 | detector | B114 | large static prompts sent without provider prompt caching |
| `queue-patterns` | D2 | detector | A089, A092, B097, B098, B100, B102 | job retries without backoff, no dead-letter handling, dedup, priority or backpressure |
| `rag-efficiency` | D2 | detector | B129, B130, B133 | embeddings per item, repeated embeddings, unbounded vector topK |
| `read-before-write` | D2 | detector | B043 | select-then-update where upsert or a single statement works |
| `read-modify-write-race` | D2 | detector | A029 | read then write in one handler with no transaction or atomic update |
| `redis-client-reuse` | D2 | detector | B081 | Redis client created per request |
| `refetch-unchanged` | D2 | detector | B020 | refetching unchanged data (no staleTime, aggressive refetch-on-focus) |
| `render-time-compute` | D2 | detector | B054, B055, B065 | heavy computation or sync work during render or in effects |
| `request-batching` | D2 | detector | B008 | many small requests that could be batched |
| `rerender-hotspots` | D2 | detector | B053, B064, B066, C23 | inline props, unstable context values, memo misuse, unmemoized list items |
| `resource-cleanup` | D2 | detector | B030, B104 | streams, clients and connections not closed |
| `slow-work-in-handler` | D2 | detector | C06 | slow work (email, PDF, image, LLM) awaited in the request path instead of a job |
| `stream-config` | D2 | detector | B127, B128 | streaming timeouts, heartbeats and proxy buffering on streamed responses |
| `token-budget` | D2 | detector | B119 | no max_tokens and no per-user token caps |
| `tool-call-waterfall` | D2 | detector | B121, B122 | sequential tool calls that could run in parallel |
| `transaction-boundaries` | D2 | detector | B028, B029 | missing transactions; external calls inside long transactions |
| `unnecessary-count` | D2 | detector | B025 | COUNT queries on every list request or used as an existence check |
| `unnecessary-polling` | D2 | detector | B013, B014 | fixed-interval polling with no backoff or visibility handling |
| `unsafe-migration` | D2 | detector | A031 | lock-heavy SQL migrations (no CONCURRENTLY, table rewrites) |
| `unused-dependencies` | D2 | detector | A049, C09 | declared packages never imported; duplicate versions |
| `upstream-failure-handling` | D2 | detector | A084, B105, B106, B108, B135 | no fallback, circuit breaker or graceful degradation around external calls |
| `webhook-handling` | D2 | detector | A054 | heavy work before ack; no signature check or idempotency |
| `websocket-patterns` | D2 | detector | A055, B015 | no heartbeat or reconnect; a connection per component |
| `advisory-recipes` | CAT | advisory | B040, B079, B080, B095, B120, B132 | advice attached to findings (cache warming, multi-layer caching, worker threads, write amplification, model selection, reranking) |
| `manual-checks` | CAT | manual | A098, B169 | cannot be verified from the repo (alerts, availability monitoring) |
| `measure-db` | CAT | measure-only | A030, B038, B039 | full scans, lock contention and deadlocks (opt-in EXPLAIN and concurrency runs) |
| `measure-latency` | CAT | measure-only | A035, A036, A037, B161 | throughput and P50/P95/P99 latency (opt-in k6/measure scripts, run by a human or CI) |
| `measure-prod-telemetry` | CAT | measure-only | B083, B131, B162, B163, B164 | hit ratios, slow routes, slow queries, error rates, RAG latency (production telemetry) |
| `measure-runtime` | CAT | measure-only | B096, B168 | queue saturation and memory usage over time (opt-in) |
| `measure-web-vitals` | CAT | measure-only | B156, B157, B158, B159, B160 | LCP, INP, CLS, FCP, TTFB (opt-in Lighthouse or real-user data) |
| `team-process` | CAT | not-a-check | A103, A104, A105 | incidents, on-call, postmortems |
| `tools-not-properties` | CAT | not-a-check | A066, A067, A068 | IaC, Terraform, Helm are tools; check what they configure instead |
| `reference-distributed-data` | CAT | reference | A024, A025 | CAP and eventual consistency; linked from replica/cache findings |
| `reference-network` | CAT | reference | A050, A051, A056, A057, B153 | DNS, TCP vs UDP, network partitions, clock skew |
| `reference-observability` | CAT | reference | A094, A102 | monitoring vs observability |
| `reference-runtime` | CAT | reference | A044, A045 | garbage collection and thread safety |
| `reference-versioning` | CAT | reference | A062 | semantic versioning |
| `scale-compute` | CAT | scale-gated | A038, A039, A040, A041, B146, B147, B155, C25 | autoscaling, horizontal/vertical scaling, load balancing, scale-to-zero, overprovisioning |
| `scale-data-architecture` | CAT | scale-gated | A019, A020, A021, A022, A023, A028, A033, A034 | replicas, sharding, partitioning, replication, leader election, distributed locks/transactions, saga |
| `scale-deploy` | CAT | scale-gated | A072, A073, A074, A075, A076, A077, A078, A079, A080, A081 | multi-region, blue-green, canary, rolling, rollbacks, feature flags, DR, backups, failover, chaos |
| `scale-integration` | CAT | scale-gated | A053, A059, A060, A061, A090, A091 | gRPC, API gateways, service discovery, API versioning, pub/sub, event-driven architecture |
| `scale-slo` | CAT | scale-gated | A099, A100, A101 | SLOs, SLIs and error budgets (budgets.json is the static analogue) |
| `security-pack` | CAT | security-pack | A001, A002, A004, A005, A009, A010, A011, A012, A013, A014 | auth and security block; same engine, separate pack and command |

## Item index

### List C: original app-level list

| id | title | family |
|---|---|---|
| C01 | DB properly indexed | `missing-fk-index` |
| C02 | No duplicate API calls | `duplicate-fetch` |
| C03 | Debounce search | `search-no-debounce` |
| C04 | Paginate results | `unbounded-query` |
| C05 | Static files on CDN | `cdn-static-assets` |
| C06 | Move slow tasks to background jobs | `slow-work-in-handler` |
| C07 | Fix N+1 queries | `n-plus-one` |
| C08 | Cache hot data | `hot-data-uncached` |
| C09 | Cut unused packages | `unused-dependencies` |
| C10 | Timeouts on outside APIs | `missing-timeout` |
| C11 | Stream AI replies | `non-streaming-llm-response` |
| C12 | Optimistic updates (update before the server answers) | `no-optimistic-update` |
| C13 | Lazy load below the fold | `eager-heavy-components` |
| C14 | Requests in parallel | `sequential-awaits` |
| C15 | Trace slow requests | `no-tracing` |
| C16 | Servers near the database | `region-mismatch` |
| C17 | Server rendering | `overuse-use-client` |
| C18 | Scripts after the page loads | `blocking-scripts` |
| C19 | Split the JS | `missing-code-splitting` |
| C20 | Virtualize long lists | `unvirtualized-long-list` |
| C21 | Select only needed columns | `over-fetching` |
| C22 | Pool connections | `serverless-pool` |
| C23 | No extra re-renders | `rerender-hotspots` |
| C24 | Browser caching | `cache-control-config` |
| C25 | Load balance traffic | `scale-compute` |
| C26 | Watch real-user speed | `no-rum` |

### List A: broad engineering topics

| id | title | family |
|---|---|---|
| A001 | OAuth | `security-pack` |
| A002 | JWT Rotation | `security-pack` |
| A003 | TLS | `http2-tls-config` |
| A004 | Encryption at Rest | `security-pack` |
| A005 | Encryption in Transit | `security-pack` |
| A006 | WAF (Web Application Firewall) | `no-rate-limit` |
| A007 | DDoS Protection | `no-rate-limit` |
| A008 | CORS | `cors-preflight-cache` |
| A009 | CSRF | `security-pack` |
| A010 | SQL Injection | `security-pack` |
| A011 | XSS (Cross-Site Scripting) | `security-pack` |
| A012 | SSRF (Server-Side Request Forgery) | `security-pack` |
| A013 | Secrets Management | `security-pack` |
| A014 | IAM (Identity and Access Management) | `security-pack` |
| A015 | Database Indexing | `missing-fk-index` |
| A016 | Query Optimization | `over-fetching` |
| A017 | N+1 Queries | `n-plus-one` |
| A018 | Connection Pooling | `serverless-pool` |
| A019 | Read Replicas | `scale-data-architecture` |
| A020 | Sharding | `scale-data-architecture` |
| A021 | Partitioning | `scale-data-architecture` |
| A022 | Replication | `scale-data-architecture` |
| A023 | Leader Election | `scale-data-architecture` |
| A024 | CAP Theorem | `reference-distributed-data` |
| A025 | Eventual Consistency | `reference-distributed-data` |
| A026 | Optimistic Locking | `locking-patterns` |
| A027 | Pessimistic Locking | `locking-patterns` |
| A028 | Distributed Locks | `scale-data-architecture` |
| A029 | Race Conditions | `read-modify-write-race` |
| A030 | Deadlocks | `measure-db` |
| A031 | Database Migrations | `unsafe-migration` |
| A032 | Schema Versioning | `migration-tracking` |
| A033 | Distributed Transactions | `scale-data-architecture` |
| A034 | Saga Pattern | `scale-data-architecture` |
| A035 | Throughput | `measure-latency` |
| A036 | P99 Latency | `measure-latency` |
| A037 | Tail Latency | `measure-latency` |
| A038 | Autoscaling | `scale-compute` |
| A039 | Horizontal Scaling | `scale-compute` |
| A040 | Vertical Scaling | `scale-compute` |
| A041 | Load Balancing | `scale-compute` |
| A042 | Backpressure | `unbounded-promise-all` |
| A043 | Memory Leaks | `memory-leak-patterns` |
| A044 | Garbage Collection | `reference-runtime` |
| A045 | Thread Safety | `reference-runtime` |
| A046 | Cold Starts | `cold-start-weight` |
| A047 | Cost Optimization | `cost-signals` |
| A048 | Build Caching | `ci-build-cache` |
| A049 | Dependency Hell | `unused-dependencies` |
| A050 | DNS | `reference-network` |
| A051 | TCP vs UDP | `reference-network` |
| A052 | HTTP/2 and HTTP/3 | `http2-tls-config` |
| A053 | gRPC | `scale-integration` |
| A054 | Webhooks | `webhook-handling` |
| A055 | WebSockets | `websocket-patterns` |
| A056 | Network Partitions | `reference-network` |
| A057 | Clock Skew | `reference-network` |
| A058 | Reverse Proxies | `proxy-config` |
| A059 | API Gateways | `scale-integration` |
| A060 | Service Discovery | `scale-integration` |
| A061 | API Versioning | `scale-integration` |
| A062 | Semantic Versioning | `reference-versioning` |
| A063 | CDN (Content Delivery Network) | `cdn-static-assets` |
| A064 | Edge Caching | `cache-control-config` |
| A065 | Cache Invalidation | `cache-no-invalidation` |
| A066 | Infrastructure as Code | `tools-not-properties` |
| A067 | Terraform | `tools-not-properties` |
| A068 | Helm Charts | `tools-not-properties` |
| A069 | Docker | `dockerfile-quality` |
| A070 | Kubernetes | `k8s-resources` |
| A071 | CI/CD | `ci-build-cache` |
| A072 | Multi-Region Deployment | `scale-deploy` |
| A073 | Blue-Green Deployment | `scale-deploy` |
| A074 | Canary Releases | `scale-deploy` |
| A075 | Rolling Deployments | `scale-deploy` |
| A076 | Rollbacks | `scale-deploy` |
| A077 | Feature Flags | `scale-deploy` |
| A078 | Disaster Recovery | `scale-deploy` |
| A079 | Backups | `scale-deploy` |
| A080 | Failover | `scale-deploy` |
| A081 | Chaos Engineering | `scale-deploy` |
| A082 | Health Checks | `health-checks` |
| A083 | Liveness and Readiness Probes | `health-checks` |
| A084 | Circuit Breakers | `upstream-failure-handling` |
| A085 | Timeouts | `missing-timeout` |
| A086 | Retries | `retry-no-backoff` |
| A087 | Exponential Backoff | `retry-no-backoff` |
| A088 | Idempotency | `idempotency-missing` |
| A089 | Message Queues | `queue-patterns` |
| A090 | Pub/Sub | `scale-integration` |
| A091 | Event-Driven Architecture | `scale-integration` |
| A092 | Dead Letter Queues | `queue-patterns` |
| A093 | Cron Jobs | `cron-hygiene` |
| A094 | Monitoring | `reference-observability` |
| A095 | Logging | `logging-hygiene` |
| A096 | Distributed Tracing | `no-tracing` |
| A097 | Metrics | `no-metrics` |
| A098 | Alerts | `manual-checks` |
| A099 | SLOs (Service Level Objectives) | `scale-slo` |
| A100 | SLIs (Service Level Indicators) | `scale-slo` |
| A101 | Error Budgets | `scale-slo` |
| A102 | Observability | `reference-observability` |
| A103 | Production Incidents | `team-process` |
| A104 | On-Call | `team-process` |
| A105 | Postmortems | `team-process` |

### List B: detailed candidates

| id | title | family |
|---|---|---|
| B001 | Request cancellation when components unmount | `request-no-abort` |
| B002 | Abort stale search requests | `request-no-abort` |
| B003 | Race conditions between concurrent requests | `stale-response-race` |
| B004 | Request deduplication across components | `duplicate-fetch` |
| B005 | Retry storms from uncontrolled retry logic | `retry-no-backoff` |
| B006 | Exponential backoff with jitter | `retry-no-backoff` |
| B007 | API rate limiting | `no-rate-limit` |
| B008 | Request batching | `request-batching` |
| B009 | Payload size optimization | `large-payloads` |
| B010 | Response compression (Brotli/Gzip) | `response-compression` |
| B011 | Conditional requests using ETags | `conditional-requests` |
| B012 | HTTP 304 caching | `conditional-requests` |
| B013 | Avoid unnecessary polling | `unnecessary-polling` |
| B014 | Adaptive polling intervals | `unnecessary-polling` |
| B015 | WebSocket connection reuse | `websocket-patterns` |
| B016 | HTTP connection reuse and keep-alive | `http-keepalive` |
| B017 | Avoid sequential API waterfalls | `sequential-awaits` |
| B018 | Prefetch predictable API requests | `prefetch-opportunities` |
| B019 | Cancel requests when users navigate away | `request-no-abort` |
| B020 | Avoid refetching unchanged data | `refetch-unchanged` |
| B021 | Offset versus cursor-based pagination | `offset-pagination-large` |
| B022 | Unbounded database queries | `unbounded-query` |
| B023 | Missing query limits | `unbounded-query` |
| B024 | Over-fetching relational data | `over-fetching` |
| B025 | Unnecessary COUNT queries | `unnecessary-count` |
| B026 | Repeated database round trips | `sequential-awaits` |
| B027 | Sequential queries that could run concurrently | `sequential-awaits` |
| B028 | Missing transaction boundaries | `transaction-boundaries` |
| B029 | Long-running transactions | `transaction-boundaries` |
| B030 | Database connection leaks | `resource-cleanup` |
| B031 | Connection pool exhaustion | `serverless-pool` |
| B032 | Pool sizing relative to serverless concurrency | `serverless-pool` |
| B033 | Prepared statement reuse | `prepared-statements` |
| B034 | Expensive JOIN operations | `expensive-joins` |
| B035 | Missing composite indexes | `index-coverage` |
| B036 | Incorrect index ordering | `index-coverage` |
| B037 | Queries preventing index usage | `non-sargable-queries` |
| B038 | Full table scans | `measure-db` |
| B039 | Lock contention | `measure-db` |
| B040 | Database write amplification | `advisory-recipes` |
| B041 | Excessive ORM hydration | `over-fetching` |
| B042 | Fetching entire records when few fields are needed | `over-fetching` |
| B043 | Unnecessary database reads before writes | `read-before-write` |
| B044 | Missing bulk inserts and updates | `missing-bulk-ops` |
| B045 | Database query timeouts | `missing-timeout` |
| B046 | Hydration bottlenecks | `overuse-use-client` |
| B047 | Hydration mismatches | `hydration-mismatch` |
| B048 | Excessive client components | `overuse-use-client` |
| B049 | Unnecessary client-side JavaScript | `full-library-import` |
| B050 | Layout shifts (CLS) | `layout-shift-risks` |
| B051 | Forced synchronous layouts | `layout-thrashing` |
| B052 | Layout thrashing | `layout-thrashing` |
| B053 | Expensive DOM updates | `rerender-hotspots` |
| B054 | Long-running JavaScript tasks | `render-time-compute` |
| B055 | Main-thread blocking | `render-time-compute` |
| B056 | Image dimension reservation | `unoptimized-images` |
| B057 | Responsive image delivery | `unoptimized-images` |
| B058 | Modern image formats (AVIF/WebP) | `unoptimized-images` |
| B059 | Font loading optimization | `font-loading` |
| B060 | Font preloading | `font-loading` |
| B061 | Third-party script blocking | `blocking-scripts` |
| B062 | Excessive event listeners | `memory-leak-patterns` |
| B063 | Event listener cleanup | `memory-leak-patterns` |
| B064 | Memoization misuse | `rerender-hotspots` |
| B065 | Expensive computations during rendering | `render-time-compute` |
| B066 | Unnecessary context provider updates | `rerender-hotspots` |
| B067 | Large component trees | `large-component-trees` |
| B068 | Excessive DOM nodes | `unvirtualized-long-list` |
| B069 | CSS bundle optimization | `css-bloat` |
| B070 | Unused CSS removal | `css-bloat` |
| B071 | Cache stampede prevention | `cache-stampede` |
| B072 | Cache key collisions | `cache-key-composition` |
| B073 | Incorrect cache key composition | `cache-key-composition` |
| B074 | Cache invalidation after mutations | `cache-no-invalidation` |
| B075 | Stale-while-revalidate | `cache-control-config` |
| B076 | Cache TTL selection | `cache-control-config` |
| B077 | Cache penetration | `cache-stampede` |
| B078 | Negative caching | `cache-stampede` |
| B079 | Cache warming | `advisory-recipes` |
| B080 | Multi-layer caching | `advisory-recipes` |
| B081 | Redis connection reuse | `redis-client-reuse` |
| B082 | Redis memory limits | `redis-config` |
| B083 | Cache hit/miss ratio | `measure-prod-telemetry` |
| B084 | Avoid caching user-specific data publicly | `public-cache-of-user-data` |
| B085 | CDN cache-control configuration | `cache-control-config` |
| B086 | Browser cache invalidation | `cache-control-config` |
| B087 | Over-caching dynamic responses | `public-cache-of-user-data` |
| B088 | Duplicate cache entries | `cache-key-composition` |
| B089 | Cache consistency across instances | `instance-local-cache` |
| B090 | Caching expensive computations | `hot-data-uncached` |
| B091 | Event loop blocking | `cpu-work-in-handler` |
| B092 | CPU-bound work inside request handlers | `cpu-work-in-handler` |
| B093 | Unbounded Promise.all operations | `unbounded-promise-all` |
| B094 | Concurrency limits | `unbounded-promise-all` |
| B095 | Worker thread utilization | `advisory-recipes` |
| B096 | Request queue saturation | `measure-runtime` |
| B097 | Background job prioritization | `queue-patterns` |
| B098 | Job deduplication | `queue-patterns` |
| B099 | Job idempotency | `idempotency-missing` |
| B100 | Dead-letter job handling | `queue-patterns` |
| B101 | Graceful shutdown of workers | `graceful-shutdown` |
| B102 | Queue backpressure | `queue-patterns` |
| B103 | Memory consumption per request | `memory-per-request` |
| B104 | Resource cleanup | `resource-cleanup` |
| B105 | Graceful degradation | `upstream-failure-handling` |
| B106 | Circuit breaker implementation | `upstream-failure-handling` |
| B107 | Request timeout propagation | `missing-timeout` |
| B108 | Upstream dependency failure handling | `upstream-failure-handling` |
| B109 | Connection pool saturation | `serverless-pool` |
| B110 | Serverless cold-start overhead | `cold-start-weight` |
| B111 | Time to first token (TTFT) | `non-streaming-llm-response` |
| B112 | Time to last token | `non-streaming-llm-response` |
| B113 | Token streaming versus buffered responses | `non-streaming-llm-response` |
| B114 | Prompt caching | `prompt-caching` |
| B115 | Duplicate LLM requests | `duplicate-llm-calls` |
| B116 | LLM request deduplication | `duplicate-llm-calls` |
| B117 | Unbounded conversation history | `unbounded-history` |
| B118 | Context window management | `unbounded-history` |
| B119 | Token budget enforcement | `token-budget` |
| B120 | Model selection based on task complexity | `advisory-recipes` |
| B121 | Parallel tool execution | `tool-call-waterfall` |
| B122 | Sequential tool-call waterfalls | `tool-call-waterfall` |
| B123 | LLM request concurrency limits | `unbounded-promise-all` |
| B124 | Cancellation of upstream inference on client disconnect | `no-upstream-cancel` |
| B125 | Retry handling for HTTP 429 responses | `llm-no-timeout-or-429-handling` |
| B126 | Retry handling for failed inference requests | `llm-no-timeout-or-429-handling` |
| B127 | Streaming connection timeouts | `stream-config` |
| B128 | AI response buffering | `stream-config` |
| B129 | Embedding generation batching | `rag-efficiency` |
| B130 | Vector search result limits | `rag-efficiency` |
| B131 | RAG retrieval latency | `measure-prod-telemetry` |
| B132 | Reranking overhead | `advisory-recipes` |
| B133 | Unnecessary repeated embedding generation | `rag-efficiency` |
| B134 | LLM cost per user request | `cost-signals` |
| B135 | AI provider fallback strategies | `upstream-failure-handling` |
| B136 | Application server and database region mismatch | `region-mismatch` |
| B137 | Serverless function region mismatch | `region-mismatch` |
| B138 | Excessive serverless function invocations | `invocation-volume` |
| B139 | Function execution duration | `function-limits` |
| B140 | Cold-start frequency | `cold-start-weight` |
| B141 | Build cache utilization | `ci-build-cache` |
| B142 | Docker image size | `dockerfile-quality` |
| B143 | Multi-stage Docker builds | `dockerfile-quality` |
| B144 | Unnecessary container dependencies | `dockerfile-quality` |
| B145 | Resource requests and limits | `k8s-resources` |
| B146 | Autoscaling thresholds | `scale-compute` |
| B147 | Scale-to-zero trade-offs | `scale-compute` |
| B148 | Database pooler configuration | `serverless-pool` |
| B149 | Health-check overhead | `health-checks` |
| B150 | Graceful deployment draining | `graceful-shutdown` |
| B151 | Static asset fingerprinting | `cache-control-config` |
| B152 | CDN origin request optimization | `cache-control-config` |
| B153 | DNS lookup overhead | `reference-network` |
| B154 | TLS handshake reuse | `http-keepalive` |
| B155 | Infrastructure resource overprovisioning | `scale-compute` |
| B156 | Largest Contentful Paint (LCP) | `measure-web-vitals` |
| B157 | Interaction to Next Paint (INP) | `measure-web-vitals` |
| B158 | Cumulative Layout Shift (CLS) | `measure-web-vitals` |
| B159 | First Contentful Paint (FCP) | `measure-web-vitals` |
| B160 | Time to First Byte (TTFB) | `measure-web-vitals` |
| B161 | P50/P95/P99 request latency | `measure-latency` |
| B162 | Error rate by endpoint | `measure-prod-telemetry` |
| B163 | Slow route detection | `measure-prod-telemetry` |
| B164 | Slow database query attribution | `measure-prod-telemetry` |
| B165 | Frontend-to-backend trace correlation | `no-tracing` |
| B166 | Network request waterfall analysis | `sequential-awaits` |
| B167 | JavaScript error tracking | `no-error-tracking` |
| B168 | Memory usage monitoring | `measure-runtime` |
| B169 | API availability monitoring | `manual-checks` |
| B170 | Performance regression detection | `budgets-and-ci` |