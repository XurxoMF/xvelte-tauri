import { rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const native = resolve("fixtures/playground/src-tauri");
const resultFile = "xvelte-tauri-smoke-result";

function command(args: string[]) {
	const result = Bun.spawnSync(args);
	if (!result.success) throw new Error(`${args.join(" ")} failed: ${result.stderr.toString() || result.stdout.toString()}`);
	return result.stdout.toString().trim();
}

function findBuild(directory: string, pattern: string) {
	const matches = [...new Bun.Glob(pattern).scanSync({ cwd: directory, absolute: true, onlyFiles: true })];
	if (matches.length !== 1) throw new Error(`Expected one build matching ${pattern} in ${directory}, found ${matches.length}.`);
	return matches[0];
}

async function startAndroid() {
	const { identifier } = await Bun.file(resolve(native, "tauri.android.conf.json")).json();
	const apk = findBuild(resolve(native, "gen/android/app/build/outputs/apk"), "**/*-debug.apk");
	const adb = ["adb"];
	if (process.env.ANDROID_SERIAL) adb.push("-s", process.env.ANDROID_SERIAL);
	command([...adb, "install", "-r", apk]);
	command([...adb, "shell", "am", "force-stop", identifier]);
	const runAs = [...adb, "shell", "run-as", identifier];
	const result = `cache/${resultFile}`;
	command([...runAs, "rm", "-f", result]);
	command([...adb, "shell", "am", "start", "-W", "-n", `${identifier}/.MainActivity`]);
	return () => {
		const output = Bun.spawnSync([...runAs, "cat", result]);
		return output.success ? output.stdout.toString().trim() : "";
	};
}

async function startIos() {
	type Device = { udid: string; state: string; deviceTypeIdentifier: string };
	const { devices } = JSON.parse(command(["xcrun", "simctl", "list", "devices", "available", "-j"])) as { devices: Record<string, Device[]> };
	const iphones = Object.values(devices)
		.flat()
		.filter(({ deviceTypeIdentifier }) => deviceTypeIdentifier.startsWith("com.apple.CoreSimulator.SimDeviceType.iPhone-"));
	const iphone = iphones.find(({ state }) => state === "Booted") ?? iphones.at(-1);
	if (!iphone) throw new Error("No available iPhone simulator. Install an iOS runtime in Xcode.");
	const { udid } = iphone;
	if (iphone.state !== "Booted") command(["xcrun", "simctl", "boot", udid]);
	command(["xcrun", "simctl", "bootstatus", udid, "-b"]);

	const build = resolve(native, "gen/apple/build", process.arch === "arm64" ? "arm64-sim" : "x86_64");
	const plist = findBuild(build, "*.app/Info.plist");
	const identifier = command(["/usr/libexec/PlistBuddy", "-c", "Print CFBundleIdentifier", plist]);
	command(["xcrun", "simctl", "install", udid, dirname(plist)]);
	const container = command(["xcrun", "simctl", "get_app_container", udid, identifier, "data"]);
	const result = resolve(container, "Library/Caches", identifier, resultFile);
	await rm(result, { force: true });
	command(["xcrun", "simctl", "launch", "--terminate-running-process", udid, identifier]);
	return async () => {
		const file = Bun.file(result);
		return (await file.exists()) ? (await file.text()).trim() : "";
	};
}

const platform = process.argv[2];
if (platform !== "android" && platform !== "ios") throw new Error("Usage: bun run test:tauri:mobile <android|ios>");
const readResult = await (platform === "android" ? startAndroid() : startIos());
const deadline = Date.now() + 90_000;
while (Date.now() < deadline) {
	const result = await readResult();
	if (result) {
		if (result !== "null") throw new Error(`${platform} smoke test failed: ${result}`);
		console.log(`${platform} webview and plugin IPC smoke test passed.`);
		process.exit(0);
	}
	await Bun.sleep(1000);
}
throw new Error(`The ${platform} webview did not report a smoke test result.`);
