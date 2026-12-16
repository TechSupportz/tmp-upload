import { Download, File, FileAudio, FileText, FileVideo, Image, Link2, X } from "lucide-react";
import { motion } from "motion/react";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Button } from "@/client/components/ui/button";
import { Progress } from "@/client/components/ui/progress";
import { Skeleton } from "@/client/components/ui/skeleton";
import { downloadUrl } from "@/client/lib/api";
import { LANDING, SPRING } from "@/client/lib/motion";
import { cn, formatBytes, isUrl } from "@/client/lib/utils";
import { isInlineSafe, type ItemView } from "@/shared/drop";
import { CopyButton } from "./CopyButton";

export function KindIcon({ mime, text }: { mime?: string | null; text?: string | null }) {
  const Icon =
    text != null
      ? isUrl(text)
        ? Link2
        : FileText
      : mime?.startsWith("image/")
        ? Image
        : mime?.startsWith("video/")
          ? FileVideo
          : mime?.startsWith("audio/")
            ? FileAudio
            : File;
  return (
    <div className="grid size-[38px] shrink-0 place-items-center rounded-md bg-secondary text-muted-foreground shadow-[var(--edge)]">
      <Icon className="size-4" strokeWidth={1.4} />
    </div>
  );
}

// Row geometry, shared with SkeletonRows.
const ROW = "-mx-2.5 flex items-center gap-3 px-2.5 py-[11px] [&+&]:shadow-[inset_0_1px_0_var(--border)]";
const ROW_BODY = "min-w-0 flex-1 text-[14.5px] lg:text-[15.5px]";
const ROW_SUB = "mt-px text-[12.5px] text-muted-foreground lg:text-[13.5px]";
const ROW_ACTIONS = "flex shrink-0 items-center gap-0.5";

/** A hairline-separated row. Animates in, collapses out (siblings close the gap via layout). */
export function Row({
  lead,
  title,
  sub,
  actions,
  progress,
  landing,
}: {
  lead: ReactNode;
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  /** 0..1 while uploading. */
  progress?: number;
  /** A file just dropped in: lands with a slight bounce (the only bounce in the app). */
  landing?: boolean;
}) {
  return (
    <motion.li
      layout="position"
      initial={landing ? { opacity: 0, y: -6, scale: 0.98 } : { opacity: 0, y: 8 }}
      // The bounce is for landing only; the collapse and layout shifts use the default spring.
      animate={{ opacity: 1, y: 0, scale: 1, transition: landing ? LANDING : SPRING }}
      exit={{ opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0 }}
      transition={SPRING}
      className={cn(ROW, "group relative overflow-hidden rounded-md transition-colors hover:bg-accent hover:shadow-none [&:hover+&]:shadow-none")}
    >
      {lead}
      <div className={ROW_BODY}>
        <div className={typeof title === "string" ? "truncate" : "min-w-0"} title={typeof title === "string" ? title : undefined}>
          {title}
        </div>
        {sub && <div className={ROW_SUB}>{sub}</div>}
      </div>
      <div className={ROW_ACTIONS}>{actions}</div>
      {progress !== undefined && (
        <motion.div
          className="absolute right-2.5 bottom-0 left-2.5"
          animate={{ opacity: progress >= 1 ? 0 : 1 }}
          transition={{ delay: progress >= 1 ? 0.2 : 0 }}
        >
          <Progress value={progress * 100} aria-label="Upload progress" />
        </motion.div>
      )}
    </motion.li>
  );
}

export const RemoveButton = ({ onClick }: { onClick: () => void }) => (
  <Button variant="ghost" size="icon" aria-label="Remove" onClick={onClick}>
    <X className="size-4" strokeWidth={1.5} />
  </Button>
);

