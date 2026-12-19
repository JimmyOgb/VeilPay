"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface CopyButtonProps {
  value: string;
  label?: string;
  toastMessage?: string;
  className?: string;
}

export function CopyButton({
  value,
  label,
  toastMessage,
  className,
}: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      toast.success(toastMessage || "Copied to clipboard", {
        description: value.length > 56 ? `${value.slice(0, 52)}…` : value,
      });
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast.error("Clipboard copy unavailable in this context");
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      aria-label={label ? `Copy ${label}` : "Copy to clipboard"}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-paper-raised px-2 py-1 font-mono text-[11px] text-ink-muted transition-colors hover:border-ink/40 hover:text-ink",
        className
      )}
    >
      {copied ? (
        <Check className="h-3 w-3 text-verified" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
      {label ? <span>{copied ? "Copied" : label}</span> : null}
    </button>
  );
}
