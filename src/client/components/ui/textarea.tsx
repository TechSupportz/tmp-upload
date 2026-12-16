import * as React from "react"
import { cn } from "cn"

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field-sizing-content min-h-9 w-full resize-none rounded-md bg-secondary px-3 py-2 text-base outline-none placeholder:text-faint focus:shadow-[inset_0_0_0_1.5px_var(--ring)] disabled:cursor-not-allowed disabled:opacity-35 sm:text-[14px]",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
