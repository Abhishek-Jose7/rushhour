# retry-no-backoff

Use capped exponential backoff with jitter, honor `Retry-After`, and bound total attempts. Retry only operations that are safe to repeat, and do not retry aborts or permanent errors.
