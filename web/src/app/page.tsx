"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ExternalLink,
  Lock,
  TrendingUp,
  ShieldCheck,
  Building2,
  FileCheck2,
  RefreshCw,
  AlertTriangle,
  BookOpen,
} from "lucide-react";
import {
  DEMO_CONTRACTOR_ADDRESS,
  PHASE1_EVIDENCE,
  TESTNET_CONFIG,
  explorerContractUrl,
  explorerTxUrl,
  formatRawStroops,
  formatStroopsToXlm,
  shortAddress,
} from "@/lib/config";
import { DEPLOYED_CONTRACT_LIST } from "@/lib/contracts";
import {
  fetchLiveSystemSnapshot,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import { StatusBadge } from "@/components/StatusBadge";

export default function HomePage() {
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadTelemetry() {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLiveSystemSnapshot();
      setSnapshot(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadTelemetry();
  }, []);

  const loadBearingPrimitives = [
    {
      primitive: "OpenZeppelin v0.8.0 Confidential Tokens",
      role: "Hides salary amounts on-chain while logging an immutable cryptographic receipt for every payday.",
      ifRemoved: "Every contractor's exact salary leaks publicly on-chain, making real-world payroll impossible.",
      contract: "PayrollToken",
      id: TESTNET_CONFIG.contracts.payroll_token,
    },
    {
      primitive: "Blend Capital v2 Yield Pool",
      role: "Puts idle company payroll cash to work earning live on-chain yield until payday, then recalls it automatically.",
      ifRemoved: "Company treasury cash sits idle at 0% and VeilPay loses its 10% yield-share revenue stream.",
      contract: "TreasuryVault + Blend v2",
      id: TESTNET_CONFIG.contracts.treasury_vault,
    },
    {
      primitive: "OpenZeppelin v0.8.0 Smart Accounts & Policies",
      role: "Enforces rolling payroll spending caps and an explicit contractor allowlist before funds can move.",
      ifRemoved: "A compromised payroll runner or bug could drain the entire treasury to an unknown address.",
      contract: "PayrollPolicy + SmartAccount",
      id: TESTNET_CONFIG.contracts.payroll_policy,
    },
    {
      primitive: "Protocol 30 BN254 + Noir UltraHonk Verifier",
      role: "Lets remote workers prove their 3-period income meets a landlord or lender minimum without revealing exact paychecks.",
      ifRemoved: "Workers are stuck with forgeable PDF paystubs—or forced to expose their full private salary history.",
      contract: "IncomeVerifier",
      id: TESTNET_CONFIG.contracts.income_verifier,
    },
  ];

  return (
    <div className="grid-bg">
      {/* Above-the-fold Hero (Plain Everyday Language) */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-10 sm:pt-16 sm:pb-14">
        <div className="grid lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-400/30 bg-cyan-400/10 font-mono text-[11px] text-cyan-300">
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              LIVE ON STELLAR TESTNET · ZERO MOCKS · ZERO WALLET REQUIRED
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.1]">
              Pay global teams privately while idle cash earns yield.
            </h1>

            <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-2xl">
              VeilPay helps companies pay remote contractors across borders without high wire fees
              or public salary leaks. Idle payroll cash earns live yield until payday, and workers
              can prove their income to landlords, banks, or visa offices in one click without
              showing their exact paychecks.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/app"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-400 text-ink-950 font-semibold text-sm hover:bg-cyan-300 transition-colors"
              >
                Launch App
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tutorial"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-ink-700 bg-ink-900 text-slate-100 font-semibold text-sm hover:border-cyan-400/50 transition-colors"
              >
                <BookOpen className="h-4 w-4 text-cyan-300" />
                Tutorial
              </Link>
              <Link
                href="/proof"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold text-sm hover:bg-emerald-500/20 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                Verify Proof
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-400 pt-1">
              <span>Built for employers, remote contractors, landlords &amp; lenders</span>
              <span className="hidden sm:inline text-slate-600">•</span>
              <a
                href={explorerTxUrl(PHASE1_EVIDENCE.transactions.step5_verify_income_zk)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:underline"
              >
                Live Testnet ZK Tx {shortAddress(PHASE1_EVIDENCE.transactions.step5_verify_income_zk, 8, 6)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Live System Telemetry Card */}
          <div className="lg:col-span-5 rounded-2xl border border-ink-700 bg-ink-900/90 p-5 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-ink-800">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-cyan-300">
                  Live Testnet RPC Telemetry
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-0.5">
                  {TESTNET_CONFIG.rpc_url}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {error ? (
                  <StatusBadge status="failed" />
                ) : loading || !snapshot ? (
                  <StatusBadge status="unverified" detail="syncing" />
                ) : (
                  <StatusBadge status="live" />
                )}
                <button
                  onClick={loadTelemetry}
                  disabled={loading}
                  aria-label="Refresh telemetry"
                  className="inline-flex items-center gap-1 p-1.5 rounded-lg border border-ink-700 bg-ink-850 text-xs text-slate-300 hover:text-white disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
                </button>
              </div>
            </div>

            {error ? (
              <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Live RPC Read Failed (Fail-Closed)</div>
                  <div className="font-mono text-[11px] mt-1 break-all">{error}</div>
                </div>
              </div>
            ) : loading || !snapshot ? (
              <div className="mt-4 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 rounded-xl bg-ink-850 animate-pulse border border-ink-800" />
                ))}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-3">
                    <div className="text-[11px] text-slate-400">Company Treasury Float</div>
                    <div className="text-base font-bold font-mono text-white mt-0.5">
                      {formatStroopsToXlm(snapshot.vault.totalDeposited)}
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {formatRawStroops(snapshot.vault.totalDeposited)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-3">
                    <div className="text-[11px] text-emerald-300">Earning Blend v2 Yield</div>
                    <div className="text-base font-bold font-mono text-emerald-300 mt-0.5">
                      {formatStroopsToXlm(snapshot.vault.deployedPrincipal)}
                    </div>
                    <div className="text-[10px] font-mono text-emerald-400/70">
                      {formatRawStroops(snapshot.vault.deployedPrincipal)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-3">
                    <div className="text-[11px] text-slate-400">Private Payday Receipts</div>
                    <div className="text-base font-bold font-mono text-cyan-300 mt-0.5">
                      {snapshot.employeePeriodCount} Periods
                    </div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {shortAddress(DEMO_CONTRACTOR_ADDRESS, 6, 4)}
                    </div>
                  </div>
                  <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3">
                    <div className="text-[11px] text-cyan-300">Verified Income Proof</div>
                    <div className="text-base font-bold font-mono text-white mt-0.5">
                      {snapshot.attestation
                        ? `Ledger #${snapshot.attestation.verifiedAtLedger}`
                        : "Unverified"}
                    </div>
                    <div className="text-[10px] font-mono text-cyan-300/80">
                      {snapshot.attestation
                        ? `≥ ${Number(snapshot.attestation.threshold).toLocaleString()} units`
                        : "No attestation"}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-ink-800 bg-ink-950/60 px-3 py-2 flex items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <StatusBadge
                    status={snapshot.attestation ? "verified" : "unverified"}
                    detail={`Ledger #${snapshot.latestLedger}`}
                  />
                  <span>VK {snapshot.vkLen} B</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Old Way vs VeilPay Stakes Strip */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="grid md:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-rose-500/25 bg-rose-500/5 p-6">
            <div className="font-mono text-xs uppercase tracking-wider text-rose-400">
              The Old Way (Wires &amp; Public Crypto)
            </div>
            <h2 className="text-lg font-semibold text-white mt-2">
              3–7% Wire Fees, Public Salaries, and Rejected PDF Paystubs
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>• International wires and payroll middlemen take 3–7% and 3–5 business days.</li>
              <li>• Standard crypto transfers let anyone look up every teammate&apos;s exact salary.</li>
              <li>• Landlords and banks distrust contractor PDF paystubs because they are easy to edit.</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
            <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
              With VeilPay on Stellar
            </div>
            <h2 className="text-lg font-semibold text-white mt-2">
              Private Paydays, Yield-Earning Treasury Cash, and Instant Proof
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-slate-300">
              <li>• Idle payroll cash earns live Blend Capital v2 yield until the exact payday ledger.</li>
              <li>• Salaries stay hidden on-chain while spending caps stop unauthorized payouts.</li>
              <li>• Workers share a one-click proof that they earn above a threshold—without revealing exact pay.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* Why Each Stellar 2026 Primitive Is Load-Bearing */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="rounded-2xl border border-ink-700 bg-ink-900/85 p-6">
          <div className="mb-5">
            <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              Load-Bearing Architecture
            </div>
            <h2 className="text-2xl font-bold text-white mt-1">
              Why Each Stellar 2026 Primitive Is Load-Bearing
            </h2>
            <p className="text-sm text-slate-400 mt-1">
              Remove any one of these four Stellar primitives and VeilPay&apos;s core workflow stops working.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-ink-800 text-xs font-mono uppercase text-slate-400">
                  <th className="py-3 pr-4">Stellar 2026 Primitive</th>
                  <th className="py-3 pr-4">What It Does in VeilPay</th>
                  <th className="py-3 pr-4">What Breaks If Removed</th>
                  <th className="py-3">Live Testnet Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-800/80 text-xs sm:text-sm">
                {loadBearingPrimitives.map((row) => (
                  <tr key={row.primitive} className="align-top">
                    <td className="py-3.5 pr-4 font-semibold text-white whitespace-nowrap">
                      {row.primitive}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300">{row.role}</td>
                    <td className="py-3.5 pr-4 text-rose-300/90">{row.ifRemoved}</td>
                    <td className="py-3.5 whitespace-nowrap">
                      <a
                        href={explorerContractUrl(row.id)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-xs text-cyan-300 hover:underline"
                      >
                        {row.contract} ({shortAddress(row.id, 4, 4)})
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 01 -> 04 Mechanism Walkthrough */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-6">
          <div className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            How It Works (01 → 04)
          </div>
          <h2 className="text-2xl font-bold text-white mt-1">
            Every Step Backed by a Real Testnet Transaction
          </h2>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: "01",
              title: "Deposit & Earn Yield",
              icon: TrendingUp,
              desc: "Employer funds the TreasuryVault and supplies idle cash into the live Blend Capital v2 Testnet pool.",
              receiptLabel: "Blend Supply Tx",
              receiptTx: PHASE1_EVIDENCE.transactions.step1_deploy_blend_v2,
            },
            {
              step: "02",
              title: "Lock Spending Limits",
              icon: Building2,
              desc: "Employer Smart Account installs PayrollPolicy enforcing rolling cycle caps and an explicit contractor allowlist.",
              receiptLabel: "Policy Install Tx",
              receiptTx: PHASE1_EVIDENCE.transactions.step2_install_policy,
            },
            {
              step: "03",
              title: "Pay Privately",
              icon: Lock,
              desc: "PayrollToken sends confidential transfers and records immutable encrypted receipts automatically on each payday.",
              receiptLabel: "Period 3 Receipt Tx",
              receiptTx: PHASE1_EVIDENCE.transactions.step3_payroll_period_3,
            },
            {
              step: "04",
              title: "Prove Income in 1 Click",
              icon: FileCheck2,
              desc: "Landlord or lender verifies the worker's ZK income proof directly against on-chain receipts—zero wallet needed.",
              receiptLabel: "On-Chain Verify Tx",
              receiptTx: PHASE1_EVIDENCE.transactions.step5_verify_income_zk,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.step}
                className="rounded-2xl border border-ink-800 bg-ink-900/80 p-5 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-cyan-400">{item.step}</span>
                    <Icon className="h-4 w-4 text-slate-400" />
                  </div>
                  <h3 className="text-base font-semibold text-white mt-3">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed mt-2">{item.desc}</p>
                </div>
                <a
                  href={explorerTxUrl(item.receiptTx)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 pt-3 border-t border-ink-800 flex items-center justify-between font-mono text-[11px] text-cyan-300 hover:underline"
                >
                  <span>{item.receiptLabel}</span>
                  <span className="inline-flex items-center gap-1">
                    {shortAddress(item.receiptTx, 6, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </span>
                </a>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sustainable Business Model & Willingness to Pay */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        <div className="rounded-2xl border border-ink-700 bg-ink-900/90 p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-ink-800">
            <div>
              <div className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                Sustainable Business Model &amp; Willingness to Pay
              </div>
              <h2 className="text-2xl font-bold text-white mt-1">
                Who Pays for VeilPay—and Why
              </h2>
            </div>
            <div className="font-mono text-xs text-slate-400">
              Real SaaS + Yield Share + API revenue
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-6 mt-6">
            <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  1. Employers (Global Teams &amp; DAOs)
                </span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-cyan-400/10 text-cyan-300 border border-cyan-400/30">
                  $10 / contractor / mo + 10% Yield Share
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                Flat <strong className="text-white">$10/active contractor/month</strong> plus a{" "}
                <strong className="text-white">10% share</strong> of Blend v2 treasury float yield.
                Employers save <strong className="text-emerald-300">80%+</strong> vs. 3–7%
                international wire and FX fees while keeping payroll confidential on-chain.
              </p>
            </div>

            <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  2. Verifiers (Landlords, Lenders, Visa Desks)
                </span>
                <span className="font-mono text-xs px-2.5 py-1 rounded-md bg-emerald-400/10 text-emerald-300 border border-emerald-400/30">
                  $0.50 – $2.00 / Attestation (x402-Ready)
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                Pay-per-verification API (<strong className="text-white">$0.50–$2.00</strong> per
                attestation, x402-ready) replacing slow HR letters and forgeable PDF paystubs with
                instant, cryptographically anchored income proofs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* All 9 Deployed Testnet Contracts Strip */}
      <section className="border-t border-ink-800 bg-ink-900/50 py-8 mt-4">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="text-xs font-mono uppercase tracking-wider text-slate-400">
              All 9 Live Stellar Testnet Contracts (Zero-Config Registry in web/src/lib/contracts.ts)
            </div>
            <StatusBadge status="live" detail="9 contracts" />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {DEPLOYED_CONTRACT_LIST.map((c) => (
              <a
                key={c.key}
                href={explorerContractUrl(c.id)}
                target="_blank"
                rel="noreferrer"
                className="group rounded-xl border border-ink-800 bg-ink-950/80 p-3 hover:border-cyan-400/50 transition-colors"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-100 group-hover:text-cyan-300">
                    {c.name}
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">{c.category}</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">{c.role}</div>
                <div className="flex items-center justify-between font-mono text-[11px] text-cyan-400/90 mt-1.5">
                  <span>{shortAddress(c.id, 8, 6)}</span>
                  <ExternalLink className="h-3 w-3 text-slate-500 group-hover:text-cyan-300" />
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
