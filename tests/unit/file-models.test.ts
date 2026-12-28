import { posix } from "node:path";
import { basename, dirname, join } from "@tauri-apps/api/path";
import { exists, FileHandle, lstat, mkdir, open, readDir, readFile, readTextFile, remove, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Directory, File, Symlink, TextFile } from "../../src/lib/index.js";

vi.mock("@tauri-apps/api/path", () => ({ basename: vi.fn(), dirname: vi.fn(), join: vi.fn() }));
vi.mock("@tauri-apps/plugin-fs", async (importOriginal) => ({
	FileHandle: (await importOriginal<typeof import("@tauri-apps/plugin-fs")>()).FileHandle,
	exists: vi.fn(),
	lstat: vi.fn(),
	mkdir: vi.fn(),
	open: vi.fn(),
	readDir: vi.fn(),
	readFile: vi.fn(),
	readTextFile: vi.fn(),
	remove: vi.fn(),
	writeFile: vi.fn(),
	writeTextFile: vi.fn()
}));

const directory = new Directory({ path: "/project", parent: null });
const file = new File({ path: "/project/note", directory });

function entry(name: string, kind: "file" | "directory" | "symlink") {
	return { name, isFile: kind === "file", isDirectory: kind === "directory", isSymlink: kind === "symlink" };
}

function mockHandle() {
	const handle = new FileHandle(1);
	const read = vi.fn<FileHandle["read"]>();
	const close = vi.fn<FileHandle["close"]>().mockResolvedValue(undefined);
	Object.assign(handle, { read, close });
	vi.mocked(open).mockResolvedValue(handle);
	return { read, close };
}

beforeEach(() => {
	vi.resetAllMocks();
	vi.mocked(exists).mockResolvedValue(true);
	vi.mocked(basename).mockImplementation(async (path) => posix.basename(path));
	vi.mocked(dirname).mockImplementation(async (path) => posix.dirname(path));
	vi.mocked(join).mockImplementation(async (...paths) => posix.join(...paths));
});

describe("file models", () => {
	it("converts a base file to a TextFile with the same path and parent", () => {
		const text = TextFile.from(file);
		expect(text).toBeInstanceOf(TextFile);
		expect(text.path).toBe(file.path);
		expect(text.dir).toBe(directory);
		expect(TextFile.from(text)).toBe(text);
	});

	it("resolves inherited creation to a TextFile with its parent and ancestors", async () => {
		const text = await TextFile.create("/project/docs/note.txt");
		expect(text).toBeInstanceOf(TextFile);
		expect(text.path).toBe("/project/docs/note.txt");
		expect(text.dir.path).toBe("/project/docs");
		expect(text.dir.parent?.path).toBe("/project");
		expect(text.dir.parent?.parent?.path).toBe("/");
		expect(text.dir.parent?.parent?.parent).toBeNull();
		expect(open).not.toHaveBeenCalled();
		expect(mkdir).not.toHaveBeenCalled();
	});

	it("preserves path resolution errors", async () => {
		const cause = new Error("Invalid path");
		vi.mocked(dirname).mockRejectedValue(cause);

		await expect(File.create(file.path)).rejects.toMatchObject({ message: `Failed to resolve file "${file.path}".`, cause });
		await expect(Directory.create(directory.path)).rejects.toMatchObject({
			message: `Failed to resolve directory "${directory.path}".`,
			cause
		});
	});

	it("creates missing parents and opens the file without truncation", async () => {
		vi.mocked(exists).mockResolvedValue(false);
		const { close } = mockHandle();

		await file.ensureExists();

		expect(mkdir).toHaveBeenCalledExactlyOnceWith(directory.path, { recursive: true });
		expect(open).toHaveBeenCalledExactlyOnceWith(file.path, { write: true, create: true });
		expect(open).toHaveBeenCalledAfter(vi.mocked(mkdir));
		expect(close).toHaveBeenCalledOnce();
	});

	it("leaves an existing file intact and deletes it only when present", async () => {
		await file.ensureExists();
		expect(open).not.toHaveBeenCalled();
		expect(mkdir).not.toHaveBeenCalled();

		await expect(file.exists()).resolves.toBe(true);
		await file.delete();
		vi.mocked(exists).mockResolvedValue(false);
		await expect(file.exists()).resolves.toBe(false);
		await file.delete();
		expect(remove).toHaveBeenCalledExactlyOnceWith(file.path);
	});

	it("reads and replaces the complete binary contents, creating the parent for writes", async () => {
		const bytes = Uint8Array.of(0, 0x80, 0xff);
		vi.mocked(exists).mockResolvedValue(false);
		vi.mocked(readFile).mockResolvedValue(bytes);

		await expect(file.readBytes()).resolves.toEqual(bytes);
		expect(readFile).toHaveBeenCalledExactlyOnceWith(file.path);
		expect(mkdir).not.toHaveBeenCalled();

		await file.writeBytes(bytes);
		expect(mkdir).toHaveBeenCalledExactlyOnceWith(directory.path, { recursive: true });
		expect(writeFile).toHaveBeenCalledExactlyOnceWith(file.path, bytes);
		expect(writeFile).toHaveBeenCalledAfter(vi.mocked(mkdir));
	});

	it("does not write bytes if creating the parent fails", async () => {
		const cause = new Error("Permission denied");
		vi.mocked(exists).mockResolvedValue(false);
		vi.mocked(mkdir).mockRejectedValue(cause);

		await expect(file.writeBytes(Uint8Array.of(1))).rejects.toMatchObject({
			message: `Failed to write bytes to file "${file.path}".`,
			cause: { message: `Failed to ensure directory "${directory.path}".`, cause }
		});
		expect(writeFile).not.toHaveBeenCalled();
	});

	it("reads only a bounded sample and closes the file", async () => {
		const { read, close } = mockHandle();
		read.mockImplementation(async (buffer) => {
			buffer.fill(97);
			return buffer.length;
		});

		await expect(file.detectKind()).resolves.toBe("text");
		expect(open).toHaveBeenCalledWith(file.path, { read: true });
		expect(read).toHaveBeenCalledTimes(1);
		expect(read.mock.calls[0][0].byteLength).toBe(4096);
		expect(close).toHaveBeenCalledOnce();
	});

	it("accumulates short reads before classifying a sample at EOF", async () => {
		const { read, close } = mockHandle();
		read
			.mockImplementationOnce(async (buffer) => {
				buffer.set([0xff, 0xd8]);
				return 2;
			})
			.mockImplementationOnce(async (buffer) => {
				buffer[0] = 0xff;
				return 1;
			})
			.mockResolvedValueOnce(null);

		await expect(file.detectKind()).resolves.toBe("image");
		expect(read).toHaveBeenCalledTimes(3);
		expect(close).toHaveBeenCalledOnce();
	});

	it("preserves I/O errors and closes the sample handle", async () => {
		const cause = new Error("I/O failure");
		const { read, close } = mockHandle();
		read.mockRejectedValue(cause);
		await expect(file.detectKind()).rejects.toMatchObject({ cause });
		expect(close).toHaveBeenCalledOnce();
	});
});

