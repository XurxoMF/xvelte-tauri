import { afterEach, describe, expect, it, vi } from "vitest";
import { IsTauri } from "../../src/lib/hooks/is-tauri.js";

describe("IsTauri", () => {
	afterEach(() => vi.unstubAllGlobals());

	it("returns false without a window", () => {
		vi.stubGlobal("window", undefined);
		expect(new IsTauri().current).toBe(false);
	});

	it("returns false in a regular browser", () => {
		vi.stubGlobal("window", {});
		expect(new IsTauri().current).toBe(false);
	});

	it("returns true in a Tauri webview", () => {
		vi.stubGlobal("window", {});
		vi.stubGlobal("isTauri", true);
		expect(new IsTauri().current).toBe(true);
	});
});
