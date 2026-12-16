import { zValidator } from "@hono/zod-validator";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { EXPIRY_PRESETS, isInlineSafe, MAX_FILE_BYTES, OPEN_WINDOW_MS } from "../shared/drop";
import { codeSchema, createDropSchema, textSchema } from "../shared/schema";
import { requireOwner } from "./access";
import { mimeFromName, sanitizeFilename } from "./files";
import { handleMcp } from "./mcp";
import { isOpen, Store } from "./store";

type App = { Bindings: Env; Variables: { store: Store } };

const err = (c: Context, status: 400 | 404 | 409 | 413 | 429, error: string) => c.json({ error }, status);

/** Reads the raw-body file upload headers and enforces the size cap. */
function fileFromRequest(c: Context) {
  const size = Number(c.req.header("content-length"));
  // The app sends a header; `curl -T file …/files/` puts the name in the path.
  const name = sanitizeFilename(decodeURIComponent(c.req.header("x-filename") ?? "") || (c.req.param("filename") ?? ""));
  const type = c.req.header("content-type") || mimeFromName(name);
  const body = c.req.raw.body;
  if (!Number.isInteger(size) || size < 0) return { error: "Missing file size" as const };
  if (size > MAX_FILE_BYTES) return { error: "File is over 100 MB" as const };
  return { file: { name, type, size, body: body ?? new Blob([]).stream() } };
}

const notFound = (r: { success: boolean }, c: Context) => {
  if (!r.success) return err(c, 404, "No drop with that code");
};
const codeParam = zValidator("param", z.object({ code: codeSchema }), notFound);
const itemParam = zValidator("param", z.object({ code: codeSchema, itemId: z.string() }), notFound);

// ---------- public (recipient) ----------

const publicApi = new Hono<App>()
  .use(async (c, next) => {
    c.header("Cache-Control", "no-store");
    // Item downloads need the code *and* a random item UUID, so they can't be used to guess codes.
    // Leaving them out keeps a drop full of photos (one thumbnail request each) under the limit.
    const isDownload = c.req.method === "GET" && c.req.path.includes("/items/");
    if (!isDownload) {
      const ip = c.req.header("cf-connecting-ip") ?? "local";
      const { success } = await c.env.PUBLIC_LIMITER.limit({ key: ip });
      if (!success) return err(c, 429, "Too many attempts. Wait a minute.");
    }
    return next();
  })
  .get("/:code", codeParam, async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    if (!drop) return err(c, 404, "No drop with that code");
    return c.json(await store.view(drop), 200);
  })
  .get("/:code/items/:itemId", itemParam, async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    const item = drop && (await store.item(drop.id, c.req.valid("param").itemId));
    if (!item || item.kind !== "file" || !item.r2_key) return err(c, 404, "Not found");
    // Honour Range so video/audio previews play and seek (iOS Safari requires it).
    const obj = await c.env.BUCKET.get(item.r2_key, { range: c.req.raw.headers });
    if (!obj) return err(c, 404, "Not found");

    const inline = c.req.query("inline") === "1" && isInlineSafe(item.mime_type);
    const filename = item.filename ?? "file";
    const headers = new Headers({
      "Content-Type": item.mime_type ?? "application/octet-stream",
      "Accept-Ranges": "bytes",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'; img-src 'self'; media-src 'self'",
      "Cache-Control": "no-store",
    });
    const r = obj.range as { offset?: number; length?: number; suffix?: number } | undefined;
    if (r && c.req.header("range")) {
      const len = r.suffix !== undefined ? Math.min(r.suffix, obj.size) : (r.length ?? obj.size - (r.offset ?? 0));
      const start = r.suffix !== undefined ? obj.size - len : (r.offset ?? 0);
      headers.set("Content-Range", `bytes ${start}-${start + len - 1}/${obj.size}`);
      headers.set("Content-Length", String(len));
      return new Response(obj.body, { status: 206, headers });
    }
    headers.set("Content-Length", String(obj.size));
    return new Response(obj.body, { headers });
  })
  // ----- Open drop: anyone with the code can add/remove items until it seals -----
  .post("/:code/texts", codeParam, zValidator("json", z.object({ content: textSchema })), async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    if (!drop) return err(c, 404, "No drop with that code");
    if (!isOpen(drop)) return err(c, 409, "This drop is closed");
    return c.json(await store.addText(drop.id, c.req.valid("json").content), 201);
  })
  .put("/:code/files/:filename?", codeParam, async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    if (!drop) return err(c, 404, "No drop with that code");
    if (!isOpen(drop)) return err(c, 409, "This drop is closed");
    const f = fileFromRequest(c);
    if ("error" in f) return err(c, 413, f.error!);
    return c.json(await store.addFile(drop.id, f.file), 201);
  })
  .delete("/:code/items/:itemId", itemParam, async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    if (!drop) return err(c, 404, "No drop with that code");
    if (!isOpen(drop)) return err(c, 409, "This drop is closed");
    if (!(await store.deleteItem(drop.id, c.req.valid("param").itemId))) return err(c, 404, "Not found");
    return c.body(null, 204);
  })
  .post("/:code/seal", codeParam, async (c) => {
    const store = c.get("store");
    const drop = await store.dropByCode(c.req.valid("param").code);
    if (!drop) return err(c, 404, "No drop with that code");
    if (isOpen(drop)) await store.seal(drop.id);
    return c.body(null, 204);
  });

