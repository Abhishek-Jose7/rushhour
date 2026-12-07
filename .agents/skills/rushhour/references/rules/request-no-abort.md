# request-no-abort

Create an `AbortController` for the effect or request owner, pass its signal to `fetch`, and abort it during cleanup. Keep state updates guarded against completion after unmount.
