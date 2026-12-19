"use client";

import { CheckCircle2, Radio, XCircle, Clock } from "lucide-react";

export type FailClosedStatus = "verified" | "live" | "failed" | "unverified";

const STYLES: Record<
  FailClosedStatus,
  { wrapper: string; label: string; Icon: typeof CheckCircle2 }
> = {
  verified: {
    wrapper: "border-verified/25 bg-verified-tint text-verified",
    label: "verified",
    Icon: CheckCircle2,
  },
  live: {
    wrapper: "border-verified/25 bg-paper-raised text-verified",
    label: "live",
    Icon: Radio,
  },
  failed: {
    wrapper: "border-rejected/25 bg-rejected-tint text-rejected",
    label: "failed",
    Icon: XCircle,
  },
  unverified: {
    wrapper: "border-pending/25 bg-pending-tint text-pending",
    label: "unverified",
    Icon: Clock,
  },
};

export function StatusBadge({
  status,
  detail,
}: {
  status: FailClosedStatus;
  detail?: string;
}) {
  const { wrapper, label, Icon } = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm border px-2 py-0.5 font-mono text-[11px] font-medium tracking-tight tnum ${wrapper}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span className="uppercase">{label}</span>
      {detail ? <span className="normal-case opacity-90">· {detail}</span> : null}
    </span>
  );
}
