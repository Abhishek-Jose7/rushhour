# dockerfile-quality

Use a multi-stage build when compilation needs development dependencies, and copy only production output and dependencies into the runtime stage. A smaller runtime image can reduce deployment and cold-start work; preserve any native runtime modules the app needs.
