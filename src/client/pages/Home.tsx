import { CodeInput } from "@/client/components/CodeInput";
import { checkCode } from "@/client/lib/drops";
import { rise } from "@/client/lib/motion";
import { navigate } from "@/client/lib/router";
import { motion } from "motion/react";
import { useRef } from "react";

export function Home() {
  const code = useRef("");
  return (
    // Rises in when you come back from a drop; App's AnimatePresence skips it on first load.
    <motion.div {...rise()} className="flex min-h-[70dvh] flex-col items-center justify-center lg:min-h-0">
      <h1 className="mb-6 text-[15px] text-muted-foreground lg:mb-8 lg:text-[17px]">Enter a code</h1>
      <CodeInput
        onSubmit={(c) => {
          code.current = c;
          return checkCode(c);
        }}
        onDone={() => navigate(`/d/${code.current}`)}
      />
    </motion.div>
  );
}