describe("TextFile", () => {
	const text = new TextFile({ path: "/project/note.json", directory });

	it("creates an empty file before reading a missing file", async () => {
		vi.mocked(exists).mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		const { close } = mockHandle();
		vi.mocked(readTextFile).mockResolvedValue("");

		await expect(text.readText()).resolves.toBe("");
		expect(open).toHaveBeenCalledExactlyOnceWith(text.path, { write: true, create: true });
		expect(readTextFile).toHaveBeenCalledExactlyOnceWith(text.path);
		expect(readTextFile).toHaveBeenCalledAfter(close);
	});

	it("writes the complete UTF-8 text after ensuring a missing file", async () => {
		vi.mocked(exists).mockResolvedValue(false);
		const { close } = mockHandle();
		const contents = "Ola, mañá!\n";

		await text.writeText(contents);

		expect(writeTextFile).toHaveBeenCalledExactlyOnceWith(text.path, contents);
		expect(writeTextFile).toHaveBeenCalledAfter(close);
	});

	it.each(["", " \n\t"])("treats blank JSON input %j as an empty object", async (contents) => {
		vi.mocked(readTextFile).mockResolvedValue(contents);
		await expect(text.readJSON()).resolves.toEqual({});
	});

	it("serializes JSON with four-space indentation and parses it back", async () => {
		const data = { notes: ["mañá"], archived: false };
		vi.mocked(writeTextFile).mockImplementation(async (_path, contents) => {
			vi.mocked(readTextFile).mockResolvedValue(contents);
		});

		await text.writeJSON(data);
		expect(writeTextFile).toHaveBeenCalledExactlyOnceWith(text.path, '{\n    "notes": [\n        "mañá"\n    ],\n    "archived": false\n}');
		await expect(text.readJSON()).resolves.toEqual(data);
	});

	it("reports invalid JSON with the file path and original parsing error", async () => {
		vi.mocked(readTextFile).mockResolvedValue("{");
		await expect(text.readJSON()).rejects.toMatchObject({
			message: `Failed to read JSON from file "${text.path}".`,
			cause: expect.any(SyntaxError)
		});
	});

	it("rejects values JSON cannot serialize before writing", async () => {
		const circular: { self?: unknown } = {};
		circular.self = circular;
		await expect(text.writeJSON(circular)).rejects.toMatchObject({
			message: `Failed to write JSON to file "${text.path}".`,
			cause: expect.any(TypeError)
		});
		expect(writeTextFile).not.toHaveBeenCalled();
	});

	it("preserves errors from the native text API", async () => {
		const cause = new Error("Permission denied");
		vi.mocked(readTextFile).mockRejectedValue(cause);
		vi.mocked(writeTextFile).mockRejectedValue(cause);

		await expect(text.readText()).rejects.toMatchObject({ message: `Failed to read text from file "${text.path}".`, cause });
		await expect(text.writeText("note")).rejects.toMatchObject({ message: `Failed to write text to file "${text.path}".`, cause });
	});
});

