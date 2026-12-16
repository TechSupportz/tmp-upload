import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Focus comes from the global :focus-visible outline, press feedback from the `press` utility (styles.css).
const buttonVariants = cva(
  "press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md whitespace-nowrap disabled:cursor-default disabled:opacity-35 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary font-medium text-primary-foreground",
        secondary: "bg-secondary font-medium text-secondary-foreground",
        ghost: "text-muted-foreground hover:bg-secondary hover:text-foreground",
        link: "text-muted-foreground hover:text-foreground",
      },
      size: {
        default: "h-[38px] px-[18px] text-sm",
        sm: "h-9 px-3.5 text-[13.5px]",
        icon: "size-8",
        // Sits in running text: takes the surrounding size.
        inline: "",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
