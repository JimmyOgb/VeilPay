"use client";

import Link from "next/link";
import { ArrowRight, ExternalLink, ShieldCheck } from "lucide-react";
import {
  DEMO_CONTRACTOR_ADDRESS,
  PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
  TESTNET_CONFIG,
  explorerTxUrl,
} from "@/lib/config";
import { StatusBadge } from "@/components/StatusBadge";
import { CopyButton } from "@/components/CopyButton";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

export default function TutorialPage() {
  const steps = [
    {
      num: "01",
      time: "0:00 – 0:15",
      title: "Inspect live Stellar Testnet telemetry on /",
      body: "Open the landing page to inspect live RPC reads directly from our deployed TreasuryVault (500+ XLM deposited, 200 XLM earning yield in Blend Capital v2), PayrollToken (4 anchored receipts C0–C3; 3-period N = 3 ZK window for Periods 1–3, plus Period #4 via EmployerSmartAccount Rule #1), and IncomeVerifier v2 (verified ≥ 6,000 attestation at Ledger #6386100 with KYB-verified employer 'Meridian Labs Global' and latest receipt ledger #6332355).",
      ctaLabel: "Open Overview",
      ctaHref: "/",
    },
    {
      num: "02",
      time: "0:15 – 0:35",
      title: "Explore employer float & generate a real ZK proof on /app",
      body: "Stay in Read-Only Live Testnet Explorer mode (zero wallet needed). Inspect the Blend v2 vault position and PayrollPolicy guardrails, then switch to the Contractor Private Inbox tab (Adaeze Okonkwo), keep threshold 6,000 (or try 7,400), and click 'Generate Real UltraHonk Proof' to run Noir + Barretenberg 0.87.0 locally in a browser WASM Web Worker (zero server witness exposure; explicit opt-in POST /api/prove fallback only if browser WASM fails).",
      ctaLabel: "Open Console",
      ctaHref: "/app",
    },
    {
      num: "03",
      time: "0:35 – 0:50",
      title: "Verify on-chain & run 'Try to Break It' on /proof",
      body: "Send your proof straight to /proof (or use the preloaded Phase 1 Testnet proof bundle) and click 'Verify On-Chain via Soroban RPC'. Then click 'Run All 5 Live Checks' to watch deployed Testnet contracts reject threshold=8000 with Error(Contract, #3604), wash self-transfer receipts with Error(Contract, #3605), amount=50000 with false, and attacker=100 with false.",
      ctaLabel: "Open Verifier",
      ctaHref: "/proof",
    },
    {
      num: "04",
      time: "0:50 – 1:00",
      title: "Query live JSON agent endpoints or inspect Stellar Expert",
      body: "Automated agents and backend verifiers can call GET /api/policy-check and GET /api/attestation for fail-closed JSON proofs backed by live Soroban Testnet RPC, or inspect every settled transaction directly on Stellar Expert.",
      ctaLabel: "Inspect Live ZK Tx",
      ctaHref: explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX),
      external: true,
    },
  ];

  const commands = [
    {
      id: "policy-check",
      title: "Live Policy Guardrail API (GET /api/policy-check)",
      provenance: "fail-closed JSON · PayrollPolicy::can_execute",
      cmd: `curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=${DEMO_CONTRACTOR_ADDRESS}&amount=2400"\ncurl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=${DEMO_CONTRACTOR_ADDRESS}&amount=50000"`,
    },
    {
      id: "attestation",
      title: "Live Income Attestation API (GET /api/attestation)",
      provenance: "fail-closed JSON · IncomeVerifier::get_attestation",
      cmd: `curl "https://veilpay-dusky.vercel.app/api/attestation?recipient=${DEMO_CONTRACTOR_ADDRESS}&threshold=6000"`,
    },
    {
      id: "cargo-test",
      title: "Rust Unit & Adversarial Contract Tests (28/28)",
      provenance: "contracts/workspace + infra · cargo test",
      cmd: `cargo test --workspace`,
    },
    {
      id: "e2e-testnet",
      title: "Full Live Stellar Testnet Deploy & 5-Step E2E Proof",
      provenance: "scripts/run-e2e-testnet.sh · deployments/testnet.json",
      cmd: `./scripts/run-e2e-testnet.sh`,
    },
  ];

  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header */}
      <div className="space-y-2.5 pb-6 border-b border-hairline">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">60-Second Live Walkthrough</span>
          <StatusBadge status="live" detail="zero wallet required" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-normal text-ink">
          How to verify VeilPay end-to-end in 60 seconds
        </h1>
        <p className="text-sm sm:text-base text-ink-muted max-w-2xl leading-relaxed">
          Every number, receipt commitment, and adversarial rejection in VeilPay comes live
          from <span className="font-mono text-ink">{TESTNET_CONFIG.rpc_url}</span>. Follow
          this numbered checklist to audit all four layers without installing a wallet or
          configuring <span className="font-mono text-ink">.env</span> files.
        </p>
      </div>

      {/* 01 -> 04 Numbered Editorial Checklist */}
      <div className="border-t border-hairline divide-y divide-hairline">
        {steps.map((s) => (
          <div
            key={s.num}
            className="py-5 grid md:grid-cols-12 gap-4 items-start"
          >
            <div className="md:col-span-2 flex md:flex-col items-baseline gap-2">
              <span className="font-mono text-xs font-semibold text-ink tnum">
                {s.num}
              </span>
              <span className="provenance">{s.time}</span>
            </div>

            <div className="md:col-span-7 space-y-1.5">
              <h2 className="text-base font-semibold text-ink">{s.title}</h2>
              <p className="text-sm text-ink-muted leading-relaxed">{s.body}</p>
            </div>

            <div className="md:col-span-3 flex md:justify-end">
              {s.external ? (
                <Button asChild variant="outline" size="sm">
                  <a href={s.ctaHref} target="_blank" rel="noreferrer">
                    {s.ctaLabel}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
              ) : (
                <Button asChild size="sm">
                  <Link href={s.ctaHref}>
                    {s.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      <Separator />

      {/* Copyable Verification Commands */}
      <section className="space-y-4">
        <div>
          <div className="eyebrow">Direct CLI &amp; Agent Verification</div>
          <h2 className="font-display text-2xl font-normal text-ink mt-1">
            Reproducible one-click commands
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {commands.map((item) => (
            <div
              key={item.id}
              className="rounded-md border border-hairline bg-paper-raised p-4 flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-xs font-semibold text-ink">{item.title}</h3>
                  <div className="provenance mt-0.5">{item.provenance}</div>
                </div>
                <CopyButton
                  value={item.cmd}
                  label="Copy"
                  toastMessage={`Copied ${item.title}`}
                  className="shrink-0"
                />
              </div>
              <pre className="rounded-sm border border-hairline bg-paper p-3 font-mono text-[11px] text-ink overflow-x-auto tnum">
                {item.cmd}
              </pre>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTAs */}
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Button asChild size="lg">
          <Link href="/proof">
            <ShieldCheck className="h-4 w-4" />
            Verify live proof
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/app?mode=interactive">
            Try live deposit &amp; confidential transfer
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline" size="lg">
          <Link href="/app">
            Open console
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
