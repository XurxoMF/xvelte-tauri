import { isAbsolute } from "@tauri-apps/api/path";
import { mkdir, remove } from "@tauri-apps/plugin-fs";
import { createArchive, extractArchive, listArchive, type ArchiveEntry, type ArchiveSource } from "@xurxomf/tauri-plugin-xvelte";

import { Directory } from "./directory.svelte.js";
import { File, type FileOptions } from "./file.svelte.js";

export type ArchiveFormat = "zip" | "tar" | "gz" | "tar.gz";
export type DirectoryArchiveFormat = Exclude<ArchiveFormat, "gz">;
export type ArchiveFileOptions = FileOptions & { format?: ArchiveFormat };
export type { ArchiveEntry, ArchiveSource };

function inferFormat(path: string): ArchiveFormat | undefined {
	const suffix = /\.(tar\.gz|tgz|gz|tar|zip)$/i.exec(path)?.[1]?.toLowerCase();
	if (suffix === "tgz" || suffix === "tar.gz") return "tar.gz";
	if (suffix === "zip" || suffix === "tar" || suffix === "gz") return suffix;
}

async function withArchiveWorkspace<T>(parent: Directory, run: (workspace: Directory) => Promise<T>): Promise<T> {
	if (!(await isAbsolute(parent.path))) throw new Error("The archive workspace requires an absolute parent path.");
	const id = crypto.getRandomValues(new Uint32Array(4)).join("-");
	const path = await parent.join(`.xvelte-tauri-archive-${id}`);
	await mkdir(path, { mode: 0o700 });
	const workspace = new Directory({ path, parent });
	try {
		return await run(workspace);
	} finally {
		await remove(workspace.path, { recursive: true });
	}
}

/** An archive or GZIP file handled by the published Tauri plugin. */
export class ArchiveFile extends File {
	readonly format: ArchiveFormat | undefined;

	constructor(options: ArchiveFileOptions) {
		super(options);
		this.format = options.format ?? inferFormat(options.path);
	}

	/** Creates an archive at a new path. Its parent directory must already exist. */
	static async pack(destination: string, format: ArchiveFormat, sources: ArchiveSource[]): Promise<ArchiveFile> {
		const { dir } = await File.create(destination);
		const archive = new ArchiveFile({ path: destination, directory: dir, format });
		if (format === "tar.gz") {
			await withArchiveWorkspace(dir, async (workspace) => {
				const tar = await workspace.join("archive.tar");
				await createArchive({ path: tar, format: "tar", sources });
				await createArchive({ path: destination, format: "gz", sources: [{ path: tar }] });
			});
		} else {
			await createArchive({ path: destination, format, sources });
		}
		return archive;
	}

	/** Lists entries using the known format or an explicit format for this operation. */
	async list(format = this.format): Promise<ArchiveEntry[]> {
		return this.withContainer(format, (path, format) => listArchive({ path, format }));
	}

	/** Extracts all or selected entries into a new directory whose parent already exists. */
	async extract(destination: string, options: { format?: ArchiveFormat; entries?: string[] } = {}): Promise<Directory> {
		const directory = await Directory.create(destination);
		await this.withContainer(options.format ?? this.format, (path, format) =>
			extractArchive({ path, format, destination, entries: options.entries })
		);
		return directory;
	}

	private async withContainer<T>(
		format: ArchiveFormat | undefined,
		run: (path: string, format: Exclude<ArchiveFormat, "tar.gz">) => Promise<T>
	): Promise<T> {
		if (!format) throw new Error(`Specify the archive format for "${this.path}".`);
		if (format !== "tar.gz") return run(this.path, format);
		return withArchiveWorkspace(this.dir, async (workspace) => {
			const [entry] = await listArchive({ path: this.path, format: "gz" });
			if (!entry || entry.kind !== "file") throw new Error(`No TAR payload found in "${this.path}".`);
			const destination = await workspace.join("payload");
			await extractArchive({ path: this.path, format: "gz", destination });
			return run(await workspace.join("payload", entry.path), "tar");
		});
	}
}
