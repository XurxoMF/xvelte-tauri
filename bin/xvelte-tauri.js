#!/usr/bin/env node
/** Entry point for the installed CLI that activates agent skill references. */
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

function help() {
	console.log(`Usage: xvelte-tauri <command>

  skill install [codex|claude|both]
`);
}

// Register a small per-agent reference that follows the version installed in the app.
function installSkill(agent = "both") {
	if (!["codex", "claude", "both"].includes(agent)) throw new Error("Choose codex, claude or both.");
	const root = process.cwd();
	const packageSkill = resolve(root, "node_modules/@xurxomf/xvelte-tauri/skills/xvelte-tauri/SKILL.md");
	if (!existsSync(packageSkill)) throw new Error("Install @xurxomf/xvelte-tauri in the application before activating its skill.");
	const marker = "<!-- xvelte-tauri-npm-skill-reference -->";
	const folders = agent === "both" ? [".agents", ".claude"] : [agent === "codex" ? ".agents" : ".claude"];
	for (const folder of folders) {
		const directory = join(root, folder, "skills", "xvelte-tauri");
		const target = join(directory, "SKILL.md");
		// The marker identifies an existing reference this CLI can safely refresh.
		if (existsSync(target) && !readFileSync(target, "utf8").includes(marker)) {
			console.error(`Existing skill at ${target}; move it out of the way before activating the npm reference.`);
			process.exitCode = 1;
			continue;
		}
		mkdirSync(directory, { recursive: true });
		// Use a relative Markdown link with forward slashes so the reference works across platforms.
		const link = relative(directory, packageSkill).replaceAll("\\", "/");
		writeFileSync(
			target,
			`---\nname: xvelte-tauri\ndescription: Use the installed xvelte-tauri npm package in SvelteKit apps that run in Tauri.\n---\n\n${marker}\n\nRead [the installed xvelte-tauri skill](${link}) and follow its instructions. Resolve its references relative to the installed skill directory. It always tracks the installed package version.\n`
		);
		console.log(`Activated xvelte-tauri skill at ${target}`);
	}
}

// Dispatch the command and report failures as a message with a nonzero exit status.
const [command, ...args] = process.argv.slice(2);
try {
	if (!command || command === "--help" || command === "-h" || args.includes("--help")) help();
	else if (command === "skill" && args[0] === "install" && args.length <= 2) installSkill(args[1]);
	else {
		help();
		process.exitCode = 1;
	}
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
}
