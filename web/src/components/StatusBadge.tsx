"use client";

import { CheckCircle2, Radio, XCircle, HelpCircle } from "lucide-react";

export type FailClosedStatus = "verified" | "live" | "failed" | "unverified";

const STYLES: Record<
  FailClosedStatus,
  { wrapper: string; label: string; Icon: typeof CheckCircle2 }
> = {
  verified: {
    wrapper:
      "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    label: "verified",
    Icon: CheckCircle2,
  },
  live: {
    wrapper:
      "border-cyan-400/40 bg-cyan-400/10 text-cyan-300",
    label: "live",
    Icon: Radio,
  },
  failed: {
    wrapper:
      "border-rose-500/40 bg-rose-500/10 text-rose-300",
    label: "failed",
    Icon: XCircle,
  },
  unverified: {
    wrapper:
      "border-amber-500/40 bg-amber-500/10 text-amber-300",
    label: "unverified",
    Icon: HelpCircle,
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
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border font-mono text-[11px] uppercase tracking-wide ${wrapper}`}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{label}</span>
      {detail ? <span className="normal-case opacity-85">· {detail}</span> : null}
    </span>
  );
}
