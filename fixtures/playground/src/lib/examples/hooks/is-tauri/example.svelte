<script lang="ts">
	import { IsTauri } from "$xvelteTauri/hooks/is-tauri.js";

	const runtime = new IsTauri();
</script>

<p>Is Tauri: <code>{runtime.current}</code></p>
