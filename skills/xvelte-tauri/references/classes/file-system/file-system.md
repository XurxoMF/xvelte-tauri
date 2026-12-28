# File and Directory

Import `File` and `Directory` from `@xurxomf/xvelte-tauri/classes/file-system`. Construct models with `File.create(absolutePath)` and `Directory.create(absolutePath)`. Use a path from Tauri such as the application cache directory. Resolving a model does not create an entry on disk.

Use `ensureExists`, `exists` and `delete` for both models. `File` provides `readText`, `writeText`, `readJSON<T>` and `writeJSON`. `Directory` provides `getContents`, `isEmpty` and `join`. Deleting a directory removes its descendants.

Register `tauri_plugin_fs::init()` and `tauri_plugin_xvelte::init()` in the Tauri builder. Grant the filesystem operations and scope needed by the app. For `setPermissions`, also grant `xvelte:allow-set-permissions` with its own path scope. This method accepts a Unix mode between `0` and `0o777` or the published plugin's `PermissionChange` type, including Windows ACL requests. The plugin reports an error for a permission kind unavailable on the current system.
