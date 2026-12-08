# Per-file streaming uploads into a drop created first

A drop's files are not sent as one multipart request. On the Workers free plan a single ~100 MB multipart body would be parsed in JS, which blows the 10 ms CPU and 128 MB memory limits. So uploads go: create the **Drop**, then one raw-body `PUT` per **File item** streamed straight to R2 (I/O wait doesn't count as CPU), then seal it. The same path serves both the **Owner** and a **Recipient** filling an **Open drop**.

## Consequences

- The 100 MB request cap applies per file, not per drop.
- D1 writes are not atomic across a drop. A failed upload leaves a partial drop that the owner deletes or retries; there is no rollback code. Stray R2 objects are caught by an 8-day bucket lifecycle rule.
- File `PUT`s use XHR for progress, so they sit outside the Hono RPC client.
