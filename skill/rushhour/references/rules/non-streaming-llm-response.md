# non-streaming-llm-response

Return a stream from the model call through the route when the client can consume progressive output. Preserve cancellation, error framing, and final message semantics; do not buffer then re-emit as chunks.
