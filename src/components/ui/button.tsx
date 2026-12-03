import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// COMPONENT-SYSTEM §1 Button. Variant names stay shadcn-compatible ("default" is our
// `primary`) because other shadcn components call buttonVariants({ variant: "outline" }).
const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-transparent font-medium whitespace-nowrap select-none transition-[background-color,border-color,color,transform] duration-150 ease-out-quart active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-danger [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-accent text-accent-fg hover:bg-accent-hover active:bg-accent-pressed",
        secondary: "border-border-strong bg-surface text-fg hover:bg-bg-subtle",
        outline: "border-fg bg-transparent text-fg hover:bg-bg-subtle",
        ghost: "bg-transparent text-fg hover:bg-bg-subtle",
        destructive: "bg-danger-bg text-danger hover:border-danger-border",
        link: "h-auto rounded-none px-0 text-accent-text underline-offset-4 hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-adm-body-sm",
        default: "h-10 px-4 text-label",
        lg: "h-12 px-5 text-app-body",
        xl: "h-13 px-6 text-app-body",
        icon: "size-10",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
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
