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
		vi.spyOn(file, "ensureExists").mockResolvedValue();
		await file.setPermissions(0o600);
		expect(setPermissions).toHaveBeenCalledWith({ path: file.path, permissions: { kind: "unixMode", mode: 0o600 } });
	});

	it("forwards Windows ACL requests", async () => {
		vi.spyOn(directory, "ensureExists").mockResolvedValue();
		const permissions: PermissionChange = { kind: "windowsAcl", sid: "S-1-5-32-545", rights: ["read"] };
		await directory.setPermissions(permissions);
		expect(setPermissions).toHaveBeenCalledWith({ path: directory.path, permissions });
	});
});
