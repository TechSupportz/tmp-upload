import { getMimeType } from "hono/utils/mime";

export function sanitizeFilename(name: string) {
  const clean = name
    .replace(/[\u0000-\u001f\u007f/\\]/g, "_")
    .replace(/^\.+/, "")
    .trim()
    .slice(0, 200);
  return clean || "file";
}

/** For uploads that don't say what they are, such as curl's. */
export function mimeFromName(name: string): string {
  const lower = name.toLowerCase();
  // Hono reads .ts as an MPEG transport stream, and doesn't know .md or .mov.
  if (/\.(ts|md)$/.test(lower)) return "text/plain";
  if (lower.endsWith(".mov")) return "video/quicktime";
  return getMimeType(lower) ?? "application/octet-stream";
}
