import { posix } from "node:path";
import { mkdir, remove } from "@tauri-apps/plugin-fs";
import { createArchive, extractArchive, listArchive, type ArchiveEntry } from "@xurxomf/tauri-plugin-xvelte";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ArchiveFile, Directory, File } from "../../src/lib/index.js";

vi.mock("@tauri-apps/api/path", () => ({
	dirname: async (path: string) => posix.dirname(path),
	isAbsolute: async (path: string) => posix.isAbsolute(path),
	join: async (...paths: string[]) => posix.join(...paths)
}));
vi.mock("@tauri-apps/plugin-fs", () => ({ mkdir: vi.fn(), remove: vi.fn() }));
vi.mock("@xurxomf/tauri-plugin-xvelte", () => ({
	createArchive: vi.fn(),
	extractArchive: vi.fn(),
	listArchive: vi.fn()
}));

const directory = new Directory({ path: "/project", parent: null });
const entries: ArchiveEntry[] = [{ path: "docs/note.txt", kind: "file", size: 12, compressedSize: null }];
const payload: ArchiveEntry = { path: "different-name.tar", kind: "file", size: 512, compressedSize: null };

function createdWorkspace(): string {
	expect(mkdir).toHaveBeenCalledOnce();
	const [path, options] = vi.mocked(mkdir).mock.calls[0];
	expect(path).toMatch(/^\/project\/\.xvelte-tauri-archive-(\d+-){3}\d+$/);
	expect(options).toEqual({ mode: 0o700 });
	return String(path);
}

beforeEach(() => {
	vi.resetAllMocks();
});

