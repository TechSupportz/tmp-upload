import { useEffect, useRef, useState } from "react";
import { MAX_TEXT_BYTES, utf8Bytes } from "@/shared/drop";
import { cn } from "@/client/lib/utils";

/**
 * Drop zone + text box. Files come from drag-and-drop, the picker or a pasted image;
 * text comes from the box or a paste anywhere on the page. Text over the size cap becomes a .txt file.
 */
export function Composer({
  onFiles: emitFiles,
  onText,
  disabled = false,
}: {
  onFiles: (files: File[]) => void;
  onText: (text: string) => void;
  /** While an upload runs: anything added now wouldn't be part of it. */
  disabled?: boolean;
}) {
  const onFiles = (files: File[]) => !disabled && emitFiles(files);
  const [over, setOver] = useState(false);
  const [draft, setDraft] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const depth = useRef(0);

  const addText = (t: string) => {
    if (!t.trim()) return;
    if (disabled) return;
    if (utf8Bytes(t) > MAX_TEXT_BYTES) {
      const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
      onFiles([new File([t], `paste-${stamp}.txt`, { type: "text/plain" })]);
    } else onText(t);
  };

  // Window-level so the zone lights up the instant a file crosses into the page.
  useEffect(() => {
    const hasFiles = (e: DragEvent) => e.dataTransfer?.types.includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current++;
      setOver(true);
    };
    const leave = () => {
      depth.current = Math.max(0, depth.current - 1);
      if (!depth.current) setOver(false);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setOver(false);
      const files = [...(e.dataTransfer?.files ?? [])];
      if (files.length) onFiles(files);
    };
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) {
        e.preventDefault();
        onFiles(files.map(renamePasted));
        return;
      }
      // Pasted text goes into whatever field has focus; only page-level pastes become items.
      const target = e.target as HTMLElement | null;
      if (target?.closest("input, textarea")) return;
      const text = e.clipboardData?.getData("text") ?? "";
      if (text) {
        e.preventDefault();
        addText(text);
      }
    };
    addEventListener("dragenter", enter);
    addEventListener("dragleave", leave);
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    addEventListener("paste", paste);
    return () => {
      removeEventListener("dragenter", enter);
      removeEventListener("dragleave", leave);
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
      removeEventListener("paste", paste);
    };
  });

  return (
    <div className={cn("space-y-2.5 transition-opacity", disabled && "opacity-40")} inert={disabled}>
      <button
        type="button"
        onClick={() => picker.current?.click()}
        className={cn(
          "press w-full rounded-lg border-[1.5px] border-dashed px-6 py-7 text-center text-sm text-muted-foreground [--press-scale:0.99]",
          over ? "border-foreground bg-accent text-foreground" : "hover:border-faint",
        )}
      >
        Drop files or paste anything
        <span className="mt-1 block text-xs text-faint">or click to choose</span>
      </button>
      <input
        ref={picker}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length) onFiles(files);
          e.target.value = "";
        }}
      />
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addText(draft);
          setDraft("");
        }}
      >
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              addText(draft);
              setDraft("");
            }
          }}
          rows={1}
          aria-label="Text or a link"
          placeholder="Text or a link"
          className="field-sizing-content max-h-40 min-h-9 flex-1 resize-none rounded-md bg-secondary px-3 py-2 text-base outline-none sm:text-[14px] placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--foreground)]"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="press h-9 rounded-md bg-secondary px-3.5 text-[13.5px] disabled:opacity-35"
        >
          Add
        </button>
      </form>
    </div>
  );
}

/** Pasted screenshots arrive as "image.png"; give them a dated name. */
function renamePasted(f: File) {
  if (f.name && f.name !== "image.png") return f;
  const ext = f.type.split("/")[1]?.replace("jpeg", "jpg") ?? "bin";
  const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
  return new File([f], `paste-${stamp}.${ext}`, { type: f.type });
}
