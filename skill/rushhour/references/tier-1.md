# Tier 1: fix before real users

Address critical shared-cache mistakes, unbounded database work, N+1 queries, missing timeouts/cancellation, and unbounded parallel work first. Check evidence and confidence before editing. Prefer batching, explicit bounds, request-scoped cancellation, and safe pool reuse. Recheck the family after each change.
