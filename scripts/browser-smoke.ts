import { chromium } from "playwright-core";

function serveSpa(build: string) {
	return Bun.serve({
		hostname: "127.0.0.1",
		port: 0,
		async fetch(request) {
			const path = new URL(request.url).pathname;
			if (path.startsWith("/_app/")) {
				const file = Bun.file(`${build}${path}`);
				return (await file.exists()) ? new Response(file) : new Response(null, { status: 404 });
			}
			return new Response(Bun.file(`${build}/index.html`));
		}
	});
}

const consumer = serveSpa("fixtures/consumer/build");
const playground = serveSpa("fixtures/playground/build");

try {
	const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE });
	try {
		const page = await browser.newPage();
		await page.goto(consumer.url.href);
		await page.getByRole("heading", { name: "xvelte-tauri consumer" }).waitFor();
		await page.getByText("Is Tauri: false", { exact: true }).waitFor();
		await page.getByText("Root export: false", { exact: true }).waitFor();

		await page.goto(playground.url.href);
		await page.getByRole("link", { name: "is-tauri", exact: true }).first().click();
		await page.getByRole("heading", { name: "is-tauri", exact: true }).waitFor();
		await page.getByText("Is Tauri: false", { exact: true }).waitFor();
		await page.reload();
		await page.getByRole("heading", { name: "is-tauri", exact: true }).waitFor();
		await page.getByRole("link", { name: "file-system", exact: true }).first().click();
		await page.getByText("Open the desktop playground to run the filesystem example.").waitFor();
	} finally {
		await browser.close();
	}
} finally {
	consumer.stop();
	playground.stop();
}
