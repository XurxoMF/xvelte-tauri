# IsTauri

Import `IsTauri` from `@xurxomf/xvelte-tauri/hooks/is-tauri`. Read `new IsTauri().current` before calling APIs that require the desktop webview. The value is a snapshot that is `true` inside Tauri and `false` in a regular browser or when there is no window.
