import { afterEach, describe, expect, it, vi } from "vitest";
import { setPermissions, type PermissionChange } from "@xurxomf/tauri-plugin-xvelte";
import { Directory, File } from "../../src/lib/classes/file-system/index.js";

vi.mock("@xurxomf/tauri-plugin-xvelte", () => ({ setPermissions: vi.fn() }));

describe("filesystem permissions", () => {
	const directory = new Directory({ path: "/example", parent: null });
	const file = new File({ path: "/example/note.txt", directory });

	afterEach(() => {
		vi.restoreAllMocks();
		vi.clearAllMocks();
	});

	it("translates numeric modes into the published plugin request", async () => {
		const ensure = vi.spyOn(file, "ensureExists").mockResolvedValue();
		await file.setPermissions(0o600);
		expect(setPermissions).toHaveBeenCalledWith({ path: file.path, permissions: { kind: "unixMode", mode: 0o600 } });
		expect(setPermissions).toHaveBeenCalledAfter(ensure);
	});

	it("forwards Windows ACL requests", async () => {
		vi.spyOn(directory, "ensureExists").mockResolvedValue();
		const permissions: PermissionChange = { kind: "windowsAcl", sid: "S-1-5-32-545", rights: ["read"] };
		await directory.setPermissions(permissions);
		expect(setPermissions).toHaveBeenCalledWith({ path: directory.path, permissions });
	});

	it("skips the native command if the file cannot be ensured", async () => {
		const cause = new Error("Cannot create file");
		vi.spyOn(file, "ensureExists").mockRejectedValue(cause);

		await expect(file.setPermissions(0o600)).rejects.toMatchObject({
			message: `Failed to set permissions for file "${file.path}".`,
			cause
		});
		expect(setPermissions).not.toHaveBeenCalled();
	});

	it("preserves errors returned by the native permissions command", async () => {
		const cause = new Error("Permission denied");
		vi.spyOn(directory, "ensureExists").mockResolvedValue();
		vi.mocked(setPermissions).mockRejectedValueOnce(cause);

		await expect(directory.setPermissions(0o700)).rejects.toMatchObject({
			message: `Failed to set permissions for directory "${directory.path}".`,
			cause
		});
		expect(setPermissions).toHaveBeenCalledExactlyOnceWith({
			path: directory.path,
			permissions: { kind: "unixMode", mode: 0o700 }
		});
	});
});
