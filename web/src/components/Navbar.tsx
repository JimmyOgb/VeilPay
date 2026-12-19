"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { RPC_URL } from "@/lib/config";

const NAV_LINKS = [
  { href: "/app", label: "App" },
  { href: "/proof", label: "Proof" },
  { href: "/tutorial", label: "Tutorial" },
];

const GITHUB_URL = "https://github.com/JimmyOgb/VeilPay";

export function Navbar() {
  const pathname = usePathname();
  const [latestLedger, setLatestLedger] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function pollLedger() {
      try {
        const res = await fetch(RPC_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            jsonrpc: "2.0",
            id: 1,
            method: "getLatestLedger",
          }),
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          result?: { sequence?: number };
        };
        if (active && typeof json.result?.sequence === "number") {
          setLatestLedger(json.result.sequence);
        }
      } catch {
        // Silent fail-closed: pill stays on "Testnet" without fabricating a ledger number
      }
    }
    void pollLedger();
    return () => {
      active = false;
    };
  }, []);

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-paper/95 backdrop-blur-sm">
      <div className="max-w-[1160px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <Link
            href="/"
            className="font-mono text-sm font-semibold tracking-[0.18em] text-ink shrink-0"
          >
            VEILPAY
          </Link>

          <nav className="hidden md:flex items-center gap-1" aria-label="Primary">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2.5 py-1 rounded-sm text-xs font-medium transition-colors ${
                    active
                      ? "bg-paper-sunk text-ink border border-hairline-strong"
                      : "text-ink-muted hover:text-ink"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm text-xs font-medium text-ink-muted hover:text-ink transition-colors"
            >
              GitHub
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </nav>
        </div>

        {/* Live Testnet Ledger Pill */}
        <div className="inline-flex items-center gap-2 rounded-sm border border-hairline bg-paper-raised px-2.5 py-1 font-mono text-[11px] text-ink-muted tnum shrink-0">
          <span className="h-1.5 w-1.5 rounded-full bg-verified animate-pulse-dot" />
          <span className="hidden sm:inline">Stellar Testnet</span>
          <span className="sm:hidden">Testnet</span>
          {latestLedger ? (
            <>
              <span className="text-hairline-strong">·</span>
              <span className="text-ink font-medium">#{latestLedger}</span>
            </>
          ) : null}
        </div>
      </div>

      {/* Compact mobile nav bar */}
      <div className="md:hidden border-t border-hairline px-4 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {NAV_LINKS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-2.5 py-1 rounded-sm text-xs font-medium ${
                  active
                    ? "bg-paper-sunk text-ink border border-hairline-strong"
                    : "text-ink-muted hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
        <a
          href={GITHUB_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-ink-muted hover:text-ink"
        >
          GitHub
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </header>
  );
}
