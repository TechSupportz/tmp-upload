import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { cn } from "@/client/lib/utils";

const icon = {
  initial: { opacity: 0, scale: 0.6 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.6 },
  transition: { type: "spring", bounce: 0, duration: 0.25 },
} as const;

/** Copy icon that becomes a check for 1.2s. `label` renders a text button instead. */
export function CopyButton({ text, label, className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      return;
    }
    navigator.vibrate?.(10);
    setDone(true);
    clearTimeout(t.current);
    t.current = setTimeout(() => setDone(false), 1200);
  }

  if (label) {
    return (
      <button onClick={copy} className={cn("press grid h-9 place-items-center rounded-md bg-secondary px-3.5 text-[13.5px]", className)}>
        {/* Both labels share one grid cell so the button keeps its width. */}
        <span className={cn("col-start-1 row-start-1", done && "invisible")}>{label}</span>
        <span className={cn("col-start-1 row-start-1", !done && "invisible")}>Copied</span>
      </button>
    );
  }

  return (
    <button
      onClick={copy}
      aria-label={done ? "Copied" : "Copy"}
      className={cn(
        "press relative grid size-8 place-items-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground",
        done && "text-foreground",
        className,
      )}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={done ? "y" : "n"} {...icon}>
          {done ? <Check className="size-4" strokeWidth={1.8} /> : <Copy className="size-4" strokeWidth={1.5} />}
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
