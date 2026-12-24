"use client";

import { useState } from "react";
import Link from "next/link";
import { SsrNumber } from "@/components/SsrNumber";
import { toast } from "sonner";
import {
  ArrowRight,
  ExternalLink,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import {
  PHASE1_EVIDENCE,
  PHASE1_PROOF_FIXTURE,
  PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
  STROOPS_PER_XLM,
  TESTNET_CONFIG,
  explorerContractUrl,
  explorerTxUrl,
  formatUtcTime,
  shortAddress,
} from "@/lib/config";
import { DEPLOYED_CONTRACT_LIST } from "@/lib/contracts";
import {
  fetchLiveSystemSnapshot,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import { StatusBadge } from "@/components/StatusBadge";
import { CopyButton } from "@/components/CopyButton";
import { VeilPayArchitectureBeam } from "@/components/VeilPayArchitectureBeam";
import { BlendYieldCard } from "@/components/BlendYieldCard";
import { InView } from "@/components/motion/InView";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

function stroopsToNumber(stroops: string | undefined): number | null {
  if (!stroops) return null;
  return Number(BigInt(stroops)) / STROOPS_PER_XLM;
}

export function HomeClient({
  initialSnapshot,
  initialError,
}: {
  initialSnapshot: LiveSystemSnapshot | null;
  initialError: string | null;
}) {
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(
    initialSnapshot
  );
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(initialError);

  async function loadTelemetry() {
    setRefreshing(true);
    setError(null);
    try {
      const data = await fetchLiveSystemSnapshot();
      setSnapshot(data);
      toast.success(`Synced Stellar Testnet · ledger #${data.latestLedger}`, {
        description: "Live RPC read from soroban-testnet.stellar.org",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error("Live RPC refresh failed (fail-closed)", {
        description: msg,
      });
    } finally {
      setRefreshing(false);
    }
  }

  const depositedXlm = stroopsToNumber(snapshot?.vault.totalDeposited);
  const deployedXlm = stroopsToNumber(snapshot?.vault.deployedPrincipal);
  const proofBytesLen = Math.floor(PHASE1_PROOF_FIXTURE.proof_hex.length / 2);

  const onlyHereItems = [
    {
      num: "01",
      title: "Treasury float earns Blend v2 yield until payday",
      summary:
        "Employer deposits plain SEP-41 XLM into TreasuryVault and supplies idle cash into the live Blend Capital v2 Testnet pool until payroll executes.",
      proofLabel: "Blend v2 Supply Tx",
      tx: PHASE1_EVIDENCE.transactions.step1_deploy_blend_v2,
      provenance: "evidence/phase1-testnet-e2e.json · step1_deploy_blend_v2",
    },
    {
      num: "02",
      title: "Smart Account enforces allowlists & rolling cycle caps live",
      summary:
        "EmployerSmartAccount authorizes transfers via __check_auth -> PayrollPolicy::enforce: Rule #1 enforces recipient allowlisting on encrypted PayrollToken::confidential_transfer (amounts stay hidden in Grumpkin Pedersen commitments), while Rule #2 enforces rolling cycle spend caps (10,000 units) on plaintext transfer/deposit calls.",
      proofLabel: "Live Enforce Tx",
      tx: "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86",
      provenance: "evidence/phase4-audit-closure.json · Rule #1 confidential_transfer",
    },
    {
      num: "03",
      title: "Confidential paydays anchor 4 immutable Grumpkin receipts (C0–C3)",
      summary:
        "PayrollToken hides every contractor salary on-chain while PayrollHooks::on_transfer writes a 64-byte Pedersen commitment per payday: 4 anchored receipts (C0–C3), with Periods 1–3 feeding the N = 3 ZK income proof and Period #4 (C3) settled via EmployerSmartAccount Rule #1.",
      proofLabel: "Period 3 Receipt Tx",
      tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_3,
      provenance: "evidence/phase1-testnet-e2e.json · step3_payroll_period_3",
    },
    {
      num: "04",
      title: "Zero-wallet BN254 UltraHonk income verification with KYB issuer check",
      summary:
        "Contractors prove locally in browser WASM (zero server witness exposure), and landlords or lenders verify the 14,592-byte Noir UltraHonk proof on IncomeVerifier v2—enforcing BN254 pairings, KYB-registered employer provenance, anti-wash rejection, and receipt recency.",
      proofLabel: "IncomeVerifier v2 Tx",
      tx: PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
      provenance: "evidence/phase9-income-verifier-v2.json · verify_income_proof",
    },
  ];

  const comparisonRows = [
    {
      dimension: "Salary privacy",
      plain: "Every payout amount is permanently public on block explorers.",
      veilpay:
        "Hidden via OpenZeppelin v0.8.0 Confidential Tokens; only Grumpkin commitments anchor on-chain.",
    },
    {
      dimension: "Idle payroll cash",
      plain: "Sits idle at 0% APY or incurs 3–7% wire and FX fees.",
      veilpay: "Earns live Blend Capital v2 yield until the exact payday ledger.",
    },
    {
      dimension: "Treasury guardrails",
      plain: "Single hot key can drain the entire balance to any address.",
      veilpay:
        "Rule #1 enforces recipient allowlisting on encrypted confidential_transfer; Rule #2 enforces rolling 10,000-unit spend caps on plaintext flows.",
    },
    {
      dimension: "Proof of income",
      plain: "Forgeable PDF paystubs or exposing an entire wallet history.",
      veilpay:
        "One-click 14,592 B Noir UltraHonk proof verified on-chain via BN254—zero wallet needed.",
    },
  ];

  const loadBearingPrimitives = [
    {
      primitive: "OpenZeppelin v0.8.0 Confidential Tokens",
      role: "Hides salary amounts on-chain while logging an immutable cryptographic receipt for every payday.",
      ifRemoved:
        "Every contractor's exact salary leaks publicly on-chain, making real-world payroll impossible.",
      contract: "PayrollToken",
      id: TESTNET_CONFIG.contracts.payroll_token,
    },
    {
      primitive: "Blend Capital v2 Yield Pool",
      role: "Puts idle company payroll cash to work earning live on-chain yield until payday, then recalls it automatically.",
      ifRemoved:
        "Company treasury cash sits idle at 0% and VeilPay loses its 10% yield-share revenue stream.",
      contract: "TreasuryVault + Blend v2",
      id: TESTNET_CONFIG.contracts.treasury_vault,
    },
    {
      primitive: "OpenZeppelin v0.8.0 Smart Accounts & Policies",
      role: "Enforces explicit recipient allowlisting on encrypted confidential_transfer (Rule #1) and rolling 10,000-unit spend caps on plaintext flows (Rule #2) before funds can move.",
      ifRemoved:
        "A compromised payroll runner or bug could drain the entire treasury to an unknown address.",
      contract: "PayrollPolicy + SmartAccount",
      id: TESTNET_CONFIG.contracts.payroll_policy,
    },
    {
      primitive: "Protocol 30 BN254 + Noir UltraHonk Verifier",
      role: "Lets remote workers prove their 3-period income locally in browser WASM and verify it on-chain against KYB-registered employer receipts without revealing exact paychecks.",
      ifRemoved:
        "Workers are stuck with forgeable PDF paystubs—or forced to expose their full private salary history.",
      contract: "IncomeVerifier v2",
      id: TESTNET_CONFIG.contracts.income_verifier,
    },
  ];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6">
      {/* Hero */}
      <section className="pt-10 pb-10 sm:pt-14 sm:pb-12 space-y-8">
        <div className="max-w-3xl space-y-5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="eyebrow">Stellar Testnet · Zero-Wallet Verifiable</span>
            {error || !snapshot ? (
              <StatusBadge status="unverified" detail="rpc-error" />
            ) : (
              <StatusBadge
                status="verified"
                detail={`Last synced · Ledger #${snapshot.latestLedger} · ${formatUtcTime(snapshot.fetchedAtUtc)}`}
              />
            )}
          </div>

          <h1 className="font-display text-4xl sm:text-6xl font-normal tracking-tight text-ink leading-[1.06]">
            Salaries stay private.{" "}
            <span className="italic">Proof of income</span> stays verifiable.
          </h1>

          <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-2xl">
            VeilPay lets global teams pay remote contractors on Stellar without exposing
            salaries on a public ledger, while idle payroll cash earns live Blend Capital v2
            yield until payday. Workers can prove they earn above a threshold to landlords or
            lenders in one click—with zero wallet required and zero exact paychecks revealed.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button asChild size="lg">
              <Link href="/proof">
                Verify live proof
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/app?mode=interactive">
                Try live deposit &amp; confidential transfer
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/app">Open console</Link>
            </Button>
            <button
              type="button"
              onClick={loadTelemetry}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 font-mono text-xs text-ink-muted hover:text-ink transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span>Refresh Live RPC</span>
            </button>
          </div>
          <p className="text-xs text-ink-muted font-mono">
            Open Live Write Paths: TreasuryVault::deposit_float + Permissionless
            PayrollToken::confidential_transfer (anchors a new on-chain receipt)
          </p>
        </div>

        {/* Fail-closed RPC alert if Testnet RPC errors */}
        {error && (
          <div className="rounded-md border border-rejected/30 bg-rejected-tint px-4 py-3 text-xs text-rejected flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold">
                Live Stellar Testnet RPC Read Failed (Fail-Closed)
              </div>
              <div className="font-mono text-[11px] mt-0.5 break-all">{error}</div>
            </div>
          </div>
        )}

        {/* Single Showpiece Visual: Magic UI Animated Beam */}
        <VeilPayArchitectureBeam snapshot={snapshot} error={error} />

        {/* Editorial Metric Strip with Provenance under every metric */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-hairline rounded-md bg-paper-raised divide-y sm:divide-y-0 sm:divide-x divide-hairline overflow-hidden">
          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="eyebrow">Treasury Float</div>
            <div className="font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums tnum">
              {depositedXlm !== null ? (
                <>
                  <SsrNumber
                    value={depositedXlm}
                    format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                  />{" "}
                  <span className="text-xs font-normal text-ink-muted">XLM</span>
                </>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span>—</span>
                  <StatusBadge status="unverified" detail="rpc-error" />
                </span>
              )}
            </div>
            <div className="provenance truncate">
              {snapshot
                ? `live · soroban-testnet · #${snapshot.latestLedger}`
                : "unverified · rpc-error"}
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="eyebrow">Blend v2 Float</div>
            <div className="font-mono text-lg sm:text-xl font-semibold text-verified tabular-nums tnum">
              {deployedXlm !== null ? (
                <>
                  <SsrNumber
                    value={deployedXlm}
                    format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                  />{" "}
                  <span className="text-xs font-normal text-verified/80">XLM</span>
                </>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-1.5 text-ink">
                  <span>—</span>
                  <StatusBadge status="unverified" detail="rpc-error" />
                </span>
              )}
            </div>
            <div className="provenance truncate">
              {snapshot
                ? `live · Blend v2 pool · ${shortAddress(TESTNET_CONFIG.blend_v2_pool, 4, 4)}`
                : "unverified · rpc-error"}
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="eyebrow">Anchored Receipts</div>
            <div className="font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums tnum">
              {snapshot && snapshot.employeePeriodCount !== null ? (
                <>
                  <span className="tabular-nums tnum">
                    {snapshot.employeePeriodCount.toLocaleString("en-US")}
                  </span>{" "}
                  <span className="text-xs font-normal text-ink-muted">
                    {snapshot.employeePeriodCount > 0
                      ? `receipts (C0–C${snapshot.employeePeriodCount - 1})`
                      : "receipts"}
                  </span>
                </>
              ) : (
                <span className="inline-flex flex-wrap items-center gap-1.5">
                  <span>—</span>
                  <StatusBadge status="unverified" detail="rpc-error" />
                </span>
              )}
            </div>
            <div className="provenance truncate">
              {snapshot && snapshot.employeePeriodCount !== null
                ? "live · PayrollToken · 3-period ZK window (1–3)"
                : "unverified · rpc-error"}
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2">
            <div className="eyebrow">UltraHonk Proof</div>
            <div className="font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums tnum">
              <span className="tabular-nums tnum">
                {proofBytesLen.toLocaleString("en-US")}
              </span>{" "}
              <span className="text-xs font-normal text-ink-muted">B proof</span>
            </div>
            <div className="provenance truncate">
              {snapshot?.attestation
                ? `verified · ledger #${snapshot.attestation.verifiedAtLedger}`
                : "evidence/phase1-testnet-e2e.json"}
            </div>
          </div>

          <div className="p-4 flex flex-col justify-between gap-2 col-span-2 sm:col-span-1">
            <div className="eyebrow">Contract Tests</div>
            <div className="font-mono text-lg sm:text-xl font-semibold text-ink tabular-nums tnum">
              <span className="tabular-nums tnum">28</span>
              <span className="text-ink-muted">/28</span>{" "}
              <span className="text-xs font-normal text-ink-muted">tests</span>
            </div>
            <div className="provenance truncate">cargo test --workspace</div>
          </div>
        </div>

        {/* Live Blend v2 Principal vs. Accrued Yield Readout */}
        <BlendYieldCard snapshot={snapshot} error={error} />
      </section>

      <Separator />

      {/* "Only here" (01 / 02 / 03 / 04) Editorial Index */}
      <InView>
        <section className="py-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="eyebrow">Only Here · 01 — 04</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-ink mt-1">
                Every mechanism anchored to a live Stellar Testnet transaction.
              </h2>
            </div>
            <span className="provenance">
              evidence/phase1-testnet-e2e.json + phase4-audit-closure.json
            </span>
          </div>

          <div className="border-t border-hairline divide-y divide-hairline">
            {onlyHereItems.map((item) => (
              <div
                key={item.num}
                className="py-5 grid md:grid-cols-12 gap-4 items-start"
              >
                <div className="md:col-span-1 font-mono text-xs font-semibold text-ink-muted pt-0.5 tnum">
                  {item.num}
                </div>
                <div className="md:col-span-7 space-y-1.5">
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm text-ink-muted leading-relaxed">
                    {item.summary}
                  </p>
                  <div className="provenance pt-0.5">{item.provenance}</div>
                </div>
                <div className="md:col-span-4 flex flex-wrap md:justify-end items-center gap-2 pt-0.5">
                  <a
                    href={explorerTxUrl(item.tx)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-paper-raised px-2.5 py-1 font-mono text-[11px] text-ink hover:border-ink/40 transition-colors tnum"
                  >
                    <span>
                      {item.proofLabel}: {shortAddress(item.tx, 6, 4)}
                    </span>
                    <ExternalLink className="h-3 w-3 text-ink-muted" />
                  </a>
                  <CopyButton
                    value={item.tx}
                    toastMessage={`Copied ${item.proofLabel} hash`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </InView>

      <Separator />

      {/* Plain Public Payroll vs. VeilPay Comparison Table */}
      <InView>
        <section className="py-12 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="eyebrow">Side-by-Side Comparison</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-ink mt-1">
                Plain public payroll vs. VeilPay
              </h2>
            </div>
            <span className="provenance">
              Live Testnet contracts &amp; real BN254 UltraHonk income proofs
            </span>
          </div>

          <div className="rounded-md border border-hairline bg-paper-raised">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[180px]">Dimension</TableHead>
                  <TableHead>Plain Public Payroll / Wires</TableHead>
                  <TableHead>VeilPay on Stellar</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {comparisonRows.map((row) => (
                  <TableRow key={row.dimension}>
                    <TableCell className="font-medium text-ink whitespace-nowrap">
                      {row.dimension}
                    </TableCell>
                    <TableCell className="text-ink-muted">{row.plain}</TableCell>
                    <TableCell className="text-ink font-medium">{row.veilpay}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </InView>

      <Separator />

      {/* Load-Bearing Stellar 2026 Primitives Table */}
      <InView>
        <section className="py-12 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="eyebrow">Load-Bearing Architecture</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-ink mt-1">
                Why each Stellar 2026 primitive is essential
              </h2>
            </div>
            <span className="provenance">
              deployments/testnet.json · 4 core primitives
            </span>
          </div>

          <div className="rounded-md border border-hairline bg-paper-raised">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Stellar 2026 Primitive</TableHead>
                  <TableHead>What It Does</TableHead>
                  <TableHead>What Breaks If Removed</TableHead>
                  <TableHead className="whitespace-nowrap">Live Contract</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadBearingPrimitives.map((row) => (
                  <TableRow key={row.primitive}>
                    <TableCell className="font-semibold text-ink">
                      {row.primitive}
                    </TableCell>
                    <TableCell className="text-ink-muted">{row.role}</TableCell>
                    <TableCell className="text-rejected">{row.ifRemoved}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <a
                        href={explorerContractUrl(row.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-ink underline-offset-4 hover:underline tnum"
                      >
                        {row.contract} ({shortAddress(row.id, 4, 4)})
                        <ExternalLink className="h-3 w-3 text-ink-muted" />
                      </a>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </section>
      </InView>

      <Separator />

      {/* Sustainable Business Model */}
      <InView>
        <section className="py-12 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <div className="eyebrow">Sustainable Business Model</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-ink mt-1">
                Who pays for VeilPay—and why
              </h2>
            </div>
            <span className="provenance">
              SaaS + Blend v2 yield share + x402-ready verification API
            </span>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-md border border-hairline bg-paper-raised p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  1. Employers (Global Teams &amp; DAOs)
                </h3>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm border border-hairline-strong bg-paper-sunk text-ink tnum">
                  $8–$15 / contractor / mo + Yield Share
                </span>
              </div>
              <p className="text-sm text-ink-muted leading-relaxed">
                Flat <strong className="text-ink">$8–$15/active contractor/month</strong> plus a
                small share of Blend v2 treasury float yield. Employers save{" "}
                <strong className="text-verified">80%+</strong> compared to 3–7% international
                wire and FX fees while keeping payroll confidential on-chain.
              </p>
              <div className="provenance">
                revenue anchor · TreasuryVault + Blend Capital v2
              </div>
            </div>

            <div className="rounded-md border border-hairline bg-paper-raised p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  2. Verifiers (Landlords, Lenders, Visa Desks)
                </h3>
                <span className="font-mono text-[11px] px-2 py-0.5 rounded-sm border border-verified/25 bg-verified-tint text-verified tnum">
                  $0.50 – $2.00 / Attestation (x402-Ready)
                </span>
              </div>
              <p className="text-sm text-ink-muted leading-relaxed">
                Pay-per-verification API (<strong className="text-ink">$0.50–$2.00</strong> per
                attestation, x402-ready) replacing slow HR letters and forgeable PDF paystubs
                with instant, cryptographically anchored income proofs.
              </p>
              <div className="provenance">
                revenue anchor · IncomeVerifier + GET /api/attestation
              </div>
            </div>
          </div>
        </section>
      </InView>

      <Separator />

      {/* Clean 9-Contract Registry Table */}
      <InView>
        <section className="py-12 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="eyebrow">Zero-Config Testnet Registry</div>
              <h2 className="font-display text-2xl sm:text-3xl font-normal text-ink mt-1">
                All 9 deployed Stellar Testnet contracts
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge status="live" detail="9 contracts · 30d TTL" />
              <span className="provenance">web/src/lib/contracts.ts</span>
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-paper-raised">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Contract</TableHead>
                  <TableHead>Layer</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contract ID</TableHead>
                  <TableHead className="text-right">Inspect</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {DEPLOYED_CONTRACT_LIST.map((c) => (
                  <TableRow key={c.key}>
                    <TableCell className="font-semibold text-ink whitespace-nowrap">
                      {c.name}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-ink-muted whitespace-nowrap">
                      {c.category}
                    </TableCell>
                    <TableCell className="text-ink-muted">{c.role}</TableCell>
                    <TableCell className="font-mono text-xs text-ink whitespace-nowrap tnum">
                      {shortAddress(c.id, 8, 6)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <CopyButton
                          value={c.id}
                          toastMessage={`Copied ${c.name} contract ID`}
                        />
                        <a
                          href={explorerContractUrl(c.id)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Inspect ${c.name} on Stellar Expert`}
                          className="inline-flex items-center gap-1 rounded-sm border border-hairline-strong bg-paper-raised px-2 py-1 font-mono text-[11px] text-ink-muted hover:border-ink/40 hover:text-ink transition-colors"
                        >
                          <span>Explorer</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="provenance">
            deployments/testnet.json · rpc {TESTNET_CONFIG.rpc_url}
          </div>
        </section>
      </InView>
    </div>
  );
}
