# IsTauri

Import `IsTauri` from `@xurxomf/xvelte-tauri/hooks/is-tauri`. Create an instance to read a snapshot of the current runtime. Check `new IsTauri().current === "tauri"` before calling APIs that require the desktop webview. A regular web SPA reports `"web"`.
