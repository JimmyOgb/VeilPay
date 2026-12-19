import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ShieldCheck,
  Terminal,
  ExternalLink,
  Cpu,
} from "lucide-react";
import {
  DEMO_CONTRACTOR_ADDRESS,
  PHASE1_EVIDENCE,
  TESTNET_CONFIG,
  explorerTxUrl,
} from "@/lib/config";
import { StatusBadge } from "@/components/StatusBadge";

export default function TutorialPage() {
  const steps = [
    {
      num: "01",
      time: "0:00 – 0:15",
      title: "Inspect Live Stellar Testnet Telemetry on /",
      body: "Open the homepage to see live RPC reads directly from our deployed TreasuryVault (500 XLM deposited, 200 XLM earning yield in Blend Capital v2), PayrollToken (3 encrypted pay periods), and IncomeVerifier (verified attestation at Ledger #6332358+).",
      ctaLabel: "Open Overview",
      ctaHref: "/",
    },
    {
      num: "02",
      time: "0:15 – 0:35",
      title: "Explore Employer Float & Generate a Real ZK Proof on /app",
      body: "Stay in Read-Only Live Testnet Explorer mode (no wallet needed). Inspect the Blend v2 vault position and PayrollPolicy rules, then switch to the Contractor Private Inbox tab (Adaeze Okonkwo), keep threshold 6,000 (or try 7,400), and click 'Generate Real UltraHonk Proof' to run Noir + Barretenberg 0.87.0 live.",
      ctaLabel: "Launch Console",
      ctaHref: "/app",
    },
    {
      num: "03",
      time: "0:35 – 0:50",
      title: "Verify On-Chain & Click 'Try to Break It' on /proof",
      body: "Send your proof straight to /proof (or use the preloaded Phase 1 Testnet proof bundle) and click 'Verify On-Chain via Soroban RPC'. Then click 'Run All 4 Live Checks' to watch live Testnet contracts reject threshold=8000 with Error(Contract, #3604), amount=50000 with false, and attacker=100 with false.",
      ctaLabel: "Open ZK Verifier",
      ctaHref: "/proof",
    },
    {
      num: "04",
      time: "0:50 – 1:00",
      title: "Query Live JSON Agent Endpoints or Inspect Stellar Expert",
      body: "AI agents and backend verifiers can call GET /api/policy-check and GET /api/attestation for fail-closed JSON proofs backed by live Soroban Testnet RPC, or inspect every settled transaction directly on Stellar Expert.",
      ctaLabel: "Inspect Live ZK Tx",
      ctaHref: explorerTxUrl(PHASE1_EVIDENCE.transactions.step5_verify_income_zk),
      external: true,
    },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-3 pb-6 border-b border-ink-800">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-cyan-400">
            <BookOpen className="h-4 w-4" />
            60-Second Judge Walkthrough
          </span>
          <StatusBadge status="live" detail="zero wallet required" />
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-white">
          How to Verify VeilPay End-to-End in 60 Seconds
        </h1>
        <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
          Every number, receipt commitment, and adversarial rejection in VeilPay comes live from{" "}
          <span className="font-mono text-cyan-300">{TESTNET_CONFIG.rpc_url}</span>. Follow these
          four steps to audit the entire stack without installing a wallet or setting up{" "}
          <span className="font-mono">.env</span> files.
        </p>
      </div>

      {/* 4 Timed Steps */}
      <div className="space-y-4">
        {steps.map((s) => (
          <div
            key={s.num}
            className="rounded-2xl border border-ink-800 bg-ink-900/90 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex items-center gap-2.5 font-mono text-xs">
                <span className="px-2 py-0.5 rounded bg-cyan-400/15 text-cyan-300 font-bold">
                  STEP {s.num}
                </span>
                <span className="text-slate-400">{s.time}</span>
              </div>
              <h2 className="text-lg font-semibold text-white">{s.title}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{s.body}</p>
            </div>

            {s.external ? (
              <a
                href={s.ctaHref}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-cyan-400/40 bg-cyan-400/10 text-cyan-300 text-xs font-semibold hover:bg-cyan-400/20 transition-colors shrink-0 self-start sm:self-center"
              >
                {s.ctaLabel}
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            ) : (
              <Link
                href={s.ctaHref}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-400 text-ink-950 text-xs font-semibold hover:bg-cyan-300 transition-colors shrink-0 self-start sm:self-center"
              >
                {s.ctaLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
          </div>
        ))}
      </div>

      {/* Agent & Local Verification Commands */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-ink-800 bg-ink-900/80 p-6 space-y-3">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-400">
            <Cpu className="h-4 w-4" />
            Live AI Agent JSON Endpoints
          </div>
          <p className="text-xs text-slate-400">
            Documented in root <span className="font-mono text-slate-200">SKILL.md</span>. Both
            endpoints execute live Soroban Testnet RPC reads and fail closed on invalid input or RPC
            errors.
          </p>
          <pre className="rounded-xl border border-ink-800 bg-ink-950 p-3 font-mono text-[11px] text-cyan-200 overflow-x-auto">
{`# Check PayrollPolicy guardrail (allowed vs over-cap)
curl "/api/policy-check?recipient=${DEMO_CONTRACTOR_ADDRESS}&amount=2400"
curl "/api/policy-check?recipient=${DEMO_CONTRACTOR_ADDRESS}&amount=50000"

# Check live on-chain ZK Income Attestation
curl "/api/attestation?recipient=${DEMO_CONTRACTOR_ADDRESS}&threshold=6000"`}
          </pre>
        </div>

        <div className="rounded-2xl border border-ink-800 bg-ink-900/80 p-6 space-y-3">
          <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-cyan-400">
            <Terminal className="h-4 w-4" />
            Zero-Config Local Run &amp; Tests
          </div>
          <p className="text-xs text-slate-400">
            All 9 Testnet contract IDs are baked into{" "}
            <span className="font-mono text-slate-200">web/src/lib/contracts.ts</span>.
          </p>
          <pre className="rounded-xl border border-ink-800 bg-ink-950 p-3 font-mono text-[11px] text-slate-200 overflow-x-auto">
{`# 1. Run 8 Rust unit + adversarial contract tests
cargo test --workspace

# 2. Launch zero-config Next.js frontend
cd web && npm install && npm run dev

# 3. Optional: re-run full live Testnet deploy + E2E
./scripts/run-e2e-testnet.sh`}
          </pre>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <Link
          href="/app"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-cyan-400 text-ink-950 font-semibold text-sm hover:bg-cyan-300 transition-colors"
        >
          Launch App
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link
          href="/proof"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-semibold text-sm hover:bg-emerald-500/20 transition-colors"
        >
          <ShieldCheck className="h-4 w-4" />
          Open Zero-Wallet ZK Verifier
        </Link>
      </div>
    </div>
  );
}
