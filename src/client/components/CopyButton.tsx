import { Check, Copy } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useRef, useState } from "react";
import { Button } from "@/client/components/ui/button";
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
      <Button variant="secondary" size="sm" onClick={copy} className={className}>
        {/* Both labels share one grid cell so the button keeps its width. */}
        <span className="grid place-items-center">
          <span className={cn("col-start-1 row-start-1", done && "invisible")}>{label}</span>
          <span className={cn("col-start-1 row-start-1", !done && "invisible")}>Copied</span>
        </span>
      </Button>
    );
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={copy}
      aria-label={done ? "Copied" : "Copy"}
      className={cn("relative", done && "text-foreground", className)}
    >
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={done ? "y" : "n"} {...icon}>
          {done ? <Check className="size-4" strokeWidth={1.8} /> : <Copy className="size-4" strokeWidth={1.5} />}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}
