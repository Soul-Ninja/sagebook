import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse rounded-lg border-[2.5px] border-bone bg-muted", className)}
      {...props}
    />
  )
}

export { Skeleton }
