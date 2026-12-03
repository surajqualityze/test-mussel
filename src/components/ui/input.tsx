import * as React from "react"
import { cn } from "@/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        // COMPONENT-SYSTEM: 40 px (admin) / 48 px on touch; 16 px text below md avoids iOS zoom.
        "h-12 w-full min-w-0 rounded-sm border border-border-strong bg-surface px-3 text-app-body text-fg transition-colors placeholder:text-fg-subtle file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-label file:text-fg disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger md:h-10 md:text-adm-body",
        className
      )}
      {...props}
    />
  )
}

export { Input }