/** A stored item, as a recipient sees it. */
export function ItemRow({ code, item, onRemove }: { code: string; item: ItemView; onRemove?: () => void }) {
  if (item.kind === "text") return <TextRow item={item} onRemove={onRemove} />;

  const inline = isInlineSafe(item.mimeType);
  const isImage = inline && item.mimeType?.startsWith("image/");
  const name = item.filename ?? "file";
  return (
    <Row
      lead={
        isImage ? (
          <img
            src={downloadUrl(code, item.id, true)}
            alt=""
            loading="lazy"
            className="size-[38px] shrink-0 rounded-md bg-secondary object-cover"
          />
        ) : (
          <KindIcon mime={item.mimeType} />
        )
      }
      title={
        inline ? (
          <a href={downloadUrl(code, item.id, true)} target="_blank" rel="noopener noreferrer" title={name} className="block truncate hover:underline">
            {name}
          </a>
        ) : (
          name
        )
      }
      sub={formatBytes(item.size)}
      actions={
        <>
          <Button asChild variant="ghost" size="icon">
            <a href={downloadUrl(code, item.id)} download={name} aria-label={`Download ${name}`}>
              <Download className="size-4" strokeWidth={1.5} />
            </a>
          </Button>
          {onRemove && <RemoveButton onClick={onRemove} />}
        </>
      }
    />
  );
}

function TextRow({ item, onRemove }: { item: ItemView; onRemove?: () => void }) {
  const text = item.content ?? "";
  const link = isUrl(text);
  const [open, setOpen] = useState(false);
  // Expandable whenever the 3-line clamp actually cuts something off (depends on screen width).
  const [clipped, setClipped] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const measure = () => {
      const el = body.current;
      if (el && !open) setClipped(el.scrollHeight > el.clientHeight + 1);
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [open, text]);
  const long = clipped || open;
  return (
    <Row
      lead={<KindIcon text={text} />}
      title={
        link ? (
          <a href={text.trim()} target="_blank" rel="noopener noreferrer nofollow" title={text.trim()} className="block truncate hover:underline">
            {text.trim().replace(/^https?:\/\//, "")}
          </a>
        ) : (
          <div ref={body} className={cn("break-words whitespace-pre-wrap", open ? "max-h-[60vh] overflow-y-auto" : "line-clamp-3")}>
            {text}
          </div>
        )
      }
      sub={
        link ? (
          "Link"
        ) : long ? (
          <Button variant="link" size="inline" onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? "Show less" : "Show all"}
          </Button>
        ) : (
          "Text"
        )
      }
      actions={
        <>
          <CopyButton text={text} />
          {onRemove && <RemoveButton onClick={onRemove} />}
        </>
      }
    />
  );
}

/**
 * Placeholder rows built on the same classes and line boxes as `Row`, so they can't drift apart.
 * The bars breathe (opacity only) to say the list is still coming.
 */
export function SkeletonRows({ count, actions, subWidth }: { count: number; /** Icon buttons per row. */ actions: number; subWidth: string }) {
  return (
    <ul>
      {Array.from({ length: count }, (_, i) => {
        const style = { animationDelay: `${i * 120}ms` };
        return (
          <li key={i} className={ROW}>
            <Skeleton className="size-[38px] shrink-0 shadow-[var(--edge)]" style={style} />
            <div className={ROW_BODY}>
              <div className="flex h-[1lh] items-center">
                <Skeleton className="h-[0.8em] rounded-full" style={{ ...style, width: `${[58, 42, 50][i % 3]}%` }} />
              </div>
              <div className={ROW_SUB}>
                <div className="flex h-[1lh] items-center">
                  <Skeleton className="h-[0.8em] rounded-full" style={{ ...style, width: subWidth }} />
                </div>
              </div>
            </div>
            <div className={ROW_ACTIONS}>
              {Array.from({ length: actions }, (_, a) => (
                <div key={a} className="grid size-8 place-items-center">
                  <Skeleton className="size-4 rounded-[5px]" style={style} />
                </div>
              ))}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
