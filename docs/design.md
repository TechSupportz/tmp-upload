# Design

Monochrome, minimal, light and dark. The premium feel comes from a few precise micro-interactions, not decoration. Reference: [prototype.html](./prototype.html) (open in a browser; the animations there are CSS stand-ins for the Motion springs below).

## Rules

- Every animation, border and colour change must communicate a state change. If it only "looks nice", cut it.
- No accent colour (the one exception is red for errors). State is shown by contrast: in-flight or active things are full ink, resting things are muted.
- Monospace only for **Retrieval codes**. No mono eyebrows, labels or metadata.
- Literal copy. No taglines, no headings that repeat the control, no badges for normal states.
- No cards inside cards. Rows separated by spacing and hairlines.
- Never `#FFF` or `#000` as a background.
- Also apply the checklist in [LLM UI Smells](https://gist.githubusercontent.com/birep/bb865b2799d3f86d55fde62d7911afbb/raw/3a763f1c06cd710e21c7d5966256ac6ac8809e2c/LLM_UI_SMELLS.md).

## Tokens

Expressed as shadcn CSS variables. `--primary`, `--ring` and `--input` are aliases of the tokens below.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--background` | `#F3F3F2` | `#141518` | Page |
| `--foreground` | `#171717` | `#EDEEF1` | Ink, primary button fill, progress, active ring |
| `--muted-foreground` | `#7A7A78` | `#8E9199` | Secondary text, idle icons |
| `--faint` | `#B4B4B2` | `#4D4F56` | Tertiary hints |
| `--border` | `#E1E1DF` | `#26272B` | Hairlines |
| `--accent` (hover) | `#EAEAE8` | `#1C1D21` | Row hover, filled code box |
| `--secondary` (well) | `#E9E9E7` | `#1F2024` | Empty code box, icon wells, segmented control track |

- Desktop (`lg`) is not a stretched phone layout: code entry and drop pages are vertically centred (the owner page is top-anchored, since its list loads in and grows), the column widens to 720px, and code boxes, the drop header code and row text all step up in size.
- Radius: 12px for code boxes and the drop zone, 10px for rows and buttons, 7–9px for segmented controls.
- One colour, red (`--destructive`: `#B9434F` light / `#E8787F` dark, a soft rose), used only for errors: a rejected code, failed uploads, failed deletes and other error messages. Delete buttons themselves stay monochrome.
- Dark mode is "Graphite": near-black with a faint top highlight (`--edge`) on raised surfaces.

## Components

Buttons, switch, label, toggle group, textarea, progress and skeleton are shadcn/ui (Radix) in `src/client/components/ui`, restyled in place to the tokens and motion here. Add more with `pnpm dlx shadcn@latest add <name>`, then strip the stock rings, shadows and borders. The code input, drop zone and rows are custom.

## Type

- **Allo** (variable, Friendly cut) for all text, with `font-feature-settings: "ss02", "tnum"` and `font-optical-sizing: auto`. Headings use `letter-spacing: -0.015em`.
- **Martian Mono** only for Retrieval codes, chosen as a deliberate contrast to Allo. It sets wide, so sizes step down: 29px in the code boxes and drop header (35–36px on desktop), 46px on the upload result (58px on desktop).
- Countdowns use tabular figures so they don't jitter.

## Screens

**`/`, code entry.** One muted line, "Enter a code", above six centred boxes. No tagline.
- Empty box: well fill. Filled box: accent fill plus a hairline border. Active position: one 3.5px ink ring that glides between boxes as you type or backspace. No caret.
- Input is uppercased, and `I`/`L` become `1`, `O` becomes `0`. Invalid characters are dropped.
- The 6th character submits automatically.
- Checking: the ring fades and, after 150ms, the boxes breathe in a left-to-right wave until the answer arrives.
- Wrong code: the boxes shake, the ring fades, the code and message turn red, and the code stays so one character can be fixed. The next keystroke clears the red and brings the ring back; filling 6 again resubmits.
- Right code (**Sweep**): the ring fades, the boxes fill with ink left to right (45ms stagger), then the code lifts out and the drop rises in.

**`/d/:code`, drop.** Header: the code in mono 32px, with time left in muted text. Hairline rows: thumbnail or kind icon, name, size. The action icon is download, or copy for text and links (copy morphs to a check for 1.2s).
- An open drop shows "Open for uploads · 12 min" as plain text, not a badge.
- "Another code" link returns to `/`.

**`/app`, owner.**
- A dashed drop zone ("Drop files or paste anything") highlights instantly on `dragenter`.
- Added files land as rows with a slight bounce, the only bounce in the app.
- A "Let someone upload to this drop" switch; expiry is a segmented control (30 min / 24 h / 1 week) with a sliding indicator.
- Upload: each row gets a 2px ink progress bar along its bottom edge. On completion, the result shows the code at 52px, a QR, "Copy link" and "New drop".

## Motion

Library: Motion (`motion/react`). Defaults follow `apple-design`. Tokens live in `src/client/lib/motion.ts`.

| Interaction | Spec |
|---|---|
| Default UI spring (`SPRING`) | `{ type: "spring", bounce: 0, duration: 0.35 }` |
| Code ring moving | One ring element, `x` on the default spring, interruptible |
| Character entering a box | y 8→0, opacity 0→1, default spring |
| Checking wave | Box opacity 1→0.4→1, 1.1s ease-in-out, repeating, 150ms delay then 90ms stagger; settles to 1 over 0.2s |
| Wrong-code shake | x keyframes −8, 6, −4, 2, 0 over 0.4s |
| Sweep | Box fill to ink, 45ms stagger, then the code leaves (opacity and y −10, 0.18s ease-in) |
| Drop arriving (`rise`) | Header, then the body (open drop: composer and list; sealed: the list as one), y 10→0 with fade, default spring, 60ms apart. |
| Skeleton → content (`Reveal`) | Skeleton waits 200ms, then shows. If it was seen, it cross-fades into the content in place (0.25s ease-out, no movement); if not, the content rises as one block. On desktop the centred drop glides to its new position. Rows never run their own entrance here, only when added later |
| Back to code entry | The code entry rises in the same way (not on first load) |
| File landing in composer (`LANDING`) | `{ type: "spring", bounce: 0.15, duration: 0.4 }`, on the entrance only; its removal and layout shifts use the default spring |
| Row removed | Height and opacity collapse, siblings close the gap via layout |
| Upload progress | 2px bar, `scaleX` from the left, 200ms linear |
| Owner panel swap (composer ↔ result) | Old panel fades out in 0.15s ease-in (`FADE_OUT`), new one rises y 8→0; "Active drops" below glides to its new position (`layout="position"` in a `LayoutGroup`) |
| Press | `scale(0.97)` on pointer-down, 160ms `cubic-bezier(0.23, 1, 0.32, 1)` (strong ease-out); `0.99` on the full-width drop zone |
| Copy → check | Icon cross-scale 0.6→1 on a quicker 0.25s spring, plus a 10ms `navigator.vibrate` where supported |
| Switch | Knob `x` 0→12px, default spring; track colour 200ms |
| Segmented control | Shared indicator `layoutId`, default spring |

- Animate only `transform` and `opacity`, except the one-off height collapse.
- `prefers-reduced-motion`: all of the above become ≤150ms opacity fades; there is no shake, no sweep stagger and no smooth scroll.
- `prefers-contrast: more`: stronger borders on rows and boxes.
