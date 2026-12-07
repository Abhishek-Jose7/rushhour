# sequential-awaits

When two operations do not depend on each other's result, start them together with `Promise.all`. Keep dependent operations sequential, and bound concurrency when the input collection can grow.
