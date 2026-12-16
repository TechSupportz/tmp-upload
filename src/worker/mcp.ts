import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import { EXPIRY_PRESETS, OPEN_WINDOW_MS } from "../shared/drop";
import { createDropSchema } from "../shared/schema";
import { mimeFromName, sanitizeFilename } from "./files";
import { Store } from "./store";

const inputSchema = z.object({
  texts: createDropSchema.shape.texts.describe("Text snippets or URLs, each shown as its own copyable item"),
  files: z
    .array(z.object({ name: z.string().min(1).describe("Filename with extension"), content: z.string() }))
    .max(20)
    .default([])
    .describe("Small text files (Markdown, CSV, HTML, code) given by content. For anything on disk or binary, use acceptUploads"),
  acceptUploads: z
    .boolean()
    .default(false)
    .describe("Keep the drop open for 15 minutes and return shell commands that upload files from disk, up to 100 MB each"),
  expiry: createDropSchema.shape.expiry.default("24h").describe("How long the drop lives. It can't be extended"),
});

async function createDrop(env: Env, { texts, files, acceptUploads, expiry }: z.infer<typeof inputSchema>) {
  if (!texts.length && !files.length && !acceptUploads) throw new Error("Give some texts or files, or set acceptUploads");

  const store = new Store(env.DB, env.BUCKET);
  const now = Date.now();
  const expiresAt = now + EXPIRY_PRESETS[expiry];
  const drop = await store.createDrop({ expiresAt, openUntil: acceptUploads ? now + OPEN_WINDOW_MS : null });
  try {
    await store.addTexts(drop.id, texts);
    for (const f of files) {
      const blob = new Blob([f.content]);
      const name = sanitizeFilename(f.name);
      await store.addFile(drop.id, { name, type: mimeFromName(name), size: blob.size, body: blob.stream() });
    }
  } catch (e) {
    console.error(e);
    // The agent never learns this drop's code, so don't leave half of it behind.
    await store.deleteDrop(drop.id).catch(() => {});
    throw new Error("Could not save the drop");
  }

  const api = `${env.PUBLIC_URL}/api/d/${drop.code}`;
  return {
    code: drop.code,
    link: `${env.PUBLIC_URL}/d/${drop.code}`,
    expiresAt: new Date(expiresAt).toISOString(),
    ...(acceptUploads && {
      next: {
        // curl appends the local filename to a URL that ends in a slash.
        upload: `curl -fsS -T '/path/to/file' ${api}/files/`,
        finish: `curl -fsS -X POST ${api}/seal`,
        note: "Run upload once per file, then finish. The link shows an upload page until finish runs or 15 minutes pass.",
      },
    }),
  };
}

/** Stateless: every request gets its own server, so no Durable Object or session is needed. */
export function handleMcp(request: Request, env: Env): Promise<Response> {
  return createMcpHandler(() => {
    const server = new McpServer({ name: "tmp", version: "1.0.0" });
    server.registerTool(
      "create_drop",
      {
        title: "Create a drop",
        description:
          "Send text, links, or files to /tmp, the user's personal short-lived file drop, so they can be opened on another device. " +
          "Returns a 6-character code and a link; give the user both. " +
          "To send files from disk, set acceptUploads and run the returned commands. " +
          "Anyone with the code or link can open the drop until it expires, so only send what the user asked for.",
        inputSchema,
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      },
      // Thrown errors come back to the agent as tool errors.
      async (args) => ({ content: [{ type: "text", text: JSON.stringify(await createDrop(env, args)) }] }),
    );
    return server;
  }).fetch(request);
}
