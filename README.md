# /tmp

Personal temporary file and text sharing at [tmp.tnitish.com](https://tmp.tnitish.com). Paste, upload, retrieve, leave.

- [Spec](docs/spec.md) · [Design](docs/design.md) · [Glossary](GLOSSARY.md) · [ADRs](docs/adr)

## Develop

```sh
pnpm install
pnpm db:migrate:local
pnpm dev            # Vite + the Worker, http://localhost:5173
```

`.dev.vars` sets `DEV_BYPASS_ACCESS=1` so `/app` works locally without Cloudflare Access.

## Deploy

```sh
pnpm db:migrate:remote   # when migrations/ changes
pnpm deploy
```

Cloudflare resources (account `nitish-cloudflare`): D1 `tmp-upload`, R2 bucket `tmp-upload` (8-day lifecycle rule as a cleanup backstop), Access app "tmp owner" covering `/app` and `/api/admin`, custom domain `tmp.tnitish.com`, weekly cleanup cron.
