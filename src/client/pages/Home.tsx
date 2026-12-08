import { CodeInput } from "@/client/components/CodeInput";
import { checkCode } from "@/client/lib/drops";
import { navigate } from "@/client/lib/router";
import { useRef } from "react";

export function Home() {
  const code = useRef("");
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center lg:min-h-0">
      <h1 className="mb-6 text-[15px] text-muted-foreground lg:mb-8 lg:text-[17px]">Enter a code</h1>
      <CodeInput
        onSubmit={(c) => {
          code.current = c;
          return checkCode(c);
        }}
        onDone={() => navigate(`/d/${code.current}`)}
      />
    </div>
  );
}
