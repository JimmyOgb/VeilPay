"use client";

interface SsrNumberProps {
  value: number | null | undefined;
  format?: Intl.NumberFormatOptions;
  className?: string;
}

/**
 * SSR-safe, light-DOM numeric display:
 * - Always renders plain formatted text inside a standard <span className="tabular-nums">
 *   for both SSR HTML and client renders (never mounts a Shadow DOM custom element).
 * - Guarantees raw HTML, initial paint, hydrated DOM textContent/innerText, and cold-load
 *   snapshots never show blank digits or orphaned unit labels.
 * - Fails closed to "—" if value is null, undefined, or non-finite.
 */
export function SsrNumber({ value, format, className }: SsrNumberProps) {
  const classes = className ? `tabular-nums tnum ${className}` : "tabular-nums tnum";

  if (value === null || value === undefined || !Number.isFinite(value)) {
    return <span className={classes}>—</span>;
  }

  const formatted = new Intl.NumberFormat("en-US", format).format(value);
  return <span className={classes}>{formatted}</span>;
}
