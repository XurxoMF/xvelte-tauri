# Xvelte Tauri

Filesystem, archive and runtime utilities for SvelteKit apps that run in Tauri.

## Install

Install the package in your SvelteKit app. It includes `@xurxomf/xvelte` for shared UI.

```sh
bun add @xurxomf/xvelte-tauri
npm install @xurxomf/xvelte-tauri
pnpm add @xurxomf/xvelte-tauri
```

For native filesystem and archive operations, add the Rust plugins to the app's `src-tauri` project.

```sh
cd src-tauri
cargo add tauri-plugin-fs tauri-plugin-xvelte
```

Register both on the app's existing Tauri builder.

```rust
tauri::Builder::default()
    .plugin(tauri_plugin_fs::init())
    .plugin(tauri_plugin_xvelte::init())
```

Grant the calling window or webview the commands and path scopes it needs in the app's Tauri capability.

## Usage

Use `IsTauri` in client code to check whether the app can call native APIs.

```svelte
<script lang="ts">
	import { IsTauri } from "@xurxomf/xvelte-tauri/hooks/is-tauri";

	let native = $state(false);
	$effect(() => {
		native = new IsTauri().current;
	});
</script>

<p>{native ? "Running in Tauri" : "Running in the browser"}</p>
```

Import filesystem models such as `Directory`, `TextFile` and `ArchiveFile` from `@xurxomf/xvelte-tauri/classes/file-system`. Use absolute paths within the app's Tauri scopes.

## Agent skill

From the app directory, activate the bundled skill using your package manager.

```sh
bunx --no-install xvelte-tauri skill install both
npx --no-install xvelte-tauri skill install both
pnpm exec xvelte-tauri skill install both
```

Use `codex` or `claude` to install for one agent. The reference follows the version installed in the app.

## Documentation

Find the full guides for runtime detection, filesystem models, archives and capabilities at [xvelte.xurxomf.com](https://xvelte.xurxomf.com).

## Contributing

See the [contribution guide](https://github.com/XurxoMF/xvelte-tauri/blob/main/CONTRIBUTING.md) for local setup, tests and packaging.
