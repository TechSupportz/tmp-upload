import { hc, type ClientResponse } from "hono/client";
import type { AppType } from "../../worker";

export const api = hc<AppType>("/").api;

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Status2xx = 200 | 201 | 204;
/** The body type of the 2xx branch of an RPC response union. */
type Success<R> = R extends ClientResponse<infer T, infer S, infer _F> ? (S extends Status2xx ? T : never) : never;

/** Unwraps a Hono RPC response: returns the 2xx JSON body or throws ApiError with the server's message. */
export async function unwrap<R extends ClientResponse<unknown, number, string>>(p: Promise<R>): Promise<Success<R>> {
  let res: R;
  try {
    res = await p;
  } catch {
    throw new ApiError(0, "Can't reach the server");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    // Validation failures carry a Zod error object, not a message.
    throw new ApiError(res.status, typeof body?.error === "string" ? body.error : "Something went wrong");
  }
  if (res.status === 204) return undefined as Success<R>;
  return (await res.json()) as Success<R>;
}

export const downloadUrl = (code: string, itemId: string, inline = false) =>
  `/api/d/${code}/items/${itemId}${inline ? "?inline=1" : ""}`;

export const dropLink = (code: string) => `${location.origin}/d/${code}`;
