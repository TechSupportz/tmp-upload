import * as React from "react"
import { cn } from "cn"
import { motion } from "motion/react"
import { Switch as SwitchPrimitive } from "radix-ui"

import { SPRING } from "@/client/lib/motion"

/** Controlled only: the thumb springs from `checked`. */
function Switch({
  className,
  checked,
  ...props
}: Omit<React.ComponentProps<typeof SwitchPrimitive.Root>, "defaultChecked"> & {
  checked: boolean
}) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      checked={checked}
      className={cn(
        "peer inline-flex h-[18px] w-[30px] shrink-0 items-center rounded-full p-[2px] transition-colors duration-200 disabled:cursor-not-allowed disabled:opacity-35 data-[state=checked]:bg-primary data-[state=unchecked]:bg-input",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb asChild>
        <motion.span
          data-slot="switch-thumb"
          initial={false}
          animate={{ x: checked ? 12 : 0 }}
          transition={SPRING}
          className="pointer-events-none block size-[14px] rounded-full bg-background"
        />
      </SwitchPrimitive.Thumb>
    </SwitchPrimitive.Root>
  )
}

export { Switch }