describe("ArchiveFile", () => {
	it.each([
		["backup.ZIP", "zip"],
		["backup.tar", "tar"],
		["backup.gz", "gz"],
		["backup.TaR.Gz", "tar.gz"],
		["backup.tgz", "tar.gz"],
		["backup.unknown", undefined]
	])("infers the format of %s as %s", (name, format) => {
		expect(new ArchiveFile({ path: `/project/${name}`, directory }).format).toBe(format);
	});

	it("keeps an explicit format when adapting an existing archive", () => {
		const archive = new ArchiveFile({ path: "/project/backup.zip", directory, format: "tar" });

		expect(ArchiveFile.from(archive)).toBe(archive);
		expect(archive.format).toBe("tar");
	});

	it("packs explicit ZIP sources without creating a workspace", async () => {
		const sources = [{ path: "/project/note.txt", entryPath: "docs/note.txt" }];
		const archive = await ArchiveFile.pack("/project/backup.bin", "zip", sources);

		expect(archive).toBeInstanceOf(ArchiveFile);
		expect(archive.format).toBe("zip");
		expect(archive.dir.path).toBe("/project");
		expect(createArchive).toHaveBeenCalledExactlyOnceWith({ path: archive.path, format: "zip", sources });
		expect(mkdir).not.toHaveBeenCalled();
	});

	it("packs a TAR before wrapping it in GZIP and cleans up the workspace", async () => {
		const sources = [{ path: "/project/docs" }];
		const archive = await ArchiveFile.pack("/project/backup.tgz", "tar.gz", sources);
		const workspace = createdWorkspace();
		const tar = `${workspace}/archive.tar`;

		expect(createArchive).toHaveBeenCalledTimes(2);
		expect(createArchive).toHaveBeenNthCalledWith(1, { path: tar, format: "tar", sources });
		expect(createArchive).toHaveBeenNthCalledWith(2, { path: archive.path, format: "gz", sources: [{ path: tar }] });
		expect(remove).toHaveBeenCalledExactlyOnceWith(workspace, { recursive: true });
		expect(remove).toHaveBeenCalledAfter(vi.mocked(createArchive));
	});

	it("cleans up the TAR workspace when GZIP creation fails", async () => {
		const cause = new Error("Cannot write archive");
		vi.mocked(createArchive).mockResolvedValueOnce(undefined).mockRejectedValueOnce(cause);

		await expect(ArchiveFile.pack("/project/backup.tgz", "tar.gz", [{ path: "/project/docs" }])).rejects.toBe(cause);
		expect(remove).toHaveBeenCalledExactlyOnceWith(createdWorkspace(), { recursive: true });
	});

	it("lists entries using the inferred format and allows an operation-level override", async () => {
		const archive = await ArchiveFile.create("/project/backup.zip");
		vi.mocked(listArchive).mockResolvedValue(entries);

		await expect(archive.list()).resolves.toEqual(entries);
		await expect(archive.list("tar")).resolves.toEqual(entries);
		expect(listArchive).toHaveBeenNthCalledWith(1, { path: archive.path, format: "zip" });
		expect(listArchive).toHaveBeenNthCalledWith(2, { path: archive.path, format: "tar" });
	});

	it("requires an explicit format for an unknown extension and forwards selected entries", async () => {
		const archive = new ArchiveFile({ path: "/project/backup.bin", directory });
		const destination = "/project/unpacked";

		await expect(archive.list()).rejects.toThrow('Specify the archive format for "/project/backup.bin".');
		expect(listArchive).not.toHaveBeenCalled();
		const extracted = await archive.extract(destination, { format: "zip", entries: ["docs/note.txt"] });
		expect(extracted).toBeInstanceOf(Directory);
		expect(extracted.path).toBe(destination);
		expect(extracted.parent?.path).toBe(directory.path);
		expect(extractArchive).toHaveBeenCalledExactlyOnceWith({
			path: archive.path,
			format: "zip",
			destination,
			entries: ["docs/note.txt"]
		});
	});

	it("lists the TAR payload at the path reported by GZIP metadata", async () => {
		const archive = new ArchiveFile({ path: "/project/backup.tgz", directory });
		vi.mocked(listArchive).mockResolvedValueOnce([payload]).mockResolvedValueOnce(entries);

		await expect(archive.list()).resolves.toEqual(entries);
		const workspace = createdWorkspace();
		const destination = `${workspace}/payload`;
		expect(listArchive).toHaveBeenNthCalledWith(1, { path: archive.path, format: "gz" });
		expect(extractArchive).toHaveBeenCalledExactlyOnceWith({ path: archive.path, format: "gz", destination });
		expect(listArchive).toHaveBeenNthCalledWith(2, { path: `${destination}/${payload.path}`, format: "tar" });
		expect(remove).toHaveBeenCalledExactlyOnceWith(workspace, { recursive: true });
	});

	it("extracts all entries from a TAR payload when options are omitted", async () => {
		const archive = new ArchiveFile({ path: "/project/backup.tgz", directory });
		const destination = "/project/unpacked";
		vi.mocked(listArchive).mockResolvedValue([payload]);

		await expect(archive.extract(destination)).resolves.toMatchObject({ path: destination });
		const workspace = createdWorkspace();
		expect(extractArchive).toHaveBeenCalledTimes(2);
		expect(extractArchive).toHaveBeenNthCalledWith(1, { path: archive.path, format: "gz", destination: `${workspace}/payload` });
		expect(extractArchive).toHaveBeenNthCalledWith(2, {
			path: `${workspace}/payload/${payload.path}`,
			format: "tar",
			destination,
			entries: undefined
		});
		expect(remove).toHaveBeenCalledExactlyOnceWith(workspace, { recursive: true });
	});

	it.each([
		{ description: "no entry", entries: [] },
		{ description: "a directory entry", entries: [{ ...payload, kind: "directory" }] }
	] satisfies { description: string; entries: ArchiveEntry[] }[])("rejects a GZIP with $description and cleans up", async ({ entries }) => {
		const archive = new ArchiveFile({ path: "/project/backup.tgz", directory });
		vi.mocked(listArchive).mockResolvedValue(entries);

		await expect(archive.list()).rejects.toThrow('No TAR payload found in "/project/backup.tgz".');
		expect(extractArchive).not.toHaveBeenCalled();
		expect(remove).toHaveBeenCalledExactlyOnceWith(createdWorkspace(), { recursive: true });
	});

	it("rejects a relative workspace parent before any native archive operation", async () => {
		const parent = new Directory({ path: "project", parent: null });
		const archive = new ArchiveFile({ path: "project/backup.tgz", directory: parent });

		await expect(archive.list()).rejects.toThrow("The archive workspace requires an absolute parent path.");
		expect(mkdir).not.toHaveBeenCalled();
		expect(listArchive).not.toHaveBeenCalled();
	});
});

describe("compression shortcuts", () => {
	it("compresses a file with GZIP by default", async () => {
		const file = new File({ path: "/project/note.txt", directory });
		const archive = await file.compress("/project/note.gz");

		expect(archive.format).toBe("gz");
		expect(createArchive).toHaveBeenCalledExactlyOnceWith({ path: archive.path, format: "gz", sources: [{ path: file.path }] });
	});

	it("passes the directory as the source for a TAR archive", async () => {
		const archive = await directory.compress("/backup.tar", "tar");

		expect(archive.format).toBe("tar");
		expect(createArchive).toHaveBeenCalledExactlyOnceWith({ path: archive.path, format: "tar", sources: [{ path: directory.path }] });
	});
});
