import { expect, it } from "vitest";

import { classifyFileSample, fileSampleSize, type FileKind } from "../../src/lib/classes/file-system/file-kind.js";

const encode = (text: string) => new TextEncoder().encode(text);

it.each<{ path: string; bytes: Uint8Array; kind: FileKind | null }>([
	{ path: "README", bytes: encode("Texto en galego: mañá"), kind: "text" },
	{ path: "notes.zip", bytes: encode("Plain text"), kind: "text" },
	{ path: "photo", bytes: Uint8Array.of(0xff, 0xd8, 0xff), kind: "image" },
	{ path: "clip", bytes: encode("RIFF\0\0\0\0AVI "), kind: "video" },
	{ path: "sound", bytes: encode("fLaC"), kind: "audio" },
	{ path: "backup.txt", bytes: Uint8Array.of(0x1f, 0x8b, 8), kind: "archive" },
	{ path: "empty", bytes: new Uint8Array(), kind: null },
	{ path: "data", bytes: Uint8Array.of(0, 0xff), kind: null },
	{ path: "truncated", bytes: Uint8Array.of(97, 0xc3), kind: null }
])("classifies $path as $kind", ({ path, bytes, kind }) => {
	expect(classifyFileSample(bytes, path)).toBe(kind);
});

it("accepts a UTF-8 sample that ends in the middle of a character at its size limit", () => {
	const sample = new Uint8Array(fileSampleSize).fill(97);
	sample[sample.length - 1] = 0xc3;
	expect(classifyFileSample(sample, "README")).toBe("text");
});
