import { appCacheDir, join } from "@tauri-apps/api/path";
import { ArchiveFile, Directory, File, TextFile } from "$xvelteTauri/classes/file-system/index.js";

export async function runFileSystemExample({ checkMobilePermissions = false } = {}) {
	const cache = await appCacheDir();
	const id = crypto.getRandomValues(new Uint32Array(2)).join("-");
	const directory = await Directory.create(await join(cache, `xvelte-tauri-example-${id}`));
	const source = new Directory({ path: await directory.join("source"), parent: directory });
	const file = new TextFile({ path: await source.join("note.json"), directory: source });
	const expected = "Hello from xvelte-tauri";
	try {
		await file.writeJSON({ text: expected });
		const { files, directories } = await directory.getContents();
		const listedSource = directories.find(({ path }) => path === source.path);
		if (files.length || !listedSource) throw new Error("The directory listing did not return immediate children.");
		const [listedFile] = (await listedSource.getContents()).files;
		if (!listedFile || (await listedFile.detectKind()) !== "text") throw new Error("Could not classify the source as text.");
		const { text } = await TextFile.from(listedFile).readJSON<{ text: string }>();
		if (text !== expected) throw new Error("The filesystem round trip returned unexpected data.");
		if (checkMobilePermissions) {
			await expectUnsupportedWindowsPermissions(file);
		}

		const zip = await source.compress(await directory.join("source.zip"), "zip");
		const tar = await source.compress(await directory.join("source.tar.gz"), "tar.gz");
		for (const archive of [zip, tar]) {
			const listedArchive = ArchiveFile.from(archive);
			const entries = await listedArchive.list();
			if (!entries.some(({ path, kind }) => path === "source/note.json" && kind === "file")) {
				throw new Error("The archive returned unexpected entries.");
			}
		}
		const output = await tar.extract(await directory.join("extracted"), { entries: ["source/note.json"] });
		const extracted = await TextFile.create(await output.join("source", "note.json"));
		if ((await extracted.readJSON<{ text: string }>()).text !== text) throw new Error("The extracted text did not match the source.");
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
