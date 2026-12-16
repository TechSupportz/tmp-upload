import { QrCode, Trash2 } from "lucide-react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Composer } from "@/client/components/Composer";
import { CopyButton } from "@/client/components/CopyButton";
import { KindIcon, RemoveButton, Row, SkeletonRows } from "@/client/components/ItemRow";
import { Qr } from "@/client/components/Qr";
import { Reveal } from "@/client/components/Reveal";
import { Segmented } from "@/client/components/Segmented";
import { Button } from "@/client/components/ui/button";
import { Label } from "@/client/components/ui/label";
import { Switch } from "@/client/components/ui/switch";
import { api, ApiError, dropLink, unwrap } from "@/client/lib/api";
import { FADE_OUT, SPRING } from "@/client/lib/motion";
import { useNow } from "@/client/lib/router";
import { formatBytes, isUrl, minutesLeft, prefersReducedMotion, timeLeft } from "@/client/lib/utils";
import type { DropView, ExpiryPreset } from "@/shared/drop";

type Pending =
  | { key: string; kind: "file"; file: File; progress?: number; error?: string }
  | { key: string; kind: "text"; content: string };

const EXPIRY_OPTIONS: { value: ExpiryPreset; label: string }[] = [
  { value: "30m", label: "30 min" },
  { value: "24h", label: "24 h" },
  { value: "1w", label: "1 week" },
];

