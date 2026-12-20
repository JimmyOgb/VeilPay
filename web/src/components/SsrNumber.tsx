"use client";

import { useEffect, useState } from "react";
import NumberFlow, { type Format } from "@number-flow/react";

interface SsrNumberProps {
  value: number;
  format?: Format;
  className?: string;
}

/**
 * SSR-safe numeric display:
 * - Renders the exact formatted string in server-rendered HTML and on the first
 *   client hydration pass so raw curl/SSR HTML never shows blank digits.
 * - Upgrades to animated NumberFlow after mount for live RPC updates.
 */
export function SsrNumber({ value, format, className }: SsrNumberProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    const formatted = new Intl.NumberFormat("en-US", format).format(value);
    return <span className={className ? `tnum ${className}` : "tnum"}>{formatted}</span>;
  }

  return <NumberFlow value={value} format={format} className={className} />;
}
