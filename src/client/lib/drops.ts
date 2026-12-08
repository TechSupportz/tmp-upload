import type { DropView } from "@/shared/drop";
import { api, ApiError, unwrap } from "./api";

/** Drop fetched by the code screen, handed to the drop page so it renders without a second request. */
const prefetched = new Map<string, DropView>();

export async function fetchDrop(code: string): Promise<DropView> {
  const hit = prefetched.get(code);
  if (hit) {
    prefetched.delete(code);
    return hit;
  }
  return unwrap(api.d[":code"].$get({ param: { code } }));
}

export async function checkCode(code: string): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    prefetched.set(code, await unwrap(api.d[":code"].$get({ param: { code } })));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e instanceof ApiError ? e.message : "Something went wrong" };
  }
}
