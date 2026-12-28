import { isTauri as isTauriWebview } from "@tauri-apps/api/core";

/** Detects whether the current runtime is a Tauri webview. */
export class IsTauri {
	/** True inside a Tauri webview and false in other environments. */
	readonly current: boolean;

	/** Creates an SSR-safe snapshot of the current runtime. */
	constructor() {
		this.current = typeof window !== "undefined" && isTauriWebview();
	}
}
