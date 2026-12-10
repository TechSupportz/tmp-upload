import { ArrowLeft } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Button } from "@/client/components/Button";
import { Composer } from "@/client/components/Composer";
import { ItemRow, KindIcon, RemoveButton, Row, SkeletonRows } from "@/client/components/ItemRow";
import { api, ApiError, unwrap } from "@/client/lib/api";
import { fetchDrop } from "@/client/lib/drops";
import { rise } from "@/client/lib/motion";
import { navigate, useNow } from "@/client/lib/router";
import { formatBytes, minutesLeft, timeLeft } from "@/client/lib/utils";
import { normalizeCode, type DropView, type ItemView } from "@/shared/drop";

export function DropPage({ rawCode }: { rawCode: string }) {
  const code = normalizeCode(rawCode);
  const [drop, setDrop] = useState<DropView | null>(null);
  const [error, setError] = useState("");

  const now = useNow(15_000);

  useEffect(() => {
    if (code && code !== rawCode) navigate(`/d/${code}`, { replace: true });
    fetchDrop(code).then(setDrop, (e) => setError(e instanceof ApiError ? e.message : "Something went wrong"));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fetch once per code; rawCode only differs in case
  }, [code]);

  if (error) {
    return (
      <div className="pt-24 text-center lg:pt-0">
        <p className="text-[15px]">{error}</p>
        <BackLink />
      </div>
    );
  }
  if (!drop) return <DropSkeleton code={code} />;
  // The window closes on the clock too, not only when someone presses Done.
  return isOpenAt(drop, now) ? <OpenDrop drop={drop} setDrop={setDrop} /> : <SealedDrop drop={drop} />;
}

const isOpenAt = (d: DropView, now: number) => d.openUntil !== null && d.openUntil > now;

function Header({ drop, children }: { drop: DropView; children?: React.ReactNode }) {
  const now = useNow();
  return (
    <motion.header
      {...rise()}
      className="mt-7 mb-4 flex items-baseline justify-between gap-4"
    >
      <h1 className="font-mono text-[29px] leading-none font-medium tracking-[0.02em] lg:text-[36px]">{drop.code}</h1>
      <span className="text-[13px] text-muted-foreground lg:text-[14.5px]">
        {children ?? (isOpenAt(drop, now) ? `Open for uploads · ${minutesLeft(drop.openUntil!, now)}` : timeLeft(drop.expiresAt, now))}
      </span>
    </motion.header>
  );
}

/** A direct link is still fetching (the code screen prefetches, so this rarely shows). */
function DropSkeleton({ code }: { code: string }) {
  return (
    <>
      <header className="mt-7 mb-4 flex items-baseline justify-between gap-4">
        <h1 className="font-mono text-[29px] leading-none font-medium tracking-[0.02em] lg:text-[36px]">{code}</h1>
      </header>
      <SkeletonRows count={2} />
    </>
  );
}

function BackLink() {
  return (
    <button onClick={() => navigate("/")} className="mt-6 inline-flex items-center gap-1.5 text-[13px] text-muted-foreground hover:text-foreground">
      <ArrowLeft className="size-4" strokeWidth={1.5} />
      Another code
    </button>
  );
}

function SealedDrop({ drop }: { drop: DropView }) {
  return (
    <>
      <Header drop={drop} />
      {/* The list rises as one; its rows don't run their own entrance on top. */}
      <motion.ul {...rise(0.06)}>
        <AnimatePresence initial={false}>
          {drop.items.map((it) => (
            <ItemRow key={it.id} code={drop.code} item={it} />
          ))}
        </AnimatePresence>
      </motion.ul>
      {drop.items.length === 0 && <p className="text-[14px] text-muted-foreground">This drop is empty.</p>}
      <BackLink />
    </>
  );
}

interface Uploading {
  key: string;
  file: File;
  progress: number;
  error?: string;
}

/** Someone on this device is adding items to the owner's Open drop. */
function OpenDrop({ drop, setDrop }: { drop: DropView; setDrop: React.Dispatch<React.SetStateAction<DropView | null>> }) {
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const [error, setError] = useState("");
  const [sealing, setSealing] = useState(false);
  const code = drop.code;

  // Functional updates: uploads and removals can overlap.
  const setItems = (fn: (items: ItemView[]) => ItemView[]) => setDrop((d) => d && { ...d, items: fn(d.items) });
  const addItem = (item: ItemView) => setItems((items) => [...items, item]);

  async function reload() {
    try {
      setDrop(await unwrap(api.d[":code"].$get({ param: { code } })));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong");
    }
  }

  async function onFiles(files: File[]) {
    const queued = files.map((file) => ({ key: crypto.randomUUID(), file }));
    setUploading((u) => [...u, ...queued.map((q) => ({ ...q, progress: 0 }))]);
    const { runUploads } = await import("@/client/lib/uploadQueue");
    runUploads(queued, () => `/api/d/${code}/files`, (e) => {
      if (e.type === "progress") setUploading((u) => u.map((x) => (x.key === e.key ? { ...x, progress: e.progress } : x)));
      if (e.type === "failed") {
        setUploading((u) => u.map((x) => (x.key === e.key ? { ...x, error: e.error } : x)));
        if (e.error === "This drop is closed") void reload();
      }
      if (e.type === "done") {
        // Hand the row over to the stored item as soon as each file lands.
        setUploading((u) => u.filter((x) => x.key !== e.key));
        addItem(e.item);
      }
    });
  }

  async function onText(content: string) {
    try {
      addItem(await unwrap(api.d[":code"].texts.$post({ param: { code }, json: { content } })));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong");
      // The window may have closed; a fresh read flips this page to the sealed view.
      void reload();
    }
  }

  async function remove(id: string) {
    setItems((items) => items.filter((i) => i.id !== id));
    await unwrap(api.d[":code"].items[":itemId"].$delete({ param: { code, itemId: id } })).catch(reload);
  }

  async function finish() {
    setSealing(true);
    try {
      await unwrap(api.d[":code"].seal.$post({ param: { code } }));
      setDrop((d) => d && { ...d, openUntil: null });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong");
      setSealing(false);
    }
  }

  const busy = uploading.some((u) => !u.error);
  return (
    <>
      <Header drop={drop} />
      <motion.div {...rise(0.06)}>
        <Composer onFiles={onFiles} onText={onText} />
        <ul className="mt-3">
          <AnimatePresence initial={false}>
            {drop.items.map((it) => (
              <ItemRow key={it.id} code={code} item={it} onRemove={() => remove(it.id)} />
            ))}
            {uploading.map((u) => (
              <Row
                key={u.key}
                landing
                lead={<KindIcon mime={u.file.type} />}
                title={u.file.name}
                sub={u.error ? <span className="text-destructive">{u.error}</span> : formatBytes(u.file.size)}
                progress={u.error ? undefined : u.progress}
                actions={u.error && <RemoveButton onClick={() => setUploading((x) => x.filter((y) => y.key !== u.key))} />}
              />
            ))}
          </AnimatePresence>
        </ul>
        <div className="mt-5 flex items-center justify-between gap-3">
          <p className="text-[13px] text-destructive">{error}</p>
          <Button onClick={finish} disabled={busy || sealing || drop.items.length === 0}>
            Done
          </Button>
        </div>
      </motion.div>
    </>
  );
}
