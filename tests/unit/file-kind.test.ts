import { expect, it } from "vitest";

import { classifyFileSample, fileSampleSize, type FileKind } from "../../src/lib/classes/file-system/file-kind.js";

const encode = (text: string) => new TextEncoder().encode(text);

const tarHeader = new Uint8Array(512);
tarHeader.set(encode("ustar"), 257);

it.each<{ path: string; bytes: Uint8Array; kind: FileKind | null }>([
	{ path: "README", bytes: encode("Texto en galego: mañá"), kind: "text" },
	{ path: "notes.zip", bytes: encode("Plain text"), kind: "text" },
	{ path: "photo", bytes: Uint8Array.of(0xff, 0xd8, 0xff), kind: "image" },
	{ path: "clip", bytes: encode("RIFF\0\0\0\0AVI "), kind: "video" },
	{ path: "sound", bytes: encode("fLaC"), kind: "audio" },
	{ path: "backup.txt", bytes: Uint8Array.of(0x1f, 0x8b, 8), kind: "archive" },
	{ path: "empty.zip", bytes: new Uint8Array(), kind: null },
	{ path: "tar", bytes: tarHeader, kind: "archive" },
	{ path: "zip-without-extension", bytes: encode("PK\x05\x06"), kind: "archive" },
	{ path: "png", bytes: Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10), kind: "image" },
	{ path: "gif", bytes: encode("GIF89a"), kind: "image" },
	{ path: "tiff", bytes: encode("II*\0"), kind: "image" },
	{ path: "webp", bytes: encode("RIFF\0\0\0\0WEBP"), kind: "image" },
	{ path: "wave", bytes: encode("RIFF\0\0\0\0WAVE"), kind: "audio" },
	{ path: "aiff", bytes: encode("FORM\0\0\0\0AIFF"), kind: "audio" },
	{ path: "mp3", bytes: encode("ID3\x03"), kind: "audio" },
	{ path: "ogg-audio", bytes: encode("OggS\0OpusHead"), kind: "audio" },
	{ path: "ogg-video.ogg", bytes: encode("OggS\0theora"), kind: "video" },
	{ path: "video.ogv", bytes: encode("OggS\0"), kind: "video" },
	{ path: "avif", bytes: encode("\0\0\0\x18ftypavif"), kind: "image" },
	{ path: "m4a", bytes: encode("\0\0\0\x18ftypM4A "), kind: "audio" },
	{ path: "apple-audio.m4a", bytes: encode("\0\0\0\x18ftypisom"), kind: "audio" },
	{ path: "mp4", bytes: encode("\0\0\0\x18ftypisom"), kind: "video" },
	{ path: "fallback.WEBM", bytes: Uint8Array.of(0x1a, 0x45, 0xdf, 0xa3), kind: "video" },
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
