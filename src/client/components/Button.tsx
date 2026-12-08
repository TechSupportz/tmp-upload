import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/client/lib/utils";

const button = cva("press inline-flex items-center justify-center gap-1.5 rounded-md font-medium disabled:cursor-default disabled:opacity-35", {
  variants: {
    variant: {
      primary: "bg-foreground text-background",
      ghost: "bg-secondary text-foreground",
      link: "text-muted-foreground hover:text-foreground",
    },
    size: { md: "h-[38px] px-[18px] text-sm", sm: "h-9 px-3.5 text-[13.5px]", none: "" },
  },
  defaultVariants: { variant: "primary", size: "md" },
});

export function Button({
  variant,
  size,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof button>) {
  return <button className={cn(button({ variant, size }), className)} {...props} />;
}
