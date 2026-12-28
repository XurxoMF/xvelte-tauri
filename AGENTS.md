# xvelte-tauri package development

- Keep Tauri-specific Svelte code under `src/lib` and sandboxed examples under `fixtures/playground`.
- Use the published `tauri-plugin-xvelte` crate and `@xurxomf/tauri-plugin-xvelte` frontend API for native commands. Keep generic UI in `@xurxomf/xvelte`.
- Keep public references under `skills/xvelte-tauri/references` in sync with their source and examples.
- Run `bun run check`, `bun run build`, `bun run lint` and `bun run test`. Install the packed tarball in `fixtures/consumer` to verify the web SPA. Run `bun run test:tauri` on a desktop or through the CI matrix.
- Do not publish without explicit authorization.

See [CONTRIBUTING.md](CONTRIBUTING.md) for the local workflow.
