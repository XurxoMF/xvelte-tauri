<script lang="ts">
	import { IsTauri } from "$xvelteTauri/hooks/is-tauri.js";

	const runtime = new IsTauri();
</script>

<p>Runtime: <code>{runtime.current}</code></p>
