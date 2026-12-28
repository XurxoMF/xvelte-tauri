import { appCacheDir, join } from "@tauri-apps/api/path";
import { createArchive, listArchive } from "@xurxomf/tauri-plugin-xvelte";
import { Directory, File } from "$xvelteTauri/classes/file-system/index.js";

export async function runFileSystemExample({ checkMobilePermissions = false } = {}) {
	const cache = await appCacheDir();
	const id = crypto.getRandomValues(new Uint32Array(2)).join("-");
	const directory = await Directory.create(await join(cache, `xvelte-tauri-example-${id}`));
	const file = await File.create(await directory.join("note.json"));
	const expected = "Hello from xvelte-tauri";
	try {
		await file.writeJSON({ text: expected });
		const { text } = await file.readJSON<{ text: string }>();
		const { files } = await directory.getContents();
		if (text !== expected || !files.some(({ path }) => path === file.path)) {
			throw new Error("The filesystem round trip returned unexpected data.");
		}
		if (checkMobilePermissions) {
			await expectUnsupportedWindowsPermissions(file);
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

async function expectUnsupportedWindowsPermissions(file: File) {
	try {
		await file.setPermissions({ kind: "windowsAcl", sid: "S-1-5-32-545", rights: ["read"] });
	} catch (error) {
		const cause = error instanceof Error ? error.cause : undefined;
		if (cause && typeof cause === "object" && "code" in cause && cause.code === "unsupported_platform") return;
		throw error;
	}
	throw new Error("The mobile plugin accepted a Windows ACL request.");
}
