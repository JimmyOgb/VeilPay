"use client";

import * as React from "react";
import { useRef } from "react";
import {
  Landmark,
  TrendingUp,
  Lock,
  Cpu,
  ShieldCheck,
  ArrowDown,
} from "lucide-react";
import { AnimatedBeam } from "@/components/magicui/animated-beam";
import { STROOPS_PER_XLM } from "@/lib/config";
import type { LiveSystemSnapshot } from "@/lib/soroban";

interface VeilPayArchitectureBeamProps {
  snapshot: LiveSystemSnapshot | null;
  loading: boolean;
  error: string | null;
}

function stroopsToShortXlm(stroops: string | undefined): string {
  if (!stroops) return "—";
  const val = Number(BigInt(stroops)) / STROOPS_PER_XLM;
  return `${val.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} XLM`;
}

/**
 * Single showpiece visual on `/`:
 * Hairline SVG architecture beam tracing live Testnet data through
 * TreasuryVault → Blend v2 + PayrollToken (C0, C1, C2) → IncomeVerifier (BN254) → Zero-Wallet Verifier.
 * Desktop uses a 4-column horizontal beam graph; mobile (< md) uses a compact vertical stack
 * with zero horizontal overflow at 390x844.
 */
export function VeilPayArchitectureBeam({
  snapshot,
  loading,
  error,
}: VeilPayArchitectureBeamProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const vaultRef = useRef<HTMLDivElement>(null);
  const blendRef = useRef<HTMLDivElement>(null);
  const tokenRef = useRef<HTMLDivElement>(null);
  const verifierRef = useRef<HTMLDivElement>(null);
  const judgeRef = useRef<HTMLDivElement>(null);

  const depositedLabel = snapshot
    ? stroopsToShortXlm(snapshot.vault.totalDeposited)
    : error
      ? "RPC error"
      : loading
        ? "Syncing…"
        : "—";

  const deployedLabel = snapshot
    ? stroopsToShortXlm(snapshot.vault.deployedPrincipal)
    : error
      ? "RPC error"
      : loading
        ? "Syncing…"
        : "—";

  const receiptsLabel = snapshot
    ? `${snapshot.employeePeriodCount} anchored (C0–C${Math.max(0, snapshot.employeePeriodCount - 1)})`
    : error
      ? "RPC error"
      : loading
        ? "Syncing…"
        : "—";

  const attestationLabel = snapshot?.attestation
    ? `≥ ${Number(snapshot.attestation.threshold).toLocaleString()} · #${snapshot.attestation.verifiedAtLedger}`
    : error
      ? "Fail-closed"
      : loading
        ? "Syncing…"
        : "Unverified";

  return (
    <div className="rounded-md border border-hairline bg-paper-raised">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-2.5">
        <span className="eyebrow">Live Settlement &amp; Proof Topology</span>
        <span className="provenance">
          {snapshot
            ? `live · soroban-testnet.stellar.org · ledger #${snapshot.latestLedger}`
            : error
              ? "fail-closed · rpc unavailable"
              : "syncing · soroban-testnet.stellar.org"}
        </span>
      </div>

      {/* Desktop / Tablet horizontal Animated Beam graph */}
      <div
        ref={containerRef}
        className="relative hidden md:grid md:grid-cols-4 items-center gap-6 px-6 py-8 overflow-hidden"
      >
        {/* Column 1: TreasuryVault */}
        <div className="relative z-10 flex justify-center">
          <div
            ref={vaultRef}
            className="w-full max-w-[205px] rounded-md border border-hairline-strong bg-paper px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span>01 · FLOAT</span>
              <Landmark className="h-3.5 w-3.5 text-ink" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">
              TreasuryVault
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-ink tnum">
              {depositedLabel}
            </div>
            <div className="provenance mt-1">SEP-41 XLM SAC</div>
          </div>
        </div>

        {/* Column 2: Blend v2 + PayrollToken */}
        <div className="relative z-10 flex flex-col items-center gap-5">
          <div
            ref={blendRef}
            className="w-full max-w-[215px] rounded-md border border-verified/30 bg-paper px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-verified">
              <span>02A · YIELD</span>
              <TrendingUp className="h-3.5 w-3.5" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">
              Blend v2 Pool
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-verified tnum">
              {deployedLabel}
            </div>
            <div className="provenance mt-1">Idle cash earning yield</div>
          </div>

          <div
            ref={tokenRef}
            className="w-full max-w-[215px] rounded-md border border-hairline-strong bg-paper px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
              <span>02B · PRIVATE</span>
              <Lock className="h-3.5 w-3.5 text-ink" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">
              PayrollToken
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-ink tnum">
              {receiptsLabel}
            </div>
            <div className="provenance mt-1">OZ v0.8.0 + Grumpkin</div>
          </div>
        </div>

        {/* Column 3: IncomeVerifier */}
        <div className="relative z-10 flex justify-center">
          <div
            ref={verifierRef}
            className="w-full max-w-[210px] rounded-md border border-hairline-strong bg-paper px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-pending">
              <span>03 · BN254 ZK</span>
              <Cpu className="h-3.5 w-3.5" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">
              IncomeVerifier
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-ink tnum">
              UltraHonk · {snapshot ? `${snapshot.vkLen} B VK` : "14,592 B"}
            </div>
            <div className="provenance mt-1">Protocol 30 pairing</div>
          </div>
        </div>

        {/* Column 4: Zero-Wallet Verifier */}
        <div className="relative z-10 flex justify-center">
          <div
            ref={judgeRef}
            className="w-full max-w-[210px] rounded-md border border-verified/35 bg-verified-tint/45 px-3.5 py-3"
          >
            <div className="flex items-center justify-between text-[11px] font-mono text-verified">
              <span>04 · VERIFIED</span>
              <ShieldCheck className="h-3.5 w-3.5" />
            </div>
            <div className="mt-1.5 text-sm font-semibold text-ink">
              Zero-Wallet Verifier
            </div>
            <div className="mt-1 font-mono text-xs font-medium text-verified tnum">
              {attestationLabel}
            </div>
            <div className="provenance mt-1">Landlords · lenders · RPC</div>
          </div>
        </div>

        {/* Hairline SVG Beams with restrained ochre → emerald pulse */}
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={vaultRef}
          toRef={blendRef}
          curvature={24}
          duration={4.8}
          delay={0}
          gradientStartColor="#B45309"
          gradientStopColor="#15803D"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={vaultRef}
          toRef={tokenRef}
          curvature={-24}
          duration={4.8}
          delay={0.5}
          gradientStartColor="#B45309"
          gradientStopColor="#111110"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={tokenRef}
          toRef={verifierRef}
          curvature={-12}
          duration={4.6}
          delay={1.0}
          gradientStartColor="#B45309"
          gradientStopColor="#15803D"
        />
        <AnimatedBeam
          containerRef={containerRef}
          fromRef={verifierRef}
          toRef={judgeRef}
          curvature={0}
          duration={4.2}
          delay={1.5}
          gradientStartColor="#B45309"
          gradientStopColor="#15803D"
        />
      </div>

      {/* Mobile compact vertical flow (zero horizontal overflow at 390x844) */}
      <div className="md:hidden p-4 space-y-2.5">
        {[
          {
            step: "01 · FLOAT",
            title: "TreasuryVault",
            value: depositedLabel,
            sub: "SEP-41 XLM SAC",
            accent: "default",
          },
          {
            step: "02A · YIELD",
            title: "Blend v2 Pool",
            value: deployedLabel,
            sub: "Idle cash earning live yield",
            accent: "verified",
          },
          {
            step: "02B · PRIVATE",
            title: "PayrollToken",
            value: receiptsLabel,
            sub: "OZ v0.8.0 confidential + Grumpkin receipts",
            accent: "default",
          },
          {
            step: "03 · BN254 ZK",
            title: "IncomeVerifier",
            value: snapshot ? `UltraHonk · ${snapshot.vkLen} B VK` : "UltraHonk · 14,592 B",
            sub: "Protocol 30 BN254 pairing check",
            accent: "pending",
          },
          {
            step: "04 · VERIFIED",
            title: "Zero-Wallet Verifier",
            value: attestationLabel,
            sub: "Landlords, lenders & live RPC simulation",
            accent: "verified",
          },
        ].map((node, index, arr) => (
          <div key={node.step}>
            <div
              className={`rounded-md border px-3.5 py-2.5 ${
                node.accent === "verified"
                  ? "border-verified/30 bg-verified-tint/30"
                  : "border-hairline-strong bg-paper"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] text-ink-muted">
                  {node.step}
                </span>
                <span
                  className={`font-mono text-xs font-medium tnum ${
                    node.accent === "verified"
                      ? "text-verified"
                      : node.accent === "pending"
                        ? "text-pending"
                        : "text-ink"
                  }`}
                >
                  {node.value}
                </span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  {node.title}
                </span>
                <span className="provenance truncate">{node.sub}</span>
              </div>
            </div>
            {index < arr.length - 1 && (
              <div className="flex justify-center py-0.5 text-ink-faint">
                <ArrowDown className="h-3.5 w-3.5" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
