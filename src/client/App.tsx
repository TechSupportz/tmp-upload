import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { lazy, Suspense } from "react";
import { normalizeCode } from "@/shared/drop";
import { usePath } from "./lib/router";
import { cn } from "./lib/utils";
import { DropPage } from "./pages/DropPage";
import { Home } from "./pages/Home";

const Owner = lazy(() => import("./pages/Owner").then((m) => ({ default: m.Owner })));

export function App() {
  const path = usePath();
  const drop = path.match(/^\/d\/([^/]+)\/?$/);
  const isOwner = path === "/app" || path.startsWith("/app/");

  const rawCode = drop ? decodeURIComponent(drop[1]!) : "";
  const page = drop ? <DropPage key={normalizeCode(rawCode)} rawCode={rawCode} /> : isOwner ? <Owner /> : <Home />;

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto max-w-[560px] px-4 pt-5 pb-16 sm:px-6 lg:flex lg:min-h-dvh lg:max-w-[720px] lg:flex-col lg:pt-8">
        <nav className="flex items-center justify-between">
          <a href={isOwner ? "/app" : "/"} className="text-sm font-semibold tracking-[-0.01em] lg:text-[15px]">
            /tmp
          </a>
          <a
            href="https://tnitish.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[13px] text-muted-foreground transition-colors hover:text-foreground lg:text-[14px]"
          >
            built by nitish<span className="text-brand">.</span>
          </a>
        </nav>
        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={drop ? "drop" : isOwner ? "app" : "home"}
            // Desktop: code entry and drops sit in the middle of the screen. The owner page is
            // top-anchored: its list loads in and grows, which would re-centre (and jump) the composer.
            className={cn("lg:flex lg:flex-1 lg:flex-col lg:pb-16", isOwner ? "lg:pt-6" : "lg:justify-center")}
            // Leaving: the code lifts away (after the sweep); arriving pages rise in on their own.
            exit={{ opacity: 0, y: -10, transition: { duration: 0.18, ease: "easeIn" } }}
          >
            <Suspense fallback={null}>{page}</Suspense>
          </motion.main>
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
