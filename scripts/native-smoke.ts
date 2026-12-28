import { resolve } from "node:path";

const playground = resolve("fixtures/playground");
const target = resolve(process.env.CARGO_TARGET_DIR ?? "fixtures/playground/src-tauri/target");
const executable = resolve(target, "debug", process.platform === "win32" ? "xvelte-tauri-playground.exe" : "xvelte-tauri-playground");

const build = Bun.spawn(["bun", "run", "tauri", "build", "--debug", "--no-bundle", "--", "--locked"], {
	cwd: playground,
	env: { ...process.env, CARGO_TARGET_DIR: target, VITE_XVELTE_TAURI_SMOKE: "1" },
	stdout: "inherit",
	stderr: "inherit"
});
if ((await build.exited) !== 0) throw new Error("Could not build the desktop playground.");

const signal = AbortSignal.timeout(90_000);
const app = Bun.spawn([executable], {
	env: { ...process.env, XVELTE_TAURI_SMOKE: "1" },
	signal,
	stdout: "inherit",
	stderr: "inherit"
});
const status = await app.exited;
if (signal.aborted) throw new Error("The desktop webview did not report a smoke test result.");
if (status !== 0) throw new Error(`The desktop smoke test exited with status ${status}.`);
console.log("Desktop webview and plugin IPC smoke test passed.");
