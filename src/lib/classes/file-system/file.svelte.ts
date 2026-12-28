import { dirname } from "@tauri-apps/api/path";
import { exists, open, readFile, remove, writeFile } from "@tauri-apps/plugin-fs";
import { setPermissions, type PermissionChange } from "@xurxomf/tauri-plugin-xvelte";

import type { ArchiveFile } from "./archive-file.svelte.js";
import { classifyFileSample, fileSampleSize, type FileKind } from "./file-kind.js";
import { Directory } from "./directory.svelte.js";

/** Values required to construct a filesystem file without resolving its parent path. */
export type FileOptions = {
	/** Absolute file path accepted by the configured Tauri filesystem scope. */
	path: string;
	/** Parent directory associated with the file. */
	directory: Directory;
};

/** Creates a contextual standard error while preserving the original failure. */
function fileError(action: string, path: string, cause: unknown): Error {
	return new Error(`Failed to ${action} file "${path}".`, { cause });
}

/** Represents a file available through Tauri's scoped filesystem APIs. */
export class File {
	private readonly _path: string;
	private readonly _dir: Directory;

	/**
	 * Creates a file model from an already resolved path and parent directory.
	 * @param options - File path and its parent directory.
	 */
	constructor(options: FileOptions) {
		this._path = options.path;
		this._dir = options.directory;
	}

	/** Absolute path represented by this instance. */
	get path(): string {
		return this._path;
	}

	/** Parent directory represented by this instance. */
	get dir(): Directory {
		return this._dir;
	}

	/**
	 * Resolves a path into a new file model without creating the file on disk.
	 * The polymorphic constructor keeps inherited calls such as `ImageFile.create()` typed as the subclass.
	 * @param path - Absolute file path accepted by the configured Tauri filesystem scope.
	 * @returns A model created by the class on which the method was called.
	 */
	static async create<T extends File>(this: new (options: FileOptions) => T, path: string): Promise<T> {
		try {
			const directory = await Directory.create(await dirname(path));

			return new this({ path, directory });
		} catch (cause) {
			throw fileError("resolve", path, cause);
		}
	}

	/** Adapts the same path and parent directory to this class. */
	static from<T extends File>(this: new (options: FileOptions) => T, file: File): T {
		if (file instanceof this) return file;
		return new this({ path: file.path, directory: file.dir });
	}

	/** Ensures that the parent directory and file exist, creating either one when absent. */
	async ensureExists(): Promise<void> {
		try {
			await this.dir.ensureExists();

			if (await exists(this.path)) return;

			const handle = await open(this.path, { write: true, create: true });
			await handle.close();
		} catch (cause) {
			throw this.error("ensure", cause);
		}
	}

	/**
	 * Checks whether the file exists.
	 * @returns Whether an entry exists at the file path.
	 */
	async exists(): Promise<boolean> {
		try {
			return await exists(this.path);
		} catch (cause) {
			throw this.error("check", cause);
		}
	}

	/** Deletes the file when it exists. */
	async delete(): Promise<void> {
		try {
			if (!(await exists(this.path))) return;

			await remove(this.path);
		} catch (cause) {
			throw this.error("delete", cause);
		}
	}

	/**
	 * Changes the permissions of the file after ensuring it exists.
	 * @param permissions - Unix mode (0 through 0o777), or a platform-specific plugin request.
	 */
	async setPermissions(permissions: number | PermissionChange): Promise<void> {
		try {
			await this.ensureExists();
			await setPermissions({
				path: this.path,
				permissions: typeof permissions === "number" ? { kind: "unixMode", mode: permissions } : permissions
			});
		} catch (cause) {
			throw this.error("set permissions for", cause);
		}
	}

	/** Reads all bytes from an existing file. */
	async readBytes(): Promise<Uint8Array> {
		try {
			return await readFile(this.path);
		} catch (cause) {
			throw this.error("read bytes from", cause);
		}
	}

	/** Replaces the file with the supplied bytes, creating its parent if needed. */
	async writeBytes(bytes: Uint8Array): Promise<void> {
		try {
			await this.dir.ensureExists();
			await writeFile(this.path, bytes);
		} catch (cause) {
			throw this.error("write bytes to", cause);
		}
	}

	/** Classifies a bounded sample of an existing file. An inconclusive sample yields null. */
	async detectKind(): Promise<FileKind | null> {
		try {
			const handle = await open(this.path, { read: true });
			try {
				const sample = new Uint8Array(fileSampleSize);
				let length = 0;
				while (length < sample.length) {
					const count = await handle.read(sample.subarray(length));
					if (!count) break;
					length += count;
				}
				return classifyFileSample(sample.subarray(0, length), this.path);
			} finally {
				await handle.close();
			}
		} catch (cause) {
			throw this.error("detect the kind of", cause);
		}
	}

	/** Creates a GZIP file at a new destination. */
	async compress(destination: string, format: "gz" = "gz"): Promise<ArchiveFile> {
		const { ArchiveFile } = await import("./archive-file.svelte.js");
		return ArchiveFile.pack(destination, format, [{ path: this.path }]);
	}

	protected error(action: string, cause: unknown): Error {
		return fileError(action, this.path, cause);
	}
}
