import { motion } from "motion/react";
import { cn } from "@/client/lib/utils";

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="-my-2 flex items-center gap-2 py-2 text-[13px] text-muted-foreground hover:text-foreground"
    >
      <span
        className={cn(
          "flex h-[18px] w-[30px] items-center rounded-full p-0.5 transition-colors duration-200",
          checked ? "justify-end bg-foreground" : "justify-start bg-border",
        )}
      >
        <motion.span layout transition={{ type: "spring", bounce: 0, duration: 0.3 }} className="size-3.5 rounded-full bg-background" />
      </span>
      {label}
    </button>
  );
}
