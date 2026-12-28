<script lang="ts">
	import { categories, pages } from "../lib/examples.js";

	const smokeMode = import.meta.env.VITE_XVELTE_TAURI_SMOKE;
	if (smokeMode === "1" || smokeMode === "mobile") {
		void runNativeSmoke();
	}

	async function runNativeSmoke() {
		const { emit } = await import("@tauri-apps/api/event");
		try {
			const [{ IsTauri }, { runFileSystemExample }] = await Promise.all([
				import("$xvelteTauri/hooks/is-tauri.js"),
				import("../lib/file-system-example.js")
			]);
			if (!new IsTauri().current) throw new Error("Expected to run inside a Tauri webview.");
			await runFileSystemExample({ checkMobilePermissions: smokeMode === "mobile" });
			await emit("xvelte-tauri-smoke-result", null);
		} catch (error) {
			const cause = error instanceof Error ? error.cause : undefined;
			await emit("xvelte-tauri-smoke-result", cause ? `${error} (cause: ${JSON.stringify(cause)})` : String(error));
		}
	}
</script>

<svelte:head>
	<title>xvelte-tauri Playground</title>
</svelte:head>

<h1 class="text-3xl font-semibold tracking-tight sm:text-4xl">xvelte-tauri Playground</h1>
<p class="mt-2 text-muted-foreground">Open an example to try it. Changes to the library appear here when you save.</p>

{#each categories.filter(({ id }) => pages.some((entry) => entry.category === id)) as category (category.id)}
	<section class="mt-8">
		<h2 class="mb-3 text-lg font-semibold">{category.label}</h2>
		<ul class="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
			{#each pages.filter((entry) => entry.category === category.id) as { slug } (slug)}
				<li><a class="block rounded-lg border bg-card px-4 py-2.5 text-sm hover:bg-accent" href="/{category.id}/{slug}">{slug}</a></li>
			{/each}
		</ul>
	</section>
{/each}
