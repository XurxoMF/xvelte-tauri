<script lang="ts">
	import { IsTauri } from "$xvelteTauri/hooks/is-tauri.js";
	import { runFileSystemExample } from "../../../file-system-example.js";

	const runtime = new IsTauri();
	let result = $state("");
	let running = $state(false);

	async function run() {
		running = true;
		try {
			result = await runFileSystemExample();
		} catch (error) {
			result = String(error);
		} finally {
			running = false;
		}
	}
</script>

{#if runtime.current === "tauri"}
	<button type="button" class="rounded-md border bg-card px-3 py-1.5 text-sm" disabled={running} onclick={run}>Run filesystem example</button>
	<p class="mt-2 text-sm" role="status">{result}</p>
{:else}
	<p class="text-sm text-muted-foreground">Open the desktop playground to run the filesystem example.</p>
{/if}
