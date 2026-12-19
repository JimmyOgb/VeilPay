import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight transition-colors tnum",
  {
    variants: {
      variant: {
        default: "border-hairline-strong bg-paper-sunk text-ink",
        outline: "border-hairline bg-paper-raised text-ink-muted",
        verified: "border-verified/25 bg-verified-tint text-verified",
        rejected: "border-rejected/25 bg-rejected-tint text-rejected",
        pending: "border-pending/25 bg-pending-tint text-pending",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
