import { CODE_ALPHABET, CODE_LENGTH, utf8Bytes, type DropView, type ItemView } from "../shared/drop";

interface DropRow {
  id: string;
  code: string;
  created_at: number;
  expires_at: number;
  open_until: number | null;
}

interface ItemRow {
  id: string;
  drop_id: string;
  kind: "file" | "text";
  filename: string | null;
  mime_type: string | null;
  size: number;
  r2_key: string | null;
  content: string | null;
  created_at: number;
}

export function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  // 256 is a multiple of 32, so masking is unbiased.
  return Array.from(bytes, (b) => CODE_ALPHABET[b & 31]).join("");
}

export const objectKey = (dropId: string, itemId: string) => `drops/${dropId}/${itemId}`;

export const isOpen = (d: { open_until: number | null }, now = Date.now()) =>
  d.open_until !== null && d.open_until > now;

export class Store {
  constructor(
    private db: D1Database,
    private bucket: R2Bucket,
  ) {}

  async createDrop(opts: { expiresAt: number; openUntil: number | null }): Promise<DropRow> {
    const now = Date.now();
    for (let attempt = 0; attempt < 5; attempt++) {
      const row: DropRow = {
        id: crypto.randomUUID(),
        code: randomCode(),
        created_at: now,
        expires_at: opts.expiresAt,
        open_until: opts.openUntil,
      };
      try {
        await this.db
          .prepare("INSERT INTO drops (id, code, created_at, expires_at, open_until) VALUES (?, ?, ?, ?, ?)")
          .bind(row.id, row.code, row.created_at, row.expires_at, row.open_until)
          .run();
        return row;
      } catch (e) {
        if (!String(e).includes("UNIQUE")) throw e;
      }
    }
    throw new Error("Could not allocate a unique code");
  }

  /** A live (unexpired) drop by code, or null. */
  async dropByCode(code: string): Promise<DropRow | null> {
    return this.db
      .prepare("SELECT * FROM drops WHERE code = ? AND expires_at > ?")
      .bind(code, Date.now())
      .first<DropRow>();
  }

  async dropById(id: string): Promise<DropRow | null> {
    return this.db
      .prepare("SELECT * FROM drops WHERE id = ? AND expires_at > ?")
      .bind(id, Date.now())
      .first<DropRow>();
  }

  async items(dropId: string): Promise<ItemRow[]> {
    const { results } = await this.db
      .prepare("SELECT * FROM items WHERE drop_id = ? ORDER BY created_at, id")
      .bind(dropId)
      .all<ItemRow>();
    return results;
  }

  async item(dropId: string, itemId: string): Promise<ItemRow | null> {
    return this.db
      .prepare("SELECT * FROM items WHERE drop_id = ? AND id = ?")
      .bind(dropId, itemId)
      .first<ItemRow>();
  }

  async view(drop: DropRow): Promise<DropView> {
    const items = await this.items(drop.id);
    return {
      id: drop.id,
      code: drop.code,
      createdAt: drop.created_at,
      expiresAt: drop.expires_at,
      openUntil: isOpen(drop) ? drop.open_until : null,
      items: items.map(toItemView),
    };
  }

  async listLive(): Promise<DropView[]> {
    const now = Date.now();
    const [drops, items] = await this.db.batch([
      this.db.prepare("SELECT * FROM drops WHERE expires_at > ? ORDER BY created_at DESC").bind(now),
      this.db
        .prepare(
          // The list only shows a label per item, so don't ship whole texts on every poll.
          "SELECT items.id, items.drop_id, items.kind, items.filename, items.mime_type, items.size, items.r2_key, substr(items.content, 1, 200) AS content, items.created_at FROM items JOIN drops ON drops.id = items.drop_id WHERE drops.expires_at > ? ORDER BY items.created_at, items.id",
        )
        .bind(now),
    ]);
    const byDrop = new Map<string, ItemView[]>();
    for (const it of (items?.results ?? []) as ItemRow[]) {
      const list = byDrop.get(it.drop_id) ?? [];
      list.push(toItemView(it));
      byDrop.set(it.drop_id, list);
    }
    return ((drops?.results ?? []) as DropRow[]).map((d) => ({
      id: d.id,
      code: d.code,
      createdAt: d.created_at,
      expiresAt: d.expires_at,
      openUntil: isOpen(d, now) ? d.open_until : null,
      items: byDrop.get(d.id) ?? [],
    }));
  }

