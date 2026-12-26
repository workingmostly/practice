import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("animate-pulse motion-reduce:animate-none rounded-md bg-foreground/[0.07] dark:bg-foreground/10", className)}
      {...props}
    />
  )
}

export { Skeleton }
