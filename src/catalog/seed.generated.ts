// Generated from docs/catalog-seed.md by the build-catalog script. Do not edit.
import type { CatalogItem, Family } from "./types.js";

export const FAMILIES: Family[] = [
  {
    "name": "blocking-scripts",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B061",
      "C18"
    ],
    "description": "scripts without defer/async or the framework's loading strategy"
  },
  {
    "name": "budgets-and-ci",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B170"
    ],
    "description": "static budgets, state diff, regression detection and --ci exit codes"
  },
  {
    "name": "cache-no-invalidation",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A065",
      "B074"
    ],
    "description": "cached data with no invalidation or revalidation after mutations"
  },
  {
    "name": "cpu-work-in-handler",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B091",
      "B092"
    ],
    "description": "sync CPU work or blocking I/O in request handlers (event loop)"
  },
  {
    "name": "duplicate-fetch",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B004",
      "C02"
    ],
    "description": "same URL or query fetched by sibling components or twice in one render"
  },
  {
    "name": "duplicate-llm-calls",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B115",
      "B116"
    ],
    "description": "identical LLM calls repeated in loops, retries or rerenders"
  },
  {
    "name": "full-library-import",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B049"
    ],
    "description": "whole-library imports (lodash, moment, icon packs) shipped to the client"
  },
  {
    "name": "llm-no-timeout-or-429-handling",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B125",
      "B126"
    ],
    "description": "LLM calls with no timeout and no 429/failure handling"
  },
  {
    "name": "missing-fk-index",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A015",
      "C01"
    ],
    "description": "foreign keys and filtered columns without an index in the schema"
  },
  {
    "name": "missing-timeout",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A085",
      "B045",
      "B107",
      "C10"
    ],
    "description": "outbound calls, SDKs and DB statements with no timeout or signal propagation"
  },
  {
    "name": "n-plus-one",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A017",
      "C07"
    ],
    "description": "ORM or SQL call inside a loop or per item"
  },
  {
    "name": "no-upstream-cancel",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B124"
    ],
    "description": "client disconnect does not cancel the upstream LLM or fetch"
  },
  {
    "name": "non-streaming-llm-response",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B111",
      "B112",
      "B113",
      "C11"
    ],
    "description": "LLM output buffered instead of streamed to the client"
  },
  {
    "name": "offset-pagination-large",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B021"
    ],
    "description": "offset pagination on tables that will grow"
  },
  {
    "name": "over-fetching",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A016",
      "B024",
      "B041",
      "B042",
      "C21"
    ],
    "description": "no select, deep includes, whole records for a few fields"
  },
  {
    "name": "overuse-use-client",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B046",
      "B048",
      "C17"
    ],
    "description": "client boundaries too high; fetching/rendering that could stay on the server"
  },
  {
    "name": "public-cache-of-user-data",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B084",
      "B087"
    ],
    "description": "shared or public caching on responses that depend on cookies/session (critical)"
  },
  {
    "name": "region-mismatch",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B136",
      "B137",
      "C16"
    ],
    "description": "app or function region differs from the database region"
  },
  {
    "name": "request-no-abort",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B001",
      "B002",
      "B019"
    ],
    "description": "fetch in effects/handlers with no abort, cleanup or cancel on navigation"
  },
  {
    "name": "retry-no-backoff",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A086",
      "A087",
      "B005",
      "B006"
    ],
    "description": "retries without backoff, jitter or a cap"
  },
  {
    "name": "search-no-debounce",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "C03"
    ],
    "description": "input handlers that fire a request on every keystroke"
  },
  {
    "name": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B017",
      "B026",
      "B027",
      "B166",
      "C14"
    ],
    "description": "independent awaits chained instead of parallel; client and server waterfalls"
  },
  {
    "name": "serverless-pool",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A018",
      "B031",
      "B032",
      "B109",
      "B148",
      "C22"
    ],
    "description": "pool settings vs serverless concurrency; no pooler; per-request clients"
  },
  {
    "name": "stale-response-race",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B003"
    ],
    "description": "older responses can overwrite newer state"
  },
  {
    "name": "unbounded-history",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B117",
      "B118"
    ],
    "description": "conversation history or context grows without truncation"
  },
  {
    "name": "unbounded-promise-all",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "A042",
      "B093",
      "B094",
      "B123"
    ],
    "description": "Promise.all over unbounded arrays with no concurrency limit"
  },
  {
    "name": "unbounded-query",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B022",
      "B023",
      "C04"
    ],
    "description": "list queries with no limit, take or pagination"
  },
  {
    "name": "unoptimized-images",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B056",
      "B057",
      "B058"
    ],
    "description": "missing dimensions, lazy loading, responsive sizes or modern formats"
  },
  {
    "name": "unvirtualized-long-list",
    "status": "D1",
    "itemClass": "detector",
    "items": [
      "B068",
      "C20"
    ],
    "description": "long or unbounded lists rendered in full"
  },
  {
    "name": "ci-build-cache",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A048",
      "A071",
      "B141"
    ],
    "description": "CI and build caching missing (dependency, framework and Docker layer caches)"
  },
  {
    "name": "cold-start-weight",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A046",
      "B110",
      "B140"
    ],
    "description": "heavy module-level imports and large server bundles"
  },
  {
    "name": "conditional-requests",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B011",
      "B012"
    ],
    "description": "ETag/If-None-Match and 304 handling on custom handlers"
  },
  {
    "name": "cors-preflight-cache",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A008"
    ],
    "description": "CORS preflight not cached (Access-Control-Max-Age)"
  },
  {
    "name": "cron-hygiene",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A093"
    ],
    "description": "overlapping runs, runs on every instance, no lock or timeout"
  },
  {
    "name": "dockerfile-quality",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A069",
      "B142",
      "B143",
      "B144"
    ],
    "description": "image size, multi-stage builds, dev dependencies in the final image"
  },
  {
    "name": "function-limits",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B139"
    ],
    "description": "maxDuration and memory settings for serverless functions"
  },
  {
    "name": "graceful-shutdown",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B101",
      "B150"
    ],
    "description": "no SIGTERM handling for servers and workers; no draining"
  },
  {
    "name": "health-checks",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A082",
      "A083",
      "B149"
    ],
    "description": "missing or heavy health/readiness endpoints"
  },
  {
    "name": "http2-tls-config",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A003",
      "A052"
    ],
    "description": "TLS termination and HTTP/2 support at the proxy or platform"
  },
  {
    "name": "invocation-volume",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B138"
    ],
    "description": "broad middleware matchers, frequent cron, polling hitting functions"
  },
  {
    "name": "k8s-resources",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A070",
      "B145"
    ],
    "description": "requests/limits and autoscaler config in manifests"
  },
  {
    "name": "migration-tracking",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A032"
    ],
    "description": "schema changes without tracked migrations (db push only)"
  },
  {
    "name": "no-error-tracking",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B167"
    ],
    "description": "no frontend or backend error tracking"
  },
  {
    "name": "no-metrics",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A097"
    ],
    "description": "no request metrics exposed or collected"
  },
  {
    "name": "no-rum",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "C26"
    ],
    "description": "no real-user monitoring (web-vitals, Speed Insights or equivalent) wired up"
  },
  {
    "name": "no-tracing",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A096",
      "B165",
      "C15"
    ],
    "description": "no OpenTelemetry or tracing setup"
  },
  {
    "name": "proxy-config",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "A058"
    ],
    "description": "reverse proxy compression, keep-alive and buffering settings"
  },
  {
    "name": "redis-config",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B082"
    ],
    "description": "Redis maxmemory and eviction policy in compose/config"
  },
  {
    "name": "response-compression",
    "status": "D2",
    "itemClass": "config",
    "items": [
      "B010"
    ],
    "description": "gzip/brotli missing on text responses"
  },
  {
    "name": "cache-control-config",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A064",
      "B075",
      "B076",
      "B085",
      "B086",
      "B151",
      "B152",
      "C24"
    ],
    "description": "Cache-Control, s-maxage, stale-while-revalidate, immutable assets, TTLs"
  },
  {
    "name": "cache-key-composition",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B072",
      "B073",
      "B088"
    ],
    "description": "keys missing user/tenant/params; collisions; duplicate entries"
  },
  {
    "name": "cache-stampede",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B071",
      "B077",
      "B078"
    ],
    "description": "simultaneous misses, penetration and missing negative caching"
  },
  {
    "name": "cdn-static-assets",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A063",
      "C05"
    ],
    "description": "static assets served from the origin instead of a CDN"
  },
  {
    "name": "cost-signals",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A047",
      "B134"
    ],
    "description": "static cost signals (model choice, max_tokens, function memory/duration)"
  },
  {
    "name": "css-bloat",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B069",
      "B070"
    ],
    "description": "unused CSS and oversized CSS bundles"
  },
  {
    "name": "eager-heavy-components",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "C13"
    ],
    "description": "heavy below-the-fold components loaded eagerly"
  },
  {
    "name": "expensive-joins",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B034"
    ],
    "description": "deeply nested includes and many-join queries"
  },
  {
    "name": "font-loading",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B059",
      "B060"
    ],
    "description": "font loading and preloading (next/font, display, preload)"
  },
  {
    "name": "hot-data-uncached",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B090",
      "C08"
    ],
    "description": "identical reads repeated per request with no cache layer"
  },
  {
    "name": "http-keepalive",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B016",
      "B154"
    ],
    "description": "keep-alive disabled or a new HTTP client per request"
  },
  {
    "name": "hydration-mismatch",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B047"
    ],
    "description": "render-time Date/Math.random/window use causing mismatches"
  },
  {
    "name": "idempotency-missing",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A088",
      "B099"
    ],
    "description": "payment, webhook and job handlers without idempotency keys"
  },
  {
    "name": "index-coverage",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B035",
      "B036"
    ],
    "description": "composite indexes and column order vs actual where/orderBy usage"
  },
  {
    "name": "instance-local-cache",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B089"
    ],
    "description": "in-process caches used as shared cache on multi-instance deploys"
  },
  {
    "name": "large-component-trees",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B067"
    ],
    "description": "oversized components and deep trees"
  },
  {
    "name": "large-payloads",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B009"
    ],
    "description": "whole result sets returned as JSON with no select or pagination"
  },
  {
    "name": "layout-shift-risks",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B050"
    ],
    "description": "content that shifts layout (images, embeds, injected content)"
  },
  {
    "name": "layout-thrashing",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B051",
      "B052"
    ],
    "description": "interleaved DOM reads and writes"
  },
  {
    "name": "locking-patterns",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A026",
      "A027"
    ],
    "description": "read-modify-write without version checks; missing row locks where needed"
  },
  {
    "name": "logging-hygiene",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A095"
    ],
    "description": "console logging in hot paths and loops; unstructured or sensitive payload logging"
  },
  {
    "name": "memory-leak-patterns",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A043",
      "B062",
      "B063"
    ],
    "description": "listeners and intervals without cleanup; unbounded module-level caches"
  },
  {
    "name": "memory-per-request",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B103"
    ],
    "description": "whole-file buffering and large in-memory arrays per request"
  },
  {
    "name": "missing-bulk-ops",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B044"
    ],
    "description": "create/update in loops instead of bulk operations"
  },
  {
    "name": "missing-code-splitting",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "C19"
    ],
    "description": "large client imports with no dynamic import or route split"
  },
  {
    "name": "no-optimistic-update",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "C12"
    ],
    "description": "mutation then refetch where an optimistic update fits (low confidence)"
  },
  {
    "name": "no-rate-limit",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A006",
      "A007",
      "B007"
    ],
    "description": "public endpoints with no rate limiting or backpressure"
  },
  {
    "name": "non-sargable-queries",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B037"
    ],
    "description": "functions on indexed columns, leading-wildcard LIKE"
  },
  {
    "name": "prefetch-opportunities",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B018"
    ],
    "description": "predictable next requests or routes not prefetched"
  },
  {
    "name": "prepared-statements",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B033"
    ],
    "description": "string-built SQL; prepared statement issues behind poolers"
  },
  {
    "name": "prompt-caching",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B114"
    ],
    "description": "large static prompts sent without provider prompt caching"
  },
  {
    "name": "queue-patterns",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A089",
      "A092",
      "B097",
      "B098",
      "B100",
      "B102"
    ],
    "description": "job retries without backoff, no dead-letter handling, dedup, priority or backpressure"
  },
  {
    "name": "rag-efficiency",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B129",
      "B130",
      "B133"
    ],
    "description": "embeddings per item, repeated embeddings, unbounded vector topK"
  },
  {
    "name": "read-before-write",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B043"
    ],
    "description": "select-then-update where upsert or a single statement works"
  },
  {
    "name": "read-modify-write-race",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A029"
    ],
    "description": "read then write in one handler with no transaction or atomic update"
  },
  {
    "name": "redis-client-reuse",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B081"
    ],
    "description": "Redis client created per request"
  },
  {
    "name": "refetch-unchanged",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B020"
    ],
    "description": "refetching unchanged data (no staleTime, aggressive refetch-on-focus)"
  },
  {
    "name": "render-time-compute",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B054",
      "B055",
      "B065"
    ],
    "description": "heavy computation or sync work during render or in effects"
  },
  {
    "name": "request-batching",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B008"
    ],
    "description": "many small requests that could be batched"
  },
  {
    "name": "rerender-hotspots",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B053",
      "B064",
      "B066",
      "C23"
    ],
    "description": "inline props, unstable context values, memo misuse, unmemoized list items"
  },
  {
    "name": "resource-cleanup",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B030",
      "B104"
    ],
    "description": "streams, clients and connections not closed"
  },
  {
    "name": "slow-work-in-handler",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "C06"
    ],
    "description": "slow work (email, PDF, image, LLM) awaited in the request path instead of a job"
  },
  {
    "name": "stream-config",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B127",
      "B128"
    ],
    "description": "streaming timeouts, heartbeats and proxy buffering on streamed responses"
  },
  {
    "name": "token-budget",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B119"
    ],
    "description": "no max_tokens and no per-user token caps"
  },
  {
    "name": "tool-call-waterfall",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B121",
      "B122"
    ],
    "description": "sequential tool calls that could run in parallel"
  },
  {
    "name": "transaction-boundaries",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B028",
      "B029"
    ],
    "description": "missing transactions; external calls inside long transactions"
  },
  {
    "name": "unnecessary-count",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B025"
    ],
    "description": "COUNT queries on every list request or used as an existence check"
  },
  {
    "name": "unnecessary-polling",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "B013",
      "B014"
    ],
    "description": "fixed-interval polling with no backoff or visibility handling"
  },
  {
    "name": "unsafe-migration",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A031"
    ],
    "description": "lock-heavy SQL migrations (no CONCURRENTLY, table rewrites)"
  },
  {
    "name": "unused-dependencies",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A049",
      "C09"
    ],
    "description": "declared packages never imported; duplicate versions"
  },
  {
    "name": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A084",
      "B105",
      "B106",
      "B108",
      "B135"
    ],
    "description": "no fallback, circuit breaker or graceful degradation around external calls"
  },
  {
    "name": "webhook-handling",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A054"
    ],
    "description": "heavy work before ack; no signature check or idempotency"
  },
  {
    "name": "websocket-patterns",
    "status": "D2",
    "itemClass": "detector",
    "items": [
      "A055",
      "B015"
    ],
    "description": "no heartbeat or reconnect; a connection per component"
  },
  {
    "name": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory",
    "items": [
      "B040",
      "B079",
      "B080",
      "B095",
      "B120",
      "B132"
    ],
    "description": "advice attached to findings (cache warming, multi-layer caching, worker threads, write amplification, model selection, reranking)"
  },
  {
    "name": "manual-checks",
    "status": "CAT",
    "itemClass": "manual",
    "items": [
      "A098",
      "B169"
    ],
    "description": "cannot be verified from the repo (alerts, availability monitoring)"
  },
  {
    "name": "measure-db",
    "status": "CAT",
    "itemClass": "measure-only",
    "items": [
      "A030",
      "B038",
      "B039"
    ],
    "description": "full scans, lock contention and deadlocks (opt-in EXPLAIN and concurrency runs)"
  },
  {
    "name": "measure-latency",
    "status": "CAT",
    "itemClass": "measure-only",
    "items": [
      "A035",
      "A036",
      "A037",
      "B161"
    ],
    "description": "throughput and P50/P95/P99 latency (opt-in k6/measure scripts, run by a human or CI)"
  },
  {
    "name": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only",
    "items": [
      "B083",
      "B131",
      "B162",
      "B163",
      "B164"
    ],
    "description": "hit ratios, slow routes, slow queries, error rates, RAG latency (production telemetry)"
  },
  {
    "name": "measure-runtime",
    "status": "CAT",
    "itemClass": "measure-only",
    "items": [
      "B096",
      "B168"
    ],
    "description": "queue saturation and memory usage over time (opt-in)"
  },
  {
    "name": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only",
    "items": [
      "B156",
      "B157",
      "B158",
      "B159",
      "B160"
    ],
    "description": "LCP, INP, CLS, FCP, TTFB (opt-in Lighthouse or real-user data)"
  },
  {
    "name": "team-process",
    "status": "CAT",
    "itemClass": "not-a-check",
    "items": [
      "A103",
      "A104",
      "A105"
    ],
    "description": "incidents, on-call, postmortems"
  },
  {
    "name": "tools-not-properties",
    "status": "CAT",
    "itemClass": "not-a-check",
    "items": [
      "A066",
      "A067",
      "A068"
    ],
    "description": "IaC, Terraform, Helm are tools; check what they configure instead"
  },
  {
    "name": "reference-distributed-data",
    "status": "CAT",
    "itemClass": "reference",
    "items": [
      "A024",
      "A025"
    ],
    "description": "CAP and eventual consistency; linked from replica/cache findings"
  },
  {
    "name": "reference-network",
    "status": "CAT",
    "itemClass": "reference",
    "items": [
      "A050",
      "A051",
      "A056",
      "A057",
      "B153"
    ],
    "description": "DNS, TCP vs UDP, network partitions, clock skew"
  },
  {
    "name": "reference-observability",
    "status": "CAT",
    "itemClass": "reference",
    "items": [
      "A094",
      "A102"
    ],
    "description": "monitoring vs observability"
  },
  {
    "name": "reference-runtime",
    "status": "CAT",
    "itemClass": "reference",
    "items": [
      "A044",
      "A045"
    ],
    "description": "garbage collection and thread safety"
  },
  {
    "name": "reference-versioning",
    "status": "CAT",
    "itemClass": "reference",
    "items": [
      "A062"
    ],
    "description": "semantic versioning"
  },
  {
    "name": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated",
    "items": [
      "A038",
      "A039",
      "A040",
      "A041",
      "B146",
      "B147",
      "B155",
      "C25"
    ],
    "description": "autoscaling, horizontal/vertical scaling, load balancing, scale-to-zero, overprovisioning"
  },
  {
    "name": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated",
    "items": [
      "A019",
      "A020",
      "A021",
      "A022",
      "A023",
      "A028",
      "A033",
      "A034"
    ],
    "description": "replicas, sharding, partitioning, replication, leader election, distributed locks/transactions, saga"
  },
  {
    "name": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated",
    "items": [
      "A072",
      "A073",
      "A074",
      "A075",
      "A076",
      "A077",
      "A078",
      "A079",
      "A080",
      "A081"
    ],
    "description": "multi-region, blue-green, canary, rolling, rollbacks, feature flags, DR, backups, failover, chaos"
  },
  {
    "name": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated",
    "items": [
      "A053",
      "A059",
      "A060",
      "A061",
      "A090",
      "A091"
    ],
    "description": "gRPC, API gateways, service discovery, API versioning, pub/sub, event-driven architecture"
  },
  {
    "name": "scale-slo",
    "status": "CAT",
    "itemClass": "scale-gated",
    "items": [
      "A099",
      "A100",
      "A101"
    ],
    "description": "SLOs, SLIs and error budgets (budgets.json is the static analogue)"
  },
  {
    "name": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack",
    "items": [
      "A001",
      "A002",
      "A004",
      "A005",
      "A009",
      "A010",
      "A011",
      "A012",
      "A013",
      "A014"
    ],
    "description": "auth and security block; same engine, separate pack and command"
  }
];

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    "id": "C01",
    "title": "DB properly indexed",
    "family": "missing-fk-index",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C02",
    "title": "No duplicate API calls",
    "family": "duplicate-fetch",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C03",
    "title": "Debounce search",
    "family": "search-no-debounce",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C04",
    "title": "Paginate results",
    "family": "unbounded-query",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C05",
    "title": "Static files on CDN",
    "family": "cdn-static-assets",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C06",
    "title": "Move slow tasks to background jobs",
    "family": "slow-work-in-handler",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C07",
    "title": "Fix N+1 queries",
    "family": "n-plus-one",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C08",
    "title": "Cache hot data",
    "family": "hot-data-uncached",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C09",
    "title": "Cut unused packages",
    "family": "unused-dependencies",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C10",
    "title": "Timeouts on outside APIs",
    "family": "missing-timeout",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C11",
    "title": "Stream AI replies",
    "family": "non-streaming-llm-response",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C12",
    "title": "Optimistic updates (update before the server answers)",
    "family": "no-optimistic-update",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C13",
    "title": "Lazy load below the fold",
    "family": "eager-heavy-components",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C14",
    "title": "Requests in parallel",
    "family": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C15",
    "title": "Trace slow requests",
    "family": "no-tracing",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "C16",
    "title": "Servers near the database",
    "family": "region-mismatch",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C17",
    "title": "Server rendering",
    "family": "overuse-use-client",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C18",
    "title": "Scripts after the page loads",
    "family": "blocking-scripts",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C19",
    "title": "Split the JS",
    "family": "missing-code-splitting",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C20",
    "title": "Virtualize long lists",
    "family": "unvirtualized-long-list",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C21",
    "title": "Select only needed columns",
    "family": "over-fetching",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C22",
    "title": "Pool connections",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "C23",
    "title": "No extra re-renders",
    "family": "rerender-hotspots",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C24",
    "title": "Browser caching",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "C25",
    "title": "Load balance traffic",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "C26",
    "title": "Watch real-user speed",
    "family": "no-rum",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A001",
    "title": "OAuth",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A002",
    "title": "JWT Rotation",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A003",
    "title": "TLS",
    "family": "http2-tls-config",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A004",
    "title": "Encryption at Rest",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A005",
    "title": "Encryption in Transit",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A006",
    "title": "WAF (Web Application Firewall)",
    "family": "no-rate-limit",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A007",
    "title": "DDoS Protection",
    "family": "no-rate-limit",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A008",
    "title": "CORS",
    "family": "cors-preflight-cache",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A009",
    "title": "CSRF",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A010",
    "title": "SQL Injection",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A011",
    "title": "XSS (Cross-Site Scripting)",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A012",
    "title": "SSRF (Server-Side Request Forgery)",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A013",
    "title": "Secrets Management",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A014",
    "title": "IAM (Identity and Access Management)",
    "family": "security-pack",
    "status": "CAT",
    "itemClass": "security-pack"
  },
  {
    "id": "A015",
    "title": "Database Indexing",
    "family": "missing-fk-index",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A016",
    "title": "Query Optimization",
    "family": "over-fetching",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A017",
    "title": "N+1 Queries",
    "family": "n-plus-one",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A018",
    "title": "Connection Pooling",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A019",
    "title": "Read Replicas",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A020",
    "title": "Sharding",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A021",
    "title": "Partitioning",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A022",
    "title": "Replication",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A023",
    "title": "Leader Election",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A024",
    "title": "CAP Theorem",
    "family": "reference-distributed-data",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A025",
    "title": "Eventual Consistency",
    "family": "reference-distributed-data",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A026",
    "title": "Optimistic Locking",
    "family": "locking-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A027",
    "title": "Pessimistic Locking",
    "family": "locking-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A028",
    "title": "Distributed Locks",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A029",
    "title": "Race Conditions",
    "family": "read-modify-write-race",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A030",
    "title": "Deadlocks",
    "family": "measure-db",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "A031",
    "title": "Database Migrations",
    "family": "unsafe-migration",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A032",
    "title": "Schema Versioning",
    "family": "migration-tracking",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A033",
    "title": "Distributed Transactions",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A034",
    "title": "Saga Pattern",
    "family": "scale-data-architecture",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A035",
    "title": "Throughput",
    "family": "measure-latency",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "A036",
    "title": "P99 Latency",
    "family": "measure-latency",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "A037",
    "title": "Tail Latency",
    "family": "measure-latency",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "A038",
    "title": "Autoscaling",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A039",
    "title": "Horizontal Scaling",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A040",
    "title": "Vertical Scaling",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A041",
    "title": "Load Balancing",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A042",
    "title": "Backpressure",
    "family": "unbounded-promise-all",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A043",
    "title": "Memory Leaks",
    "family": "memory-leak-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A044",
    "title": "Garbage Collection",
    "family": "reference-runtime",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A045",
    "title": "Thread Safety",
    "family": "reference-runtime",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A046",
    "title": "Cold Starts",
    "family": "cold-start-weight",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A047",
    "title": "Cost Optimization",
    "family": "cost-signals",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A048",
    "title": "Build Caching",
    "family": "ci-build-cache",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A049",
    "title": "Dependency Hell",
    "family": "unused-dependencies",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A050",
    "title": "DNS",
    "family": "reference-network",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A051",
    "title": "TCP vs UDP",
    "family": "reference-network",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A052",
    "title": "HTTP/2 and HTTP/3",
    "family": "http2-tls-config",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A053",
    "title": "gRPC",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A054",
    "title": "Webhooks",
    "family": "webhook-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A055",
    "title": "WebSockets",
    "family": "websocket-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A056",
    "title": "Network Partitions",
    "family": "reference-network",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A057",
    "title": "Clock Skew",
    "family": "reference-network",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A058",
    "title": "Reverse Proxies",
    "family": "proxy-config",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A059",
    "title": "API Gateways",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A060",
    "title": "Service Discovery",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A061",
    "title": "API Versioning",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A062",
    "title": "Semantic Versioning",
    "family": "reference-versioning",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A063",
    "title": "CDN (Content Delivery Network)",
    "family": "cdn-static-assets",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A064",
    "title": "Edge Caching",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A065",
    "title": "Cache Invalidation",
    "family": "cache-no-invalidation",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A066",
    "title": "Infrastructure as Code",
    "family": "tools-not-properties",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "A067",
    "title": "Terraform",
    "family": "tools-not-properties",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "A068",
    "title": "Helm Charts",
    "family": "tools-not-properties",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "A069",
    "title": "Docker",
    "family": "dockerfile-quality",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A070",
    "title": "Kubernetes",
    "family": "k8s-resources",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A071",
    "title": "CI/CD",
    "family": "ci-build-cache",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A072",
    "title": "Multi-Region Deployment",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A073",
    "title": "Blue-Green Deployment",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A074",
    "title": "Canary Releases",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A075",
    "title": "Rolling Deployments",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A076",
    "title": "Rollbacks",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A077",
    "title": "Feature Flags",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A078",
    "title": "Disaster Recovery",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A079",
    "title": "Backups",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A080",
    "title": "Failover",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A081",
    "title": "Chaos Engineering",
    "family": "scale-deploy",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A082",
    "title": "Health Checks",
    "family": "health-checks",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A083",
    "title": "Liveness and Readiness Probes",
    "family": "health-checks",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A084",
    "title": "Circuit Breakers",
    "family": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A085",
    "title": "Timeouts",
    "family": "missing-timeout",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A086",
    "title": "Retries",
    "family": "retry-no-backoff",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A087",
    "title": "Exponential Backoff",
    "family": "retry-no-backoff",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "A088",
    "title": "Idempotency",
    "family": "idempotency-missing",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A089",
    "title": "Message Queues",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A090",
    "title": "Pub/Sub",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A091",
    "title": "Event-Driven Architecture",
    "family": "scale-integration",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A092",
    "title": "Dead Letter Queues",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A093",
    "title": "Cron Jobs",
    "family": "cron-hygiene",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A094",
    "title": "Monitoring",
    "family": "reference-observability",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A095",
    "title": "Logging",
    "family": "logging-hygiene",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "A096",
    "title": "Distributed Tracing",
    "family": "no-tracing",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A097",
    "title": "Metrics",
    "family": "no-metrics",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "A098",
    "title": "Alerts",
    "family": "manual-checks",
    "status": "CAT",
    "itemClass": "manual"
  },
  {
    "id": "A099",
    "title": "SLOs (Service Level Objectives)",
    "family": "scale-slo",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A100",
    "title": "SLIs (Service Level Indicators)",
    "family": "scale-slo",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A101",
    "title": "Error Budgets",
    "family": "scale-slo",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "A102",
    "title": "Observability",
    "family": "reference-observability",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "A103",
    "title": "Production Incidents",
    "family": "team-process",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "A104",
    "title": "On-Call",
    "family": "team-process",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "A105",
    "title": "Postmortems",
    "family": "team-process",
    "status": "CAT",
    "itemClass": "not-a-check"
  },
  {
    "id": "B001",
    "title": "Request cancellation when components unmount",
    "family": "request-no-abort",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B002",
    "title": "Abort stale search requests",
    "family": "request-no-abort",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B003",
    "title": "Race conditions between concurrent requests",
    "family": "stale-response-race",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B004",
    "title": "Request deduplication across components",
    "family": "duplicate-fetch",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B005",
    "title": "Retry storms from uncontrolled retry logic",
    "family": "retry-no-backoff",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B006",
    "title": "Exponential backoff with jitter",
    "family": "retry-no-backoff",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B007",
    "title": "API rate limiting",
    "family": "no-rate-limit",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B008",
    "title": "Request batching",
    "family": "request-batching",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B009",
    "title": "Payload size optimization",
    "family": "large-payloads",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B010",
    "title": "Response compression (Brotli/Gzip)",
    "family": "response-compression",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B011",
    "title": "Conditional requests using ETags",
    "family": "conditional-requests",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B012",
    "title": "HTTP 304 caching",
    "family": "conditional-requests",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B013",
    "title": "Avoid unnecessary polling",
    "family": "unnecessary-polling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B014",
    "title": "Adaptive polling intervals",
    "family": "unnecessary-polling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B015",
    "title": "WebSocket connection reuse",
    "family": "websocket-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B016",
    "title": "HTTP connection reuse and keep-alive",
    "family": "http-keepalive",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B017",
    "title": "Avoid sequential API waterfalls",
    "family": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B018",
    "title": "Prefetch predictable API requests",
    "family": "prefetch-opportunities",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B019",
    "title": "Cancel requests when users navigate away",
    "family": "request-no-abort",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B020",
    "title": "Avoid refetching unchanged data",
    "family": "refetch-unchanged",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B021",
    "title": "Offset versus cursor-based pagination",
    "family": "offset-pagination-large",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B022",
    "title": "Unbounded database queries",
    "family": "unbounded-query",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B023",
    "title": "Missing query limits",
    "family": "unbounded-query",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B024",
    "title": "Over-fetching relational data",
    "family": "over-fetching",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B025",
    "title": "Unnecessary COUNT queries",
    "family": "unnecessary-count",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B026",
    "title": "Repeated database round trips",
    "family": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B027",
    "title": "Sequential queries that could run concurrently",
    "family": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B028",
    "title": "Missing transaction boundaries",
    "family": "transaction-boundaries",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B029",
    "title": "Long-running transactions",
    "family": "transaction-boundaries",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B030",
    "title": "Database connection leaks",
    "family": "resource-cleanup",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B031",
    "title": "Connection pool exhaustion",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B032",
    "title": "Pool sizing relative to serverless concurrency",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B033",
    "title": "Prepared statement reuse",
    "family": "prepared-statements",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B034",
    "title": "Expensive JOIN operations",
    "family": "expensive-joins",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B035",
    "title": "Missing composite indexes",
    "family": "index-coverage",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B036",
    "title": "Incorrect index ordering",
    "family": "index-coverage",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B037",
    "title": "Queries preventing index usage",
    "family": "non-sargable-queries",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B038",
    "title": "Full table scans",
    "family": "measure-db",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B039",
    "title": "Lock contention",
    "family": "measure-db",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B040",
    "title": "Database write amplification",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B041",
    "title": "Excessive ORM hydration",
    "family": "over-fetching",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B042",
    "title": "Fetching entire records when few fields are needed",
    "family": "over-fetching",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B043",
    "title": "Unnecessary database reads before writes",
    "family": "read-before-write",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B044",
    "title": "Missing bulk inserts and updates",
    "family": "missing-bulk-ops",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B045",
    "title": "Database query timeouts",
    "family": "missing-timeout",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B046",
    "title": "Hydration bottlenecks",
    "family": "overuse-use-client",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B047",
    "title": "Hydration mismatches",
    "family": "hydration-mismatch",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B048",
    "title": "Excessive client components",
    "family": "overuse-use-client",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B049",
    "title": "Unnecessary client-side JavaScript",
    "family": "full-library-import",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B050",
    "title": "Layout shifts (CLS)",
    "family": "layout-shift-risks",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B051",
    "title": "Forced synchronous layouts",
    "family": "layout-thrashing",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B052",
    "title": "Layout thrashing",
    "family": "layout-thrashing",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B053",
    "title": "Expensive DOM updates",
    "family": "rerender-hotspots",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B054",
    "title": "Long-running JavaScript tasks",
    "family": "render-time-compute",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B055",
    "title": "Main-thread blocking",
    "family": "render-time-compute",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B056",
    "title": "Image dimension reservation",
    "family": "unoptimized-images",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B057",
    "title": "Responsive image delivery",
    "family": "unoptimized-images",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B058",
    "title": "Modern image formats (AVIF/WebP)",
    "family": "unoptimized-images",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B059",
    "title": "Font loading optimization",
    "family": "font-loading",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B060",
    "title": "Font preloading",
    "family": "font-loading",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B061",
    "title": "Third-party script blocking",
    "family": "blocking-scripts",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B062",
    "title": "Excessive event listeners",
    "family": "memory-leak-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B063",
    "title": "Event listener cleanup",
    "family": "memory-leak-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B064",
    "title": "Memoization misuse",
    "family": "rerender-hotspots",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B065",
    "title": "Expensive computations during rendering",
    "family": "render-time-compute",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B066",
    "title": "Unnecessary context provider updates",
    "family": "rerender-hotspots",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B067",
    "title": "Large component trees",
    "family": "large-component-trees",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B068",
    "title": "Excessive DOM nodes",
    "family": "unvirtualized-long-list",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B069",
    "title": "CSS bundle optimization",
    "family": "css-bloat",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B070",
    "title": "Unused CSS removal",
    "family": "css-bloat",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B071",
    "title": "Cache stampede prevention",
    "family": "cache-stampede",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B072",
    "title": "Cache key collisions",
    "family": "cache-key-composition",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B073",
    "title": "Incorrect cache key composition",
    "family": "cache-key-composition",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B074",
    "title": "Cache invalidation after mutations",
    "family": "cache-no-invalidation",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B075",
    "title": "Stale-while-revalidate",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B076",
    "title": "Cache TTL selection",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B077",
    "title": "Cache penetration",
    "family": "cache-stampede",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B078",
    "title": "Negative caching",
    "family": "cache-stampede",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B079",
    "title": "Cache warming",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B080",
    "title": "Multi-layer caching",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B081",
    "title": "Redis connection reuse",
    "family": "redis-client-reuse",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B082",
    "title": "Redis memory limits",
    "family": "redis-config",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B083",
    "title": "Cache hit/miss ratio",
    "family": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B084",
    "title": "Avoid caching user-specific data publicly",
    "family": "public-cache-of-user-data",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B085",
    "title": "CDN cache-control configuration",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B086",
    "title": "Browser cache invalidation",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B087",
    "title": "Over-caching dynamic responses",
    "family": "public-cache-of-user-data",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B088",
    "title": "Duplicate cache entries",
    "family": "cache-key-composition",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B089",
    "title": "Cache consistency across instances",
    "family": "instance-local-cache",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B090",
    "title": "Caching expensive computations",
    "family": "hot-data-uncached",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B091",
    "title": "Event loop blocking",
    "family": "cpu-work-in-handler",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B092",
    "title": "CPU-bound work inside request handlers",
    "family": "cpu-work-in-handler",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B093",
    "title": "Unbounded Promise.all operations",
    "family": "unbounded-promise-all",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B094",
    "title": "Concurrency limits",
    "family": "unbounded-promise-all",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B095",
    "title": "Worker thread utilization",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B096",
    "title": "Request queue saturation",
    "family": "measure-runtime",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B097",
    "title": "Background job prioritization",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B098",
    "title": "Job deduplication",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B099",
    "title": "Job idempotency",
    "family": "idempotency-missing",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B100",
    "title": "Dead-letter job handling",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B101",
    "title": "Graceful shutdown of workers",
    "family": "graceful-shutdown",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B102",
    "title": "Queue backpressure",
    "family": "queue-patterns",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B103",
    "title": "Memory consumption per request",
    "family": "memory-per-request",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B104",
    "title": "Resource cleanup",
    "family": "resource-cleanup",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B105",
    "title": "Graceful degradation",
    "family": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B106",
    "title": "Circuit breaker implementation",
    "family": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B107",
    "title": "Request timeout propagation",
    "family": "missing-timeout",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B108",
    "title": "Upstream dependency failure handling",
    "family": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B109",
    "title": "Connection pool saturation",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B110",
    "title": "Serverless cold-start overhead",
    "family": "cold-start-weight",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B111",
    "title": "Time to first token (TTFT)",
    "family": "non-streaming-llm-response",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B112",
    "title": "Time to last token",
    "family": "non-streaming-llm-response",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B113",
    "title": "Token streaming versus buffered responses",
    "family": "non-streaming-llm-response",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B114",
    "title": "Prompt caching",
    "family": "prompt-caching",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B115",
    "title": "Duplicate LLM requests",
    "family": "duplicate-llm-calls",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B116",
    "title": "LLM request deduplication",
    "family": "duplicate-llm-calls",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B117",
    "title": "Unbounded conversation history",
    "family": "unbounded-history",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B118",
    "title": "Context window management",
    "family": "unbounded-history",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B119",
    "title": "Token budget enforcement",
    "family": "token-budget",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B120",
    "title": "Model selection based on task complexity",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B121",
    "title": "Parallel tool execution",
    "family": "tool-call-waterfall",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B122",
    "title": "Sequential tool-call waterfalls",
    "family": "tool-call-waterfall",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B123",
    "title": "LLM request concurrency limits",
    "family": "unbounded-promise-all",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B124",
    "title": "Cancellation of upstream inference on client disconnect",
    "family": "no-upstream-cancel",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B125",
    "title": "Retry handling for HTTP 429 responses",
    "family": "llm-no-timeout-or-429-handling",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B126",
    "title": "Retry handling for failed inference requests",
    "family": "llm-no-timeout-or-429-handling",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B127",
    "title": "Streaming connection timeouts",
    "family": "stream-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B128",
    "title": "AI response buffering",
    "family": "stream-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B129",
    "title": "Embedding generation batching",
    "family": "rag-efficiency",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B130",
    "title": "Vector search result limits",
    "family": "rag-efficiency",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B131",
    "title": "RAG retrieval latency",
    "family": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B132",
    "title": "Reranking overhead",
    "family": "advisory-recipes",
    "status": "CAT",
    "itemClass": "advisory"
  },
  {
    "id": "B133",
    "title": "Unnecessary repeated embedding generation",
    "family": "rag-efficiency",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B134",
    "title": "LLM cost per user request",
    "family": "cost-signals",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B135",
    "title": "AI provider fallback strategies",
    "family": "upstream-failure-handling",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B136",
    "title": "Application server and database region mismatch",
    "family": "region-mismatch",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B137",
    "title": "Serverless function region mismatch",
    "family": "region-mismatch",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B138",
    "title": "Excessive serverless function invocations",
    "family": "invocation-volume",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B139",
    "title": "Function execution duration",
    "family": "function-limits",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B140",
    "title": "Cold-start frequency",
    "family": "cold-start-weight",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B141",
    "title": "Build cache utilization",
    "family": "ci-build-cache",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B142",
    "title": "Docker image size",
    "family": "dockerfile-quality",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B143",
    "title": "Multi-stage Docker builds",
    "family": "dockerfile-quality",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B144",
    "title": "Unnecessary container dependencies",
    "family": "dockerfile-quality",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B145",
    "title": "Resource requests and limits",
    "family": "k8s-resources",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B146",
    "title": "Autoscaling thresholds",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "B147",
    "title": "Scale-to-zero trade-offs",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "B148",
    "title": "Database pooler configuration",
    "family": "serverless-pool",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B149",
    "title": "Health-check overhead",
    "family": "health-checks",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B150",
    "title": "Graceful deployment draining",
    "family": "graceful-shutdown",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B151",
    "title": "Static asset fingerprinting",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B152",
    "title": "CDN origin request optimization",
    "family": "cache-control-config",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B153",
    "title": "DNS lookup overhead",
    "family": "reference-network",
    "status": "CAT",
    "itemClass": "reference"
  },
  {
    "id": "B154",
    "title": "TLS handshake reuse",
    "family": "http-keepalive",
    "status": "D2",
    "itemClass": "detector"
  },
  {
    "id": "B155",
    "title": "Infrastructure resource overprovisioning",
    "family": "scale-compute",
    "status": "CAT",
    "itemClass": "scale-gated"
  },
  {
    "id": "B156",
    "title": "Largest Contentful Paint (LCP)",
    "family": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B157",
    "title": "Interaction to Next Paint (INP)",
    "family": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B158",
    "title": "Cumulative Layout Shift (CLS)",
    "family": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B159",
    "title": "First Contentful Paint (FCP)",
    "family": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B160",
    "title": "Time to First Byte (TTFB)",
    "family": "measure-web-vitals",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B161",
    "title": "P50/P95/P99 request latency",
    "family": "measure-latency",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B162",
    "title": "Error rate by endpoint",
    "family": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B163",
    "title": "Slow route detection",
    "family": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B164",
    "title": "Slow database query attribution",
    "family": "measure-prod-telemetry",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B165",
    "title": "Frontend-to-backend trace correlation",
    "family": "no-tracing",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B166",
    "title": "Network request waterfall analysis",
    "family": "sequential-awaits",
    "status": "D1",
    "itemClass": "detector"
  },
  {
    "id": "B167",
    "title": "JavaScript error tracking",
    "family": "no-error-tracking",
    "status": "D2",
    "itemClass": "config"
  },
  {
    "id": "B168",
    "title": "Memory usage monitoring",
    "family": "measure-runtime",
    "status": "CAT",
    "itemClass": "measure-only"
  },
  {
    "id": "B169",
    "title": "API availability monitoring",
    "family": "manual-checks",
    "status": "CAT",
    "itemClass": "manual"
  },
  {
    "id": "B170",
    "title": "Performance regression detection",
    "family": "budgets-and-ci",
    "status": "D1",
    "itemClass": "detector"
  }
];
