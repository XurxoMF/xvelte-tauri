/** A broad content category used to choose how to open a file. */
export type FileKind = "text" | "image" | "audio" | "video" | "archive";

export const fileSampleSize = 4096;

const extensions = new Map<string, FileKind>([
	["avif", "image"],
	["bmp", "image"],
	["gif", "image"],
	["heic", "image"],
	["jpeg", "image"],
	["jpg", "image"],
	["png", "image"],
	["tif", "image"],
	["tiff", "image"],
	["webp", "image"],
	["aac", "audio"],
	["aif", "audio"],
	["aiff", "audio"],
	["flac", "audio"],
	["m4a", "audio"],
	["mp3", "audio"],
	["oga", "audio"],
	["ogg", "audio"],
	["opus", "audio"],
	["wav", "audio"],
	["avi", "video"],
	["m4v", "video"],
	["mkv", "video"],
	["mov", "video"],
	["mp4", "video"],
	["ogv", "video"],
	["webm", "video"],
	["gz", "archive"],
	["tar", "archive"],
	["tgz", "archive"],
	["zip", "archive"]
]);

function matches(bytes: Uint8Array, header: readonly number[]) {
	return header.every((byte, index) => bytes[index] === byte);
}

function ascii(bytes: Uint8Array, offset: number, length: number) {
	return String.fromCharCode(...bytes.subarray(offset, offset + length));
}

function sniff(bytes: Uint8Array, hint: FileKind | undefined): FileKind | null {
	const head = ascii(bytes, 0, 4);
	const form = ascii(bytes, 8, 4);
	if (matches(bytes, [0x1f, 0x8b, 8]) || ["PK\x03\x04", "PK\x05\x06", "PK\x07\x08"].includes(head) || ascii(bytes, 257, 5) === "ustar") {
		return "archive";
	}
	if (
		matches(bytes, [0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]) ||
		matches(bytes, [0xff, 0xd8, 0xff]) ||
		["GIF87a", "GIF89a"].includes(ascii(bytes, 0, 6)) ||
		["II*\0", "MM\0*"].includes(head) ||
		(head === "RIFF" && form === "WEBP")
	)
		return "image";
	if (head === "fLaC" || head.startsWith("ID3") || (head === "RIFF" && form === "WAVE") || (head === "FORM" && ["AIFF", "AIFC"].includes(form))) {
		return "audio";
	}
	if (head === "RIFF" && form === "AVI ") return "video";
	if (head === "OggS") return ascii(bytes, 0, bytes.length).includes("theora") || hint === "video" ? "video" : "audio";
	if (ascii(bytes, 4, 4) === "ftyp") {
		if (["avif", "avis", "heic", "heix", "mif1"].includes(form)) return "image";
		if (["M4A ", "M4B "].includes(form) || hint === "audio") return "audio";
		return "video";
	}
	return null;
}

function isText(bytes: Uint8Array) {
	if (bytes.some((byte) => (byte < 32 && ![9, 10, 12, 13].includes(byte)) || byte === 127)) return false;
	try {
		return new TextDecoder("utf-8", { fatal: true }).decode(bytes, { stream: bytes.length === fileSampleSize }).length > 0;
	} catch {
		return false;
	}
}

export function classifyFileSample(bytes: Uint8Array, path: string): FileKind | null {
	if (!bytes.length) return null;
	const extension = /\.([a-z0-9]+)$/i.exec(path)?.[1]?.toLowerCase();
	const hint = extension ? extensions.get(extension) : undefined;
	return sniff(bytes, hint) ?? (isText(bytes) ? "text" : (hint ?? null));
}
