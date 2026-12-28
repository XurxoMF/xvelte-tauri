import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { fileURLToPath } from "node:url";
import { defineConfig, searchForWorkspaceRoot } from "vite";

const host = process.env.TAURI_DEV_HOST;
const repository = fileURLToPath(new URL("../../", import.meta.url));

export default defineConfig({
	cacheDir: ".svelte-kit/vite",
	optimizeDeps: { entries: ["src/routes/**/*.{svelte,ts}", "src/lib/examples/**/*.svelte"] },
	plugins: [tailwindcss(), sveltekit({ adapter: adapter({ fallback: "index.html" }), paths: { relative: false } })],
	resolve: { alias: { $xvelteTauri: fileURLToPath(new URL("../../src/lib", import.meta.url)) } },
	server: {
		host,
		hmr: host ? { host, port: 1421 } : undefined,
		port: 1420,
		strictPort: true,
		fs: { allow: [searchForWorkspaceRoot(repository), repository] },
		watch: { ignored: ["**/src-tauri/**"] }
	}
});