export function Owner() {
  const [drops, setDrops] = useState<DropView[] | null>(null);
  const [result, setResult] = useState<DropView | null>(null);
  const [resultError, setResultError] = useState("");

  const load = useCallback(async () => {
    try {
      setDrops(await unwrap(api.admin.drops.$get()));
    } catch {
      setDrops((d) => d ?? []);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Poll while an Open drop is waiting for items, so they show up as they arrive.
  const anyOpen = drops?.some((d) => d.openUntil !== null && d.openUntil > Date.now()) ?? false;
  useEffect(() => {
    if (!anyOpen) return;
    const id = setInterval(() => document.visibilityState === "visible" && load(), 3000);
    return () => clearInterval(id);
  }, [anyOpen, load]);

  return (
    <LayoutGroup>
      <AnimatePresence mode="wait" initial={false}>
        {result ? (
          <motion.div key="result" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={FADE_OUT} transition={SPRING}>
            <Result
              drop={drops?.find((d) => d.id === result.id) ?? result}
              error={resultError}
              onNew={() => {
                setResult(null);
                setResultError("");
              }}
            />
          </motion.div>
        ) : (
          <motion.div key="compose" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={FADE_OUT} transition={SPRING}>
            <NewDrop
              onCreated={(d, error) => {
                setResult(d);
                setResultError(error);
                void load();
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <ActiveDrops
        drops={drops}
        onShow={(d) => {
          setResult(d);
          setResultError("");
          scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
        }}
        onDeleted={(id) => {
          setDrops((d) => d?.filter((x) => x.id !== id) ?? null);
          if (result?.id === id) setResult(null);
        }}
      />
    </LayoutGroup>
  );
}

function NewDrop({ onCreated }: { onCreated: (d: DropView, error: string) => void }) {
  const [pending, setPending] = useState<Pending[]>([]);
  const [expiry, setExpiry] = useState<ExpiryPreset>("24h");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const files = pending.filter((p) => p.kind === "file");
  const texts = pending.filter((p) => p.kind === "text");
  const canSubmit = !busy && (pending.length > 0 || open);

  const patch = (key: string, p: Partial<Extract<Pending, { kind: "file" }>>) =>
    setPending((list) => list.map((x) => (x.key === key && x.kind === "file" ? { ...x, ...p } : x)));

  async function upload() {
    setBusy(true);
    setError("");
    try {
      const drop = await unwrap(
        api.admin.drops.$post({ json: { expiry, open, texts: texts.map((t) => t.content) } }),
      );
      const { runUploads } = await import("@/client/lib/uploadQueue");
    const { done } = runUploads(
        files.map((f) => ({ key: f.key, file: f.file })),
        () => `/api/admin/drops/${drop.id}/files`,
        (e) => {
          if (e.type === "progress") patch(e.key, { progress: e.progress });
          if (e.type === "done") patch(e.key, { progress: 1 });
          if (e.type === "failed") patch(e.key, { error: e.error });
        },
      );
      const { failed } = await done;
      if (!open) await unwrap(api.admin.drops[":id"].seal.$post({ param: { id: drop.id } }));
      // Partial drop: keep it (it's real) and say on the result screen which part didn't make it.
      const note = failed ? `${failed} file${failed > 1 ? "s" : ""} didn't upload.` : "";
      onCreated(drop, note);
      navigator.vibrate?.(10);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Upload failed");
      setBusy(false);
    }
  }

  return (
    <section className="mt-6">
      <Composer
        disabled={busy}
        onFiles={(fs) => setPending((p) => [...p, ...fs.map((file) => ({ key: crypto.randomUUID(), kind: "file" as const, file }))])}
        onText={(content) => setPending((p) => [...p, { key: crypto.randomUUID(), kind: "text", content }])}
      />
      <ul className="mt-2.5">
        <AnimatePresence initial={false}>
          {pending.map((p) =>
            p.kind === "file" ? (
              <Row
                key={p.key}
                landing
                lead={<KindIcon mime={p.file.type} />}
                title={p.file.name}
                sub={p.error ? <span className="text-destructive">{p.error}</span> : formatBytes(p.file.size)}
                progress={busy && !p.error ? (p.progress ?? 0) : undefined}
                actions={!busy && <RemoveButton onClick={() => setPending((l) => l.filter((x) => x.key !== p.key))} />}
              />
            ) : (
              <Row
                key={p.key}
                landing
                lead={<KindIcon text={p.content} />}
                title={p.content}
                sub={isUrl(p.content) ? "Link" : "Text"}
                actions={!busy && <RemoveButton onClick={() => setPending((l) => l.filter((x) => x.key !== p.key))} />}
              />
            ),
          )}
        </AnimatePresence>
      </ul>
      <div className="mt-4">
        <Label className="-my-2 w-fit cursor-pointer py-2 hover:text-foreground">
          <Switch checked={open} onCheckedChange={setOpen} />
          Let someone upload to this drop
        </Label>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-[13px] text-muted-foreground">Expires</span>
          <Segmented label="Expires" value={expiry} options={EXPIRY_OPTIONS} onChange={setExpiry} />
        </div>
        <Button onClick={upload} disabled={!canSubmit}>
          {busy ? "Uploading" : pending.length === 0 && open ? "Create" : "Upload"}
        </Button>
      </div>
      {error && <p className="mt-3 text-[13px] text-destructive">{error}</p>}
    </section>
  );
}

function Result({ drop, error, onNew }: { drop: DropView; error: string; onNew: () => void }) {
  const now = useNow();
  const n = drop.items.length;
  return (
    <section className="pt-9 text-center">
      <div className="font-mono text-[46px] leading-none font-medium tracking-[0.03em] lg:text-[58px]">{drop.code}</div>
      <p className="mt-3 mb-6 text-[13.5px] text-muted-foreground">
        {drop.openUntil ? `Open for uploads · ${minutesLeft(drop.openUntil, now)} · ` : ""}
        {timeLeft(drop.expiresAt, now)}
        {n ? ` · ${n} item${n > 1 ? "s" : ""}` : ""}
      </p>
      {error && <p className="-mt-3 mb-6 text-[13.5px] text-destructive">{error}</p>}
      <div className="mb-6 flex justify-center">
        <Qr value={dropLink(drop.code)} />
      </div>
      <div className="flex justify-center gap-2">
        <CopyButton text={dropLink(drop.code)} label="Copy link" />
        <Button variant="secondary" size="sm" onClick={onNew}>
          New drop
        </Button>
      </div>
    </section>
  );
}

function ActiveDrops({
  drops,
  onShow,
  onDeleted,
}: {
  drops: DropView[] | null;
  onShow: (d: DropView) => void;
  onDeleted: (id: string) => void;
}) {
  const now = useNow();
  const [error, setError] = useState("");

  // Deleting revokes access, so only drop the row once the server confirms it.
  async function remove(id: string) {
    setError("");
    try {
      await unwrap(api.admin.drops[":id"].$delete({ param: { id } }));
      onDeleted(id);
    } catch (e) {
      setError(e instanceof ApiError ? `Couldn't delete: ${e.message}` : "Couldn't delete");
    }
  }

  return (
    // Glides when the panel above swaps height (composer ↔ result) instead of jumping.
    <motion.section layout="position" className="mt-14">
      <h2 className="mb-2 text-[13px] font-medium text-muted-foreground">Active drops</h2>
      {/* Loaded drops come in as one; only a drop added later runs its own row entrance. */}
      <Reveal skeleton={<SkeletonRows count={3} actions={3} subWidth="10.5em" />}>
        {drops && (
          <>
            <ul>
              <AnimatePresence initial={false}>
                {drops.map((d) => {
                  const first = d.items[0];
                  const name = first ? (first.kind === "file" ? first.filename : first.content?.trim().replace(/^https?:\/\//, "")) : "Empty";
                  const open = d.openUntil !== null && d.openUntil > now;
                  return (
                    <Row
                      key={d.id}
                      lead={<KindIcon mime={first?.mimeType} text={first?.kind === "text" ? first.content : undefined} />}
                      title={
                        <a href={`/d/${d.code}`} className="flex min-w-0 gap-1 hover:underline">
                          <span className="truncate" title={name ?? undefined}>
                            {name}
                          </span>
                          {d.items.length > 1 && <span className="shrink-0 text-muted-foreground">+{d.items.length - 1} more</span>}
                        </a>
                      }
                      sub={
                        <>
                          <span className="font-mono leading-none">{d.code}</span>
                          {" · "}
                          {open ? `Open for uploads · ${minutesLeft(d.openUntil!, now)}` : timeLeft(d.expiresAt, now)}
                        </>
                      }
                      actions={
                        <>
                          <Button variant="ghost" size="icon" aria-label="Show code and QR" onClick={() => onShow(d)}>
                            <QrCode className="size-4" strokeWidth={1.5} />
                          </Button>
                          <CopyButton text={dropLink(d.code)} />
                          <Button variant="ghost" size="icon" aria-label="Delete drop" onClick={() => remove(d.id)}>
                            <Trash2 className="size-4" strokeWidth={1.5} />
                          </Button>
                        </>
                      }
                    />
                  );
                })}
              </AnimatePresence>
            </ul>
            <AnimatePresence initial={false}>
              {drops.length === 0 && (
                <motion.p
                  key="empty"
                  // Waits a beat so deleting the last drop collapses its row before the note appears.
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1, transition: { ...SPRING, delay: 0.12 } }}
                  exit={{ opacity: 0, transition: { duration: 0 } }}
                  className="py-[3px] text-[13.5px] text-muted-foreground lg:text-[14.5px]"
                >
                  No active drops yet.
                </motion.p>
              )}
            </AnimatePresence>
          </>
        )}
      </Reveal>
      {error && <p className="mt-3 text-[13px] text-destructive">{error}</p>}
    </motion.section>
  );
}
