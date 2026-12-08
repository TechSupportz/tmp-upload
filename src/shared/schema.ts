import { z } from "zod";
import { CODE_LENGTH, MAX_TEXT_BYTES, normalizeCode, utf8Bytes } from "./drop";

export const codeSchema = z
  .string()
  .transform(normalizeCode)
  .pipe(z.string().length(CODE_LENGTH));

export const expirySchema = z.enum(["30m", "24h", "1w"]);

export const textSchema = z
  .string()
  .min(1)
  .refine((s) => utf8Bytes(s) <= MAX_TEXT_BYTES, "Text is over 1 MB");

export const createDropSchema = z.object({
  expiry: expirySchema,
  /** Let someone else add items using the code. */
  open: z.boolean().default(false),
  texts: z.array(textSchema).max(50).default([]),
});
