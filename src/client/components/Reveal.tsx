import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { CROSSFADE, SKELETON_DELAY, SPRING } from "@/client/lib/motion";

/**
 * Shows `skeleton` until there are children, then swaps them in as one block.
 * If the skeleton was on screen the two cross-fade in place, since they share a layout. If the
 * content beat it, the content rises in instead.
 *
 * The AnimatePresence also shields both from App's `initial={false}`, which would otherwise cancel
 * the entrance of anything that loads after the first paint. `popLayout` lifts the leaving
 * skeleton out of the flow, so the content below settles once.
 */
export function Reveal({
  skeleton,
  id = "content",
  anchor = "left",
  children,
}: {
  skeleton: ReactNode;
  id?: string;
  /** Which edge the leaving skeleton stays pinned to. */
  anchor?: "left" | "right";
  children: ReactNode;
}) {
  const [start] = useState(() => performance.now());
  const waited = performance.now() - start > SKELETON_DELAY * 1000;
  return (
    <div className="relative">
      <AnimatePresence mode="popLayout" anchorX={anchor}>
        {children ? (
          <motion.div
            key={id}
            initial={{ opacity: 0, y: waited ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: CROSSFADE }}
            transition={waited ? CROSSFADE : { ...SPRING, delay: 0.06 }}
          >
            {children}
          </motion.div>
        ) : (
          <motion.div
            key="skeleton"
            aria-busy="true"
            aria-label="Loading"
            initial={{ opacity: 0 }}
            // Waits a beat so a fast load never flashes it.
            animate={{ opacity: 1, transition: { ...SPRING, delay: SKELETON_DELAY } }}
            exit={{ opacity: 0, transition: CROSSFADE }}
          >
            {skeleton}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
