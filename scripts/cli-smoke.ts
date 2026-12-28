import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const installed = resolve("fixtures/consumer/node_modules/@xurxomf/xvelte-tauri");
const cwd = await mkdtemp(join(tmpdir(), "xvelte-tauri-cli-"));
try {
	const scope = join(cwd, "node_modules", "@xurxomf");
	await mkdir(scope, { recursive: true });
	await symlink(installed, join(scope, "xvelte-tauri"), "junction");
	const cli = Bun.spawn([process.execPath, join(installed, "bin", "xvelte-tauri.js"), "skill", "install", "codex"], { cwd, stdout: "inherit" });
	assert.equal(await cli.exited, 0);
	const skill = await Bun.file(join(cwd, ".agents/skills/xvelte-tauri/SKILL.md")).text();
	assert.match(skill, /node_modules\/@xurxomf\/xvelte-tauri\/skills\/xvelte-tauri\/SKILL\.md/);
} finally {
	await rm(cwd, { force: true, recursive: true });
}
