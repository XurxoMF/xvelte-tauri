import { afterEach, describe, expect, it, vi } from "vitest";
import { IsTauri } from "../../src/lib/hooks/is-tauri.js";

describe("IsTauri", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("reports web in a browser", () => {
		vi.stubGlobal("window", {});
		expect(new IsTauri().current).toBe("web");
	});

	it("reports Tauri when the webview exposes Tauri IPC", () => {
		vi.stubGlobal("window", {});
		vi.stubGlobal("isTauri", true);
		expect(new IsTauri().current).toBe("tauri");
	});
});
