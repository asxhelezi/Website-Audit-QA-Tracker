// Detects an image's real type from its bytes (magic numbers), ignoring the
// filename/Content-Type the browser sent — those are easy to spoof (SPEC: Discussion attachments).
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];
const GIF87A = [0x47, 0x49, 0x46, 0x38, 0x37, 0x61];
const GIF89A = [0x47, 0x49, 0x46, 0x38, 0x39, 0x61];

function startsWith(bytes: Uint8Array, signature: number[]) {
  if (bytes.length < signature.length) return false;
  return signature.every((b, i) => bytes[i] === b);
}

// WebP container: "RIFF" + 4-byte size + "WEBP"
function isWebp(bytes: Uint8Array) {
  if (bytes.length < 12) return false;
  const tag = (start: number, end: number) => String.fromCharCode(...bytes.slice(start, end));
  return tag(0, 4) === "RIFF" && tag(8, 12) === "WEBP";
}

export type SniffedImageType = "image/png" | "image/jpeg" | "image/webp" | "image/gif";

export function sniffImageType(bytes: Uint8Array): SniffedImageType | null {
  if (startsWith(bytes, PNG)) return "image/png";
  if (startsWith(bytes, JPEG)) return "image/jpeg";
  if (startsWith(bytes, GIF87A) || startsWith(bytes, GIF89A)) return "image/gif";
  if (isWebp(bytes)) return "image/webp";
  return null;
}
