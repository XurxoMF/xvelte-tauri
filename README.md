# xvelte-tauri

Svelte 5 utilities for Tauri 2. Installing `@xurxomf/xvelte-tauri` also installs `@xurxomf/xvelte` for shared UI. Use `tauri-plugin-xvelte` with `@xurxomf/tauri-plugin-xvelte` for native commands.

## Development

```sh
bun install --frozen-lockfile
bun run dev
bun run tauri dev
```

The playground serves the same SPA in the browser and in Tauri webviews on desktop, Android and iOS. See the [mobile playground setup](fixtures/playground/README.md) for running on a device or simulator. Build the web version with `bun run build:playground` and serve `fixtures/playground/build` with an `index.html` fallback. Build desktop bundles with `bun run tauri build`.

```sh
bun run check
bun run lint
bun run test
bun run pack
bun run audit
bun run test:tauri
```

The desktop smoke test opens a real webview and exercises file I/O and archive IPC in the app cache. On a headless Linux machine use `xvfb-run -a bun run test:tauri`. CI runs the desktop test on Linux, Windows and macOS and runs the same filesystem and archive example in the Android emulator and iOS Simulator. The packed library is also tested in a web SPA using Bun, npm and pnpm.

## API

- [Files, directories, links and archives](skills/xvelte-tauri/references/classes/file-system/file-system.md)
- [IsTauri](skills/xvelte-tauri/references/hooks/is-tauri.md)

In an application with the package installed, run `npx xvelte-tauri skill install` to activate the references for Codex and Claude.
