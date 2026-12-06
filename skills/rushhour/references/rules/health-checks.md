# health-checks

Keep liveness probes local and cheap. If a readiness probe checks a dependency, bound its timeout and avoid loading full tables or unrelated user data; preserve the distinction between process liveness and dependency readiness.
