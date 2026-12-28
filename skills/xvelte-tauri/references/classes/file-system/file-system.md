# File, Directory and symbolic links

Import the models from `@xurxomf/xvelte-tauri/classes/file-system`. Use absolute paths within the app's Tauri scopes. `Directory.create(path)` and `File.create(path)` resolve the parent model without creating anything on disk.

## List entries and choose a file model

`directory.getContents()` returns `{ files: File[], directories: Directory[], symlinks: Symlink[] }` for immediate children. Call `getContents()` on a child directory to read the next level. Links, including broken links, appear in `symlinks`. Listing reads metadata.

```ts
import { Directory, TextFile } from "@xurxomf/xvelte-tauri/classes/file-system";

const directory = await Directory.create(absolutePath);
for (const file of (await directory.getContents()).files) {
	if ((await file.detectKind()) === "text") {
		const text = await TextFile.from(file).readText();
	}
}
```

`detectKind()` reads up to 4096 bytes of an existing file and returns `"text"`, `"image"`, `"audio"`, `"video"`, `"archive"` or `null` when the sample is inconclusive. Common signatures take priority. Extensions are hints for ambiguous or otherwise unrecognized binary samples. Empty files return `null`. The classification is advisory and filesystem errors reject the call.

Use `TextFile.create(path)` or `TextFile.from(file)` when the application already knows a file should contain UTF-8 text. Text and JSON operations live on `TextFile`. `File` has `readBytes()` and `writeBytes(bytes)`, and can be extended for application-specific formats. A TypeScript cast does not change the class of an existing model.

`File` and `Directory` provide `ensureExists()`, `exists()`, `delete()` and `setPermissions()`. Deleting a directory removes its descendants. Permissions accept a Unix mode between `0` and `0o777` or the published plugin's `PermissionChange`, including Windows ACL requests. The plugin reports an error for permission kinds unavailable on the active system.

`Symlink.exists()` checks the link entry through its parent directory. `Symlink.delete()` checks the link's own metadata and requests a nonrecursive removal of the link path. Tauri can still reject the operation if the target is outside the configured scope. Reading the stored target and resolving its final path require native support beyond the current plugin versions.

## Archives

```ts
const archive = await directory.compress(archivePath, "tar.gz");
const entries = await archive.list();
await archive.extract(newDestination, { entries: [entries[0].path] });
```

`Directory.compress(destination, format)` supports `zip`, `tar` and `tar.gz` and includes the source directory as an archive entry. The destination must be a new path outside the source directory. Use `file.compress(destination)` for GZIP of a single file or `ArchiveFile.pack(destination, format, sources)` for explicit sources and entry paths. The destination parent must exist.

Open an existing archive with `ArchiveFile.from(file)` or `ArchiveFile.create(path)`. The model can infer the archive format from a common suffix, including `.tgz`. Pass an explicit format to `list(format)` or `extract(destination, { format })` for renamed or extensionless archives. Extraction creates a new directory. Its parent must exist.

## Tauri capabilities

Register `tauri_plugin_fs::init()` and `tauri_plugin_xvelte::init()` in the Tauri builder. Grant only the filesystem operations and path scopes used by the app. Detection uses `fs:allow-open` and `fs:allow-read`. Byte I/O uses `fs:allow-read-file` and `fs:allow-write-file`. Link operations use the parent listing scope, `fs:allow-lstat` and `fs:allow-remove`.

Grant the relevant `xvelte:allow-set-permissions`, `xvelte:allow-create-archive`, `xvelte:allow-list-archive` and `xvelte:allow-extract-archive` command scopes. Directory archives need read scope for the source directory and its descendants. The plugin rejects unsupported entries such as symbolic links during archive creation.

Combined TAR and GZIP operations use a temporary `.xvelte-tauri-archive-*` directory beside the archive. Give the app filesystem scope to create and remove that workspace. Add scoped archive read and write rules for the staged TAR when creating an archive, or the `payload` directory and its descendants when listing and extracting it. The [playground capability](https://github.com/XurxoMF/xvelte-tauri/blob/main/fixtures/playground/src-tauri/capabilities/default.json) shows one configuration for this flow.
