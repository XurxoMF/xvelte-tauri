import { readTextFile, writeTextFile } from "@tauri-apps/plugin-fs";

import { File } from "./file.svelte.js";

/** A file that the caller intends to read or write as UTF-8 text. */
export class TextFile extends File {
	/**
	 * Reads the complete file as UTF-8 text, creating an empty file first when absent.
	 * @returns The file contents.
	 */
	async readText(): Promise<string> {
		try {
			await this.ensureExists();

			return await readTextFile(this.path);
		} catch (cause) {
			throw this.error("read text from", cause);
		}
	}

	/**
	 * Replaces the file contents with UTF-8 text, creating the file and its parent directories when absent.
	 * @param text - Complete text to write.
	 */
	async writeText(text: string): Promise<void> {
		try {
			await this.ensureExists();
			await writeTextFile(this.path, text);
		} catch (cause) {
			throw this.error("write text to", cause);
		}
	}

	/**
	 * Parses the complete file as JSON. An empty file returns an empty object for compatibility with newly ensured files.
	 * @returns The parsed JSON value.
	 */
	async readJSON<T>(): Promise<T> {
		try {
			const contents = await this.readText();

			return contents.trim() === "" ? ({} as T) : (JSON.parse(contents) as T);
		} catch (cause) {
			throw this.error("read JSON from", cause);
		}
	}

	/**
	 * Serializes a value as indented JSON and replaces the file contents.
	 * @param data - JSON-compatible value to serialize.
	 */
	async writeJSON<T>(data: T): Promise<void> {
		try {
			await this.writeText(JSON.stringify(data, null, 4));
		} catch (cause) {
			throw this.error("write JSON to", cause);
		}
	}
}