  async addText(dropId: string, content: string): Promise<ItemView> {
    const [item] = await this.addTexts(dropId, [content]);
    return item!;
  }

  /** One batch, so many text items stay well under D1's per-request query limit. */
  async addTexts(dropId: string, contents: string[]): Promise<ItemView[]> {
    if (!contents.length) return [];
    const now = Date.now();
    const rows: ItemRow[] = contents.map((content, i) => ({
      id: crypto.randomUUID(),
      drop_id: dropId,
      kind: "text",
      filename: null,
      mime_type: "text/plain",
      size: utf8Bytes(content),
      r2_key: null,
      content,
      created_at: now + i,
    }));
    await this.db.batch(rows.map((r) => this.insertItemStmt(r)));
    return rows.map(toItemView);
  }

  async addFile(
    dropId: string,
    file: { name: string; type: string; size: number; body: ReadableStream },
  ): Promise<ItemView> {
    const id = crypto.randomUUID();
    const key = objectKey(dropId, id);
    // Stream straight through; nothing is buffered in the Worker.
    const stream = new FixedLengthStream(file.size);
    const put = this.bucket.put(key, stream.readable, { httpMetadata: { contentType: file.type } });
    await Promise.all([file.body.pipeTo(stream.writable), put]);
    const row: ItemRow = {
      id,
      drop_id: dropId,
      kind: "file",
      filename: file.name,
      mime_type: file.type,
      size: file.size,
      r2_key: key,
      content: null,
      created_at: Date.now(),
    };
    try {
      await this.insertItem(row);
    } catch (e) {
      await this.bucket.delete(key);
      throw e;
    }
    return toItemView(row);
  }

  private async insertItem(r: ItemRow) {
    await this.insertItemStmt(r).run();
  }

  private insertItemStmt(r: ItemRow) {
    return this.db
      .prepare(
        "INSERT INTO items (id, drop_id, kind, filename, mime_type, size, r2_key, content, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(r.id, r.drop_id, r.kind, r.filename, r.mime_type, r.size, r.r2_key, r.content, r.created_at);
  }

  async deleteItem(dropId: string, itemId: string): Promise<boolean> {
    const item = await this.item(dropId, itemId);
    if (!item) return false;
    await this.db.prepare("DELETE FROM items WHERE id = ?").bind(itemId).run();
    if (item.r2_key) await this.bucket.delete(item.r2_key);
    return true;
  }

  async seal(dropId: string) {
    await this.db.prepare("UPDATE drops SET open_until = NULL WHERE id = ?").bind(dropId).run();
  }

  /** D1 first (revokes access immediately), then R2 best-effort. */
  async deleteDrop(dropId: string) {
    await this.db.batch([
      this.db.prepare("DELETE FROM items WHERE drop_id = ?").bind(dropId),
      this.db.prepare("DELETE FROM drops WHERE id = ?").bind(dropId),
    ]);
    await this.deletePrefix(`drops/${dropId}/`);
  }

  async deletePrefix(prefix: string) {
    let cursor: string | undefined;
    do {
      const page = await this.bucket.list({ prefix, cursor, limit: 1000 });
      if (page.objects.length) await this.bucket.delete(page.objects.map((o) => o.key));
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }

  async purgeExpired() {
    const { results } = await this.db
      .prepare("SELECT id FROM drops WHERE expires_at <= ?")
      .bind(Date.now())
      .all<{ id: string }>();
    for (const { id } of results) {
      try {
        await this.deleteDrop(id);
      } catch (e) {
        console.error("purge failed", id, e);
      }
    }
    return results.length;
  }
}

function toItemView(r: ItemRow): ItemView {
  return {
    id: r.id,
    kind: r.kind,
    filename: r.filename,
    mimeType: r.mime_type,
    size: r.size,
    content: r.content,
    createdAt: r.created_at,
  };
}
