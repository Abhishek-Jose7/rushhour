# llm-no-timeout-or-429-handling

Set a finite provider timeout and handle throttling with capped backoff that respects `Retry-After`. Bound attempts and surface a stable retryable response rather than retrying indefinitely.
