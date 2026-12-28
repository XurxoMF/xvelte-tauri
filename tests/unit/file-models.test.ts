import { basename, join } from "@tauri-apps/api/path";
import { exists, lstat, open, readDir, remove, type FileHandle } from "@tauri-apps/plugin-fs";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ArchiveFile, Directory, File, Symlink, TextFile } from "../../src/lib/classes/file-system/index.js";

vi.mock("@tauri-apps/api/path", () => ({ basename: vi.fn(), join: vi.fn() }));
vi.mock("@tauri-apps/plugin-fs", () => ({
	exists: vi.fn(),
	lstat: vi.fn(),
	open: vi.fn(),
	readDir: vi.fn(),
	remove: vi.fn()
}));

const directory = new Directory({ path: "/project", parent: null });
const file = new File({ path: "/project/note", directory });

function entry(name: string, kind: "file" | "directory" | "symlink") {
	return { name, isFile: kind === "file", isDirectory: kind === "directory", isSymlink: kind === "symlink" };
}

beforeEach(() => {
	vi.resetAllMocks();
	vi.mocked(exists).mockResolvedValue(true);
	vi.mocked(join).mockImplementation(async (...paths) => paths.join("/"));
});

describe("file models", () => {
	it("converts a base file to a TextFile with the same path and parent", () => {
		const text = TextFile.from(file);
		expect(text).toBeInstanceOf(TextFile);
		expect(text.path).toBe(file.path);
		expect(text.dir).toBe(directory);
		expect(TextFile.from(text)).toBe(text);
	});

	it("keeps the explicit format of an already specialized archive with no extension", () => {
		const archive = new ArchiveFile({ path: file.path, directory, format: "tar.gz" });
		expect(ArchiveFile.from(archive).format).toBe("tar.gz");
	});

	it("reads only a bounded sample and closes the file", async () => {
		const read = vi.fn(async (buffer: Uint8Array) => {
			buffer.fill(97);
			return buffer.length;
		});
		const close = vi.fn();
		vi.mocked(open).mockResolvedValue({ read, close } as unknown as FileHandle);

		await expect(file.detectKind()).resolves.toBe("text");
		expect(open).toHaveBeenCalledWith(file.path, { read: true });
		expect(read).toHaveBeenCalledTimes(1);
		expect(read.mock.calls[0][0].byteLength).toBe(4096);
		expect(close).toHaveBeenCalledOnce();
	});

	it("preserves I/O errors and closes the sample handle", async () => {
		const cause = new Error("I/O failure");
		const close = vi.fn();
		vi.mocked(open).mockResolvedValue({ read: vi.fn().mockRejectedValue(cause), close } as unknown as FileHandle);
		await expect(file.detectKind()).rejects.toMatchObject({ cause });
		expect(close).toHaveBeenCalledOnce();
	});
});

describe("directory and link models", () => {
	it("classifies only immediate entries and sets their parent to the listed directory", async () => {
		vi.mocked(readDir).mockResolvedValue([entry("src", "directory"), entry("README", "file"), entry("broken", "symlink")]);
		const { files, directories, symlinks } = await directory.getContents();
		expect(readDir).toHaveBeenCalledExactlyOnceWith(directory.path);
		expect(files[0]).toBeInstanceOf(File);
		expect(files[0].dir).toBe(directory);
		expect(directories[0].parent).toBe(directory);
		expect(symlinks[0]).toBeInstanceOf(Symlink);
		expect(symlinks[0].path).toBe("/project/broken");
	});

	it("checks a broken link through its parent and removes only the link path", async () => {
		const link = new Symlink({ path: "/project/broken", directory });
		const broken = entry("broken", "symlink");
		vi.mocked(basename).mockResolvedValue("broken");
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
