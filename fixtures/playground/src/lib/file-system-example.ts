import { appCacheDir, join } from "@tauri-apps/api/path";
import { createArchive, listArchive } from "@xurxomf/tauri-plugin-xvelte";
import { Directory, File } from "$xvelteTauri/classes/file-system/index.js";

export async function runFileSystemExample() {
	const cache = await appCacheDir();
	const directory = await Directory.create(await join(cache, `xvelte-tauri-example-${crypto.randomUUID()}`));
	const file = await File.create(await directory.join("note.json"));
	const expected = "Hello from xvelte-tauri";
	try {
		await file.writeJSON({ text: expected });
		const { text } = await file.readJSON<{ text: string }>();
		const { files } = await directory.getContents();
		if (text !== expected || !files.some(({ path }) => path === file.path)) {
			throw new Error("The filesystem round trip returned unexpected data.");
		}

		const archive = { format: "zip", path: await directory.join("note.zip") } as const;
		await createArchive({ ...archive, sources: [{ path: file.path, entryPath: "note.json" }] });
		const entries = await listArchive(archive);
		if (entries.length !== 1 || entries[0].path !== "note.json") {
			throw new Error("The archive returned unexpected entries.");
		}
		return text;
	} finally {
		await directory.delete();
	}
}
