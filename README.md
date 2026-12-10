![/tmp on an iPad Pro, a MacBook Pro, and an iPhone: upload result with QR code, an opened drop, and code entry](docs/media/thumbnail.png)

# /tmp

A personal tool for moving files, text, and links between devices at [tmp.tnitish.com](https://tmp.tnitish.com). I built it because I got tired of logging into Telegram Web just to print cheatsheets on school printers. Drops expire on their own, so there's nothing to clean up afterwards.

## How it works

- **Send.** I open `/app`, drop in files, text, or links, pick an expiry (30 min, 24 h, or 1 week), and upload. It gives me a 6-character code, a direct link, and a QR code. `/app` sits behind Cloudflare Access so only I can upload files.
- **Retrieve.** On any device, I open `/` and type the code. It submits on the sixth character with no login needed. Files download, and text or links copy in one click.
- **Receive.** If I need to pull files off another computer or get files from someone else, I create an empty open drop in `/app` and enter its code or yeet the link to someone. It shows an upload screen instead of a download list, then seals after pressing Done or 15 minutes.

<table>
  <tr>
    <td width="25%" align="center"><img alt="Code entry" src="docs/media/code.png" width="220"></td>
    <td width="25%" align="center"><img alt="Opened drop contents" src="docs/media/drop.png" width="220"></td>
    <td width="25%" align="center"><img alt="Owner composer" src="docs/media/owner.png" width="220"></td>
    <td width="25%" align="center"><img alt="Upload result with QR code" src="docs/media/result.png" width="220"></td>
  </tr>
  <tr>
    <td width="25%" align="center">Enter a code</td>
    <td width="25%" align="center">Drop</td>
    <td width="25%" align="center">Compose</td>
    <td width="25%" align="center">Share</td>
  </tr>
</table>

## Stack

- **Cloudflare Workers + Hono.** One Worker serves both the API and the React frontend, keeping it within the free tier.
- **D1 + R2.** Metadata and text live in D1, files stream straight into private R2 storage via per-file `PUT`s, and a weekly cron plus an 8-day lifecycle rule clean up expired drops.
- **Cloudflare Access.** Locks `/app` and `/api/admin` to my account so strangers can't upload, while `/` only needs a rate-limited 6-character code.
- **Frontend.** React, Vite, Tailwind, shadcn/ui, Motion, and Effect for the upload queue.
