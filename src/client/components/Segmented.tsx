import { motion } from "motion/react";
import { useId } from "react";
import { ToggleGroup, ToggleGroupItem } from "@/client/components/ui/toggle-group";
import { SPRING } from "@/client/lib/motion";

/** A toggle group that always has one choice, marked by a sliding indicator. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  const id = useId();
  return (
    <ToggleGroup
      type="single"
      aria-label={label}
      value={value}
      // Pressing the current choice reports "": keep it selected.
      onValueChange={(v) => v && onChange(v as T)}
      spacing={0.5}
      className="rounded-[9px] bg-secondary p-0.5"
    >
      {options.map((o) => (
        <ToggleGroupItem key={o.value} value={o.value} className="relative rounded-[7px]">
          {o.value === value && (
            <motion.span
              layoutId={id}
              className="absolute inset-0 rounded-[7px] bg-background shadow-[0_1px_2px_rgb(0_0_0/0.06)] dark:shadow-[0_0_0_1px_var(--border)]"
              transition={SPRING}
            />
          )}
          <span className="relative">{o.label}</span>
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
