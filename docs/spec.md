# /tmp spec

A personal tool for moving files, text and links between devices at `tmp.tnitish.com`, built for public or unfamiliar computers where signing in isn't an option. Optimise for paste, upload, retrieve, leave.

Terms in **bold** are defined in [GLOSSARY.md](../GLOSSARY.md). Visual and motion direction lives in [design.md](./design.md).

## Core concept

- A **Drop** holds one or more **Items**, which are **File items** or **Text items**. Images are file items; links are text items whose content is a URL.
- Each drop has one **Retrieval code**, which also forms its **Drop link** (`/d/{code}`), and one **Expiry**.
- A drop is either an **Open drop** (accepting items) or a **Sealed drop** (fixed).
- Only the **Owner** creates and manages drops. A **Recipient** needs only the code.

## Flows

### Owner sends (owner → any device)

1. In `/app`, add files (drag-and-drop, picker, or pasted images) and text.
2. Pick an expiry.
3. Upload:
   1. `POST` creates the drop, returning its ID and code.
   2. Each file is `PUT` as a raw body streamed to R2 (see [ADR 0001](./adr/0001-per-file-streaming-uploads.md)).
   3. The drop is sealed.
4. The code, the QR code and Copy link are shown.

Agents do the same through the MCP server's `create_drop` tool. Text and small text files go in the call. For files on disk, the tool returns an **Open drop** plus `curl` commands to upload each file and seal it.

### Recipient retrieves

1. Open `/` and type the code (it submits on the 6th character), or open the drop link or scan the QR.
2. The Worker checks the code and the expiry.
3. Files download; text and links can be copied or opened.

### Someone sends to the owner (any device → owner)

1. In `/app`, turn on "Let someone upload to this drop" and create an empty **Open drop**.
2. On the other device, enter its code at `/`. Because the drop is open, the upload view appears instead of the contents.
3. The **Recipient** adds files and text, can see and delete their own additions, then presses Done.
4. The drop seals on Done or after 15 minutes, whichever comes first. From then on it behaves like any other sealed drop and shows up in the owner's active drops.

## Rules

- Expiry is chosen at creation: **30 min, 24 h (default) or 1 week**. One week is the maximum, and expiry can't be extended.
- No drop titles. A drop is identified by its first item's name, "+N more", and the time left.
- Sealed drops are fixed, and only the Owner can delete them. Items can only be deleted while a drop is open.
- Size limits: 100 MB per file, with no per-drop cap. Text items are capped at about 1 MB; a larger paste becomes a `.txt` file item.
- A failed upload leaves a partial drop for the owner to delete or retry. There's no rollback.

## Retrieval codes

- 6 characters of Crockford base32 (no I, L, O or U), shown as `K7M2XP` with no separator.
- Input is case-insensitive and ignores spaces. `I`/`L` map to `1`, and `O` maps to `0`.
- That gives about 1 billion possible codes. Brute force is countered by rate limiting.
- Each drop also has a separate internal ID, used in admin URLs and R2 keys, so no logged value is a working code.

## Routes

| Path | Access | Purpose |
|---|---|---|
| `/` | Public | Code entry |
| `/d/:code` | Public | Drop view, or upload view while the drop is open |
| `/api/d/:code` | Public, rate limited | Drop metadata |
| `/api/d/:code/items/:itemId` | Public, rate limited | Download one item |
| `/api/d/:code/items` (`POST`/`PUT`/`DELETE`) | Public while open, rate limited | Add or remove items in an open drop |
| `/api/d/:code/seal` | Public while open | Done |
| `tmp-mcp.tnitish.com/mcp` | Cloudflare Access (Managed OAuth) + JWT check in the Worker | MCP server for the Owner's agents |
| `/app/*` | Cloudflare Access | Owner UI |
| `/api/admin/*` | Cloudflare Access + JWT check in the Worker | Create, list and delete drops; owner uploads |

## Data model

**drops**: `id`, `code` (unique), `created_at`, `expires_at`, `open_until` (null when sealed).

**items**: `id`, `drop_id`, `kind` (`file` | `text`), `filename`, `mime_type`, `size`, `r2_key` (files only), `content` (text only), `created_at`.

- R2 keys follow `drops/{dropId}/{itemId}`.
- A drop counts as open when `open_until > now`. No job is needed to seal it.

## Serving content

- Every download is sent with `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff` and `Cache-Control: no-store`.
- Inline preview is limited to raster images, video, audio and PDF, each with `Content-Security-Policy: sandbox`. SVG and HTML are never served inline.
- Text is always rendered as text, never as HTML.

## Expiry and cleanup

- Every metadata and download request checks `expires_at > now`.
- Deleting a drop removes its D1 rows first, which revokes access immediately, then its R2 prefix on a best-effort basis.
- A weekly cron (Sunday 03:00 UTC) deletes expired D1 rows and their R2 prefixes.
- An R2 lifecycle rule deletes objects older than 8 days, as the backstop for anything missed.

## Security

- Cloudflare Access protects `/app` and `/api/admin`, and the Worker also validates the Access JWT.
- The R2 bucket is private. All access goes through the Worker, and R2 keys are never exposed.
- Code lookups and open-drop writes are rate limited with the Workers Rate Limiting binding.
- The `workers.dev` and preview URLs are disabled.

## Stack

- **One package, one Worker.** It serves the API and the Vite build through Static Assets with an SPA fallback, and `@cloudflare/vite-plugin` runs both in development.
- **Frontend:** React and Vite, shadcn/ui, and Motion for animation. Effect is used only inside the upload queue module, which handles concurrency, retries, cancellation and per-file progress.
- **Backend:** Hono with Zod validation. A Hono RPC client (`hc<AppType>`) handles every call except file `PUT`s, which go through a small XHR helper for upload progress.
- **Storage and scheduling:** Cloudflare D1, R2 and Cron Triggers, plus Cloudflare Access for the owner.
- The whole thing is expected to cost $0 a month within the free tier.

```
src/
  client/   React app, uploadQueue (Effect)
  worker/   Hono app, D1, R2, cron
  shared/   Zod schemas, constants
```

## MVP

- File uploads, drag-and-drop and pasting from the clipboard
- Text and links
- Multiple items per drop
- Expiry presets
- Code entry with auto-submit, drop links and QR codes
- Open drops (receiving from untrusted devices)
- Inline previews (from the allowlist above)
- Active drop list with delete
- Automatic cleanup
- Responsive layout, light and dark

## Future

- Download a whole drop as a ZIP
- Files larger than 100 MB via R2 multipart
- Raycast extension, CLI, and iOS Shortcuts / share sheet

## Non-goals

User accounts, public uploads (open drops are owner-issued), permanent storage, peer-to-peer transfer, device pairing, folders or tags, permission management, extending expiry, and editing sealed drops.