describe("directory and link models", () => {
	it("recognizes the native no-parent response as a filesystem root", async () => {
		vi.mocked(dirname).mockRejectedValue("Path does not have a parent");
		const root = await Directory.create("/");
		expect(root.path).toBe("/");
		expect(root.parent).toBeNull();
	});

	it("treats a missing directory as empty and skips reads and removal", async () => {
		vi.mocked(exists).mockResolvedValue(false);

		await expect(directory.exists()).resolves.toBe(false);
		await expect(directory.isEmpty()).resolves.toBe(true);
		await expect(directory.getContents()).resolves.toEqual({ files: [], directories: [], symlinks: [] });
		await directory.delete();
		expect(readDir).not.toHaveBeenCalled();
		expect(remove).not.toHaveBeenCalled();
	});

	it("checks the contents of an existing directory and removes it recursively", async () => {
		vi.mocked(readDir)
			.mockResolvedValueOnce([])
			.mockResolvedValueOnce([entry("note", "file")]);

		await expect(directory.isEmpty()).resolves.toBe(true);
		await expect(directory.isEmpty()).resolves.toBe(false);
		await directory.delete();
		expect(remove).toHaveBeenCalledExactlyOnceWith(directory.path, { recursive: true });
	});

	it("reports failures when inspecting or reading an existing directory", async () => {
		const cause = new Error("Access denied");
		vi.mocked(readDir).mockRejectedValue(cause);

		await expect(directory.isEmpty()).rejects.toMatchObject({ message: `Failed to inspect directory "${directory.path}".`, cause });
		await expect(directory.getContents()).rejects.toMatchObject({ message: `Failed to read directory "${directory.path}".`, cause });
	});

	it("reports failures when removing a file or directory", async () => {
		const cause = new Error("Access denied");
		vi.mocked(remove).mockRejectedValue(cause);

		await expect(file.delete()).rejects.toMatchObject({ message: `Failed to delete file "${file.path}".`, cause });
		await expect(directory.delete()).rejects.toMatchObject({ message: `Failed to delete directory "${directory.path}".`, cause });
	});

	it("classifies only immediate entries and sets their parent to the listed directory", async () => {
		vi.mocked(readDir).mockResolvedValue([
			entry("src", "directory"),
			entry("README", "file"),
			{ ...entry("broken", "symlink"), isDirectory: true },
			{ name: "socket", isFile: false, isDirectory: false, isSymlink: false }
		]);
		const { files, directories, symlinks } = await directory.getContents();
		expect(readDir).toHaveBeenCalledExactlyOnceWith(directory.path);
		expect(files.map(({ path }) => path)).toEqual(["/project/README"]);
		expect(directories.map(({ path }) => path)).toEqual(["/project/src"]);
		expect(symlinks.map(({ path }) => path)).toEqual(["/project/broken"]);
		expect(files[0]).toBeInstanceOf(File);
		expect(files[0].dir).toBe(directory);
		expect(directories[0].parent).toBe(directory);
		expect(symlinks[0]).toBeInstanceOf(Symlink);
	});

	it("resolves a link without inspecting its target and detects missing or replaced links", async () => {
		const link = await Symlink.create("/project/link");
		expect(link.dir.path).toBe(directory.path);
		vi.mocked(exists).mockResolvedValueOnce(false);

		await expect(link.exists()).resolves.toBe(false);
		expect(readDir).not.toHaveBeenCalled();

		vi.mocked(readDir).mockResolvedValue([entry("other", "symlink"), entry("link", "file")]);
		await expect(link.exists()).resolves.toBe(false);
		expect(lstat).not.toHaveBeenCalled();
	});

	it("checks a broken link through its parent and removes only the link path", async () => {
		const link = new Symlink({ path: "/project/broken", directory });
		const broken = entry("broken", "symlink");
		vi.mocked(readDir).mockResolvedValue([broken]);
		vi.mocked(lstat).mockResolvedValue(broken as unknown as Awaited<ReturnType<typeof lstat>>);

		await expect(link.exists()).resolves.toBe(true);
		await link.delete();
		expect(remove).toHaveBeenCalledExactlyOnceWith(link.path);
	});

	it("rejects deletion if the link has been replaced with a regular file", async () => {
		const link = new Symlink({ path: "/project/replaced", directory });
		vi.mocked(lstat).mockResolvedValue(entry("replaced", "file") as unknown as Awaited<ReturnType<typeof lstat>>);

		await expect(link.delete()).rejects.toThrow("does not refer to a symbolic link");
		expect(remove).not.toHaveBeenCalled();
	});
});
