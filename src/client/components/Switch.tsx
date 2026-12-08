import { motion } from "motion/react";
import { SPRING } from "@/client/lib/motion";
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
          "flex h-[18px] w-[30px] items-center rounded-full p-[2px] transition-colors duration-200",
          checked ? "bg-foreground" : "bg-border",
        )}
      >
        <motion.span initial={false} animate={{ x: checked ? 12 : 0 }} transition={SPRING} className="size-[14px] rounded-full bg-background" />
      </span>
      {label}
    </button>
  );
}
