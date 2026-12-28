---
name: xvelte-tauri
description: Use @xurxomf/xvelte-tauri in SvelteKit apps that run in Tauri. Covers scoped filesystem models, archives and runtime detection.
---

# Xvelte Tauri

## Install

Install `@xurxomf/xvelte-tauri` in the SvelteKit app. For filesystem and archive operations, add and register the `tauri-plugin-fs` and `tauri-plugin-xvelte` Rust crates in `src-tauri`. Grant the calling window or webview the commands and path scopes listed for the operation in the [filesystem reference](references/classes/file-system/file-system.md).

## Usage

- Use [IsTauri](references/hooks/is-tauri.md) from `@xurxomf/xvelte-tauri/hooks/is-tauri` to guard native calls in apps that also run in a browser. Read its snapshot on the client when detecting the runtime in a component that renders on the server.
- Use the [filesystem models](references/classes/file-system/file-system.md) from `@xurxomf/xvelte-tauri/classes/file-system` for files, directories, links and archives. Pass absolute paths inside the app's Tauri scopes.

## Documentation

Find the full guides at [xvelte.xurxomf.com](https://xvelte.xurxomf.com). Use the installed package's exports and declarations for version-specific API details.
