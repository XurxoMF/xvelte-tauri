import { basename, dirname } from "@tauri-apps/api/path";
import { lstat, readDir, remove } from "@tauri-apps/plugin-fs";

import { Directory } from "./directory.svelte.js";
import type { FileOptions } from "./file.svelte.js";

export type SymlinkOptions = FileOptions;

/** A filesystem link, with identity independent of its destination. */
export class Symlink {
	readonly path: string;
	readonly dir: Directory;

	constructor({ path, directory }: SymlinkOptions) {
		this.path = path;
		this.dir = directory;
	}

	/** Resolves the containing directory without following the link. */
	static async create(path: string): Promise<Symlink> {
		return new Symlink({ path, directory: await Directory.create(await dirname(path)) });
	}

	/** Checks for an entry at this link's path, including a link with a missing target. */
	async exists(): Promise<boolean> {
		if (!(await this.dir.exists())) return false;
		const name = await basename(this.path);
		return (await readDir(this.dir.path)).some((entry) => entry.name === name && entry.isSymlink);
	}

	/** Removes the link itself. Rejects if the path currently names a different kind of entry. */
	async delete(): Promise<void> {
		if (!(await lstat(this.path)).isSymlink) {
			throw new Error(`The path "${this.path}" does not refer to a symbolic link.`);
		}
		await remove(this.path);
	}
}
