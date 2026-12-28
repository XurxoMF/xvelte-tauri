# Contributing to Xvelte Tauri

## Local setup

From the repository root, install the locked dependencies and start the playground as a web SPA.

```sh
bun install --frozen-lockfile
bun run dev
```

With the Tauri prerequisites installed, run `bun run tauri dev` for the desktop window. See the [playground guide](fixtures/playground/README.md) for Android and iOS. Use `bun run build:playground` to build the web version and serve `fixtures/playground/build` with an `index.html` fallback. Use `bun run tauri build` for desktop bundles.

See [AGENTS.md](AGENTS.md) for repository conventions.

## Checks

```sh
bun run check
bun run lint
bun run test
```

Run `bun run test:tauri` to exercise file I/O and archive IPC in a desktop webview, or `xvfb-run -a bun run test:tauri` on headless Linux. The CI matrix runs the desktop check on Linux, Windows and macOS, and runs the filesystem and archive example in the Android emulator and iOS Simulator.

## Package validation

```sh
bun run pack
bun run audit
```

Install `build/xvelte-tauri.tgz` in the [consumer fixture](fixtures/consumer/README.md) to validate the web SPA. CI tests the packed library with Bun, npm and pnpm. Run `bun run test:cli` to verify the packaged CLI and skill installation.
