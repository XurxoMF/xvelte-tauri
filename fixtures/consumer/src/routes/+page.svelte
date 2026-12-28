<script lang="ts">
	import { Directory, File, TextFile } from "@xurxomf/xvelte-tauri/classes/file-system";
	import { IsTauri } from "@xurxomf/xvelte-tauri/hooks/is-tauri";
	import { IsTauri as RootIsTauri } from "@xurxomf/xvelte-tauri";

	const runtime = new IsTauri();
	const directory = new Directory({ path: "example", parent: null });
	const file = TextFile.from(new File({ path: "example/note.txt", directory }));
</script>

<h1>xvelte-tauri consumer</h1>
<p>Is Tauri: {runtime.current}</p>
<p>{file.path} ({file.dir.path})</p>
<p>Root export: {new RootIsTauri().current}</p>