// ---------- owner ----------

const adminApi = new Hono<App>()
  .use(requireOwner("ACCESS_AUD"))
  .use(async (c, next) => {
    c.header("Cache-Control", "no-store");
    return next();
  })
  .get("/drops", async (c) => c.json(await c.get("store").listLive(), 200))
  .post("/drops", zValidator("json", createDropSchema), async (c) => {
    const store = c.get("store");
    const { expiry, open, texts } = c.req.valid("json");
    const now = Date.now();
    const expiresAt = now + EXPIRY_PRESETS[expiry];
    // Every drop starts open so its files can be PUT; the owner seals it right after
    // unless it is meant to stay open for someone else.
    const drop = await store.createDrop({ expiresAt, openUntil: Math.min(now + OPEN_WINDOW_MS, expiresAt) });
    await store.addTexts(drop.id, texts);
    return c.json({ ...(await store.view(drop)), keepOpen: open }, 201);
  })
  .put("/drops/:id/files", async (c) => {
    const store = c.get("store");
    const drop = await store.dropById(c.req.param("id"));
    if (!drop) return err(c, 404, "Not found");
    if (!isOpen(drop)) return err(c, 409, "This drop is closed");
    const f = fileFromRequest(c);
    if ("error" in f) return err(c, 413, f.error!);
    return c.json(await store.addFile(drop.id, f.file), 201);
  })
  .post("/drops/:id/seal", async (c) => {
    await c.get("store").seal(c.req.param("id"));
    return c.body(null, 204);
  })
  .delete("/drops/:id", async (c) => {
    await c.get("store").deleteDrop(c.req.param("id"));
    return c.body(null, 204);
  });

const app = new Hono<App>()
  .basePath("/api")
  .use(async (c, next) => {
    // Local only (.dev.vars): slow JSON reads so loading states can be seen. Never set in production.
    const delay = Number((c.env as { DEV_DELAY_MS?: string }).DEV_DELAY_MS);
    if (delay > 0 && c.req.method === "GET" && !c.req.path.includes("/items/")) await new Promise((r) => setTimeout(r, delay));
    c.set("store", new Store(c.env.DB, c.env.BUCKET));
    return next();
  })
  .route("/d", publicApi)
  .route("/admin", adminApi);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((e, c) => {
  console.error(e);
  return c.json({ error: "Something went wrong" }, 500);
});

export type AppType = typeof app;

// Served at tmp-mcp.tnitish.com, which has its own Access application with managed OAuth.
const root = new Hono<App>()
  .all("/mcp", requireOwner("ACCESS_MCP_AUD"), (c) => handleMcp(c.req.raw, c.env))
  .route("/", app);

export default {
  fetch: root.fetch,
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      new Store(env.DB, env.BUCKET).purgeExpired().then((n) => console.log(`purged ${n} expired drops`)),
    );
  },
} satisfies ExportedHandler<Env>;
