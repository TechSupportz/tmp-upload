import { motion, useAnimate } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CODE_LENGTH, normalizeCode } from "@/shared/drop";
import { SPRING } from "@/client/lib/motion";
import { cn, prefersReducedMotion } from "@/client/lib/utils";

const SWEEP_STAGGER = 0.045;
/** Checking: boxes breathe left to right. Waits a beat so a fast answer goes straight to sweep/shake. */
const CHECK_DELAY = 0.15;
const CHECK_STAGGER = 0.09;

type Result = { ok: true } | { ok: false; message: string };

/**
 * Six boxes and one ring that glides to the next empty box.
 * Submits itself on the 6th character. Wrong code: shake, keep the code so one char can be fixed.
 * While checking: the ring fades and the boxes breathe in a wave (opacity only).
 * Right code: boxes fill with ink left to right (sweep), then `onDone` fires.
 */
export function CodeInput({
  onSubmit,
  onDone,
}: {
  onSubmit: (code: string) => Promise<Result>;
  onDone: () => void;
}) {
  const [value, setValue] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "checking" | "success" | "rejected">("idle");
  const [ring, setRing] = useState({ x: 0, w: 0, h: 0 });
  const inputRef = useRef<HTMLInputElement>(null);
  const boxes = useRef<(HTMLDivElement | null)[]>([]);
  const [scope, animate] = useAnimate();

  const active = Math.min(value.length, CODE_LENGTH - 1);

  useLayoutEffect(() => {
    const measure = () => {
      const b = boxes.current[active];
      if (b) setRing({ x: b.offsetLeft, w: b.offsetWidth, h: b.offsetHeight });
    };
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, [active]);

  useEffect(() => inputRef.current?.focus(), []);

  async function submit(code: string) {
    setState("checking");
    const res = await onSubmit(code);
    if (res.ok) {
      setState("success");
      navigator.vibrate?.(10);
      const sweep = prefersReducedMotion() ? 0 : (CODE_LENGTH * SWEEP_STAGGER + 0.3) * 1000;
      setTimeout(onDone, sweep);
      return;
    }
    // Rejected: the ring steps away and the code turns red until the next edit.
    setState("rejected");
    setMessage(res.message);
    if (!prefersReducedMotion()) {
      animate(scope.current, { x: [0, -8, 6, -4, 2, 0] }, { duration: 0.4 });
    }
  }

  function onChange(raw: string) {
    if (state === "checking" || state === "success") return;
    setState("idle");
    const next = normalizeCode(raw).slice(0, CODE_LENGTH);
    setValue(next);
    setMessage("");
    if (next.length === CODE_LENGTH && next !== value) void submit(next);
  }

  return (
    <div className="flex flex-col items-center">
      <div ref={scope} aria-busy={state === "checking"} className="relative flex cursor-text gap-2 lg:gap-2.5">
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const ch = value[i];
          const swept = state === "success";
          const checking = state === "checking";
          return (
            <motion.div
              key={i}
              // From wherever the wave is, settle back to full when the answer arrives.
              animate={{ opacity: checking ? [1, 0.4, 1] : 1 }}
              transition={
                checking
                  ? { duration: 1.1, ease: "easeInOut", repeat: Infinity, delay: CHECK_DELAY + i * CHECK_STAGGER }
                  : { duration: 0.2 }
              }
              ref={(el) => {
                boxes.current[i] = el;
              }}
              className={cn(
                "grid h-14 w-11 place-items-center rounded-lg font-mono text-[23px] font-medium sm:h-[66px] sm:w-[54px] sm:text-[29px] lg:h-[80px] lg:w-[66px] lg:rounded-xl lg:text-[35px]",
                "transition-[background-color,color,box-shadow] duration-200",
                ch ? "bg-accent shadow-[var(--edge),inset_0_0_0_1px_var(--border)]" : "bg-secondary shadow-[var(--edge)]",
                state === "rejected" && "text-destructive shadow-[inset_0_0_0_2px_color-mix(in_oklab,var(--destructive)_45%,transparent)]",
                swept && "bg-foreground text-background shadow-none",
              )}
              style={swept && !prefersReducedMotion() ? { transitionDelay: `${i * SWEEP_STAGGER}s` } : undefined}
            >
              {ch && (
                <motion.span
                  key={ch + i}
                  initial={prefersReducedMotion() ? false : { y: 8, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={SPRING}
                >
                  {ch}
                </motion.span>
              )}
            </motion.div>
          );
        })}
        {ring.w > 0 && (
          // Not rendered until measured, so it never grows in from 0×0.
          <motion.div
            aria-hidden
            className="pointer-events-none absolute top-0 left-0 rounded-lg shadow-[inset_0_0_0_3.5px_var(--foreground)] lg:rounded-xl lg:shadow-[inset_0_0_0_4px_var(--foreground)]"
            // All boxes are the same size, so only x moves; width/height just follow resizes.
            style={{ width: ring.w, height: ring.h }}
            initial={false}
            animate={{ x: ring.x, opacity: state === "idle" ? 1 : 0 }}
            transition={SPRING}
          />
        )}
        <input
          ref={inputRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          // The ring always marks the next box, so keep the caret at the end.
          // React skips onSelect when the selection repeats, so pin on click/keys too.
          onSelect={(e) => pinCaret(e.currentTarget)}
          onClick={(e) => pinCaret(e.currentTarget)}
          onKeyUp={(e) => pinCaret(e.currentTarget)}
          onPaste={(e) => {
            e.preventDefault();
            onChange(e.clipboardData.getData("text"));
          }}
          aria-label="Code"
          inputMode="text"
          autoComplete="one-time-code"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          maxLength={16}
          // 16px stops iOS zooming on focus; the input itself is invisible over the boxes.
          className="absolute inset-0 cursor-text text-base caret-transparent opacity-0"
        />
      </div>
      <p role="status" aria-live="polite" className="mt-5 h-5 text-[13.5px] text-destructive lg:text-[15px]">
        {state === "checking" ? <span className="sr-only">Checking</span> : message}
      </p>
    </div>
  );
}

function pinCaret(el: HTMLInputElement) {
  const end = el.value.length;
  if (el.selectionStart !== end || el.selectionEnd !== end) el.setSelectionRange(end, end);
}
