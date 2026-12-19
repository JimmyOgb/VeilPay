"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ShieldCheck, Terminal, Shield, BookOpen } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Overview" },
  { href: "/app", label: "Console" },
  { href: "/proof", label: "ZK Verifier" },
  { href: "/tutorial", label: "Tutorial" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-40 border-b border-ink-800/90 bg-ink-950/85 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-cyan-400/20 to-emerald-400/20 border border-cyan-400/40 flex items-center justify-center">
            <Shield className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="flex flex-col">
            <span className="font-semibold tracking-tight text-slate-100 leading-none">
              VeilPay
            </span>
            <span className="font-mono text-[10px] text-cyan-400/90 mt-0.5">
              STELLAR TESTNET
            </span>
          </div>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {NAV_ITEMS.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                  active
                    ? "bg-ink-800 text-cyan-300 border border-ink-700"
                    : "text-slate-400 hover:text-slate-100 hover:bg-ink-900"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/tutorial"
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-ink-700 bg-ink-900 text-slate-300 hover:text-white transition-colors"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Tutorial</span>
          </Link>
          <Link
            href="/proof"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20 transition-colors"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Verify Proof</span>
            <span className="sm:hidden">Proof</span>
          </Link>
          <Link
            href="/app"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-400 text-ink-950 hover:bg-cyan-300 transition-colors"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Launch App</span>
          </Link>
        </div>
      </div>

      {/* Mobile nav strip */}
      <div className="md:hidden border-t border-ink-800/70 px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`px-3 py-1 rounded-md text-xs font-medium whitespace-nowrap ${
                active
                  ? "bg-ink-800 text-cyan-300 border border-ink-700"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </div>
    </header>
  );
}
