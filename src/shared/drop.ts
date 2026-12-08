/** Crockford base32, without I, L, O, U. */
export const CODE_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
export const CODE_LENGTH = 6;

/** Uppercase, map look-alikes (I/L→1, O→0), drop anything outside the alphabet. */
export function normalizeCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[IL]/g, "1")
    .replace(/O/g, "0")
    .split("")
    .filter((c) => CODE_ALPHABET.includes(c))
    .join("");
}

export const EXPIRY_PRESETS = {
  "30m": 30 * 60_000,
  "24h": 24 * 60 * 60_000,
  "1w": 7 * 24 * 60 * 60_000,
} as const;
export type ExpiryPreset = keyof typeof EXPIRY_PRESETS;

/** How long an Open drop accepts items. */
export const OPEN_WINDOW_MS = 15 * 60_000;
export const MAX_FILE_BYTES = 100 * 1024 * 1024 - 64 * 1024;
/** D1 rows cap at 2 MB, so text is limited by UTF-8 bytes, not characters. */
export const MAX_TEXT_BYTES = 1_000_000;
export const utf8Bytes = (s: string) => new TextEncoder().encode(s).byteLength;

export type ItemKind = "file" | "text";

export interface ItemView {
  id: string;
  kind: ItemKind;
  filename: string | null;
  mimeType: string | null;
  size: number;
  content: string | null;
  createdAt: number;
}

export interface DropView {
  id: string;
  code: string;
  createdAt: number;
  expiresAt: number;
  /** Set while the drop is an Open drop; null once sealed. */
  openUntil: number | null;
  items: ItemView[];
}

/** MIME types safe to render inline (sandboxed). Everything else is attachment-only. */
export function isInlineSafe(mime: string | null): boolean {
  if (!mime) return false;
  return (
    /^image\/(png|jpeg|gif|webp|avif)$/.test(mime) ||
    /^(video|audio)\//.test(mime) ||
    mime === "application/pdf"
  );
}
