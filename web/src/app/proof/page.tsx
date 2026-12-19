"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Play,
  Lock,
  Sparkles,
} from "lucide-react";
import {
  DEMO_ATTACKER_ADDRESS,
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  PHASE1_EVIDENCE,
  PHASE1_PROOF_FIXTURE,
  TESTNET_CONFIG,
  explorerContractUrl,
  explorerTxUrl,
  shortAddress,
} from "@/lib/config";
import {
  fetchLiveSystemSnapshot,
  simulateIncomeProofVerification,
  simulatePolicyCanExecute,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import { StatusBadge } from "@/components/StatusBadge";

interface AdversarialResult {
  status: "idle" | "running" | "done";
  passedExpectation?: boolean;
  rawOutput?: string;
  latencyMs?: number;
}

export default function ProofVerifierPage() {
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(true);
  const [snapshotError, setSnapshotError] = useState<string | null>(null);

  // Proof verification form (preloaded with real Phase 1 Testnet proof bundle)
  const [recipient, setRecipient] = useState(DEMO_CONTRACTOR_ADDRESS);
  const [threshold, setThreshold] = useState(String(PHASE1_PROOF_FIXTURE.threshold));
  const [proofHex, setProofHex] = useState(PHASE1_PROOF_FIXTURE.proof_hex);
  const [proofSourceLabel, setProofSourceLabel] = useState(
    "Phase 1 Live Testnet Proof Bundle (14,592 bytes)"
  );

  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    ok: boolean;
    verified: boolean;
    rawOutput: string;
    errorCode?: string;
    latestLedger?: number;
    latencyMs: number;
  } | null>(null);

  // 4 Live Adversarial Guardrail checks
  const [advResults, setAdvResults] = useState<Record<string, AdversarialResult>>({
    allowed: { status: "idle" },
    overcap: { status: "idle" },
    attacker: { status: "idle" },
    inflated: { status: "idle" },
  });

  useEffect(() => {
    void (async () => {
      setLoadingSnapshot(true);
      setSnapshotError(null);
      try {
        const data = await fetchLiveSystemSnapshot();
        setSnapshot(data);
      } catch (err) {
        setSnapshotError(err instanceof Error ? err.message : String(err));
      } finally {
        setLoadingSnapshot(false);
      }
    })();

    // Auto-load freshly generated proof from /app if present
    if (typeof window !== "undefined") {
      const saved = window.sessionStorage.getItem("veilpay_generated_proof");
      if (saved) {
        try {
          const parsed = JSON.parse(saved) as {
            recipient: string;
            threshold: number;
            proofHex: string;
          };
          if (parsed.proofHex && parsed.threshold) {
            setRecipient(parsed.recipient || DEMO_CONTRACTOR_ADDRESS);
            setThreshold(String(parsed.threshold));
            setProofHex(parsed.proofHex);
            setProofSourceLabel(
              `Freshly Generated Proof from /app (threshold ≥ ${parsed.threshold.toLocaleString()})`
            );
          }
        } catch {
          // ignore malformed session storage
        }
      }
    }
  }, []);

  function loadPhase1Bundle() {
    setRecipient(DEMO_CONTRACTOR_ADDRESS);
    setThreshold(String(PHASE1_PROOF_FIXTURE.threshold));
    setProofHex(PHASE1_PROOF_FIXTURE.proof_hex);
    setProofSourceLabel("Phase 1 Live Testnet Proof Bundle (14,592 bytes)");
    setVerifyResult(null);
  }

  async function handleVerifyOnChain() {
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await simulateIncomeProofVerification({
        recipient: recipient.trim(),
        periodIds: [1, 2, 3],
        threshold: Number(threshold),
        proofHex: proofHex.trim(),
      });
      setVerifyResult(res);
    } catch (err) {
      setVerifyResult({
        ok: false,
        verified: false,
        rawOutput: err instanceof Error ? err.message : String(err),
        latencyMs: 0,
      });
    } finally {
      setVerifying(false);
    }
  }

  async function runAdversarialCheck(key: "allowed" | "overcap" | "attacker" | "inflated") {
    setAdvResults((prev) => ({ ...prev, [key]: { status: "running" } }));

    if (key === "allowed") {
      const res = await simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 2400);
      setAdvResults((prev) => ({
        ...prev,
        allowed: {
          status: "done",
          passedExpectation: res.ok && res.allowed === true,
          rawOutput: res.rawOutput,
          latencyMs: res.latencyMs,
        },
      }));
      return;
    }

    if (key === "overcap") {
      const res = await simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 50000);
      setAdvResults((prev) => ({
        ...prev,
        overcap: {
          status: "done",
          passedExpectation: res.ok && res.allowed === false,
          rawOutput: res.rawOutput,
          latencyMs: res.latencyMs,
        },
      }));
      return;
    }

    if (key === "attacker") {
      const res = await simulatePolicyCanExecute(DEMO_ATTACKER_ADDRESS, 100);
      setAdvResults((prev) => ({
        ...prev,
        attacker: {
          status: "done",
          passedExpectation: res.ok && res.allowed === false,
          rawOutput: res.rawOutput,
          latencyMs: res.latencyMs,
        },
      }));
      return;
    }

    const res = await simulateIncomeProofVerification({
      recipient: DEMO_CONTRACTOR_ADDRESS,
      periodIds: [1, 2, 3],
      threshold: 8000,
      proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
    });
    setAdvResults((prev) => ({
      ...prev,
      inflated: {
        status: "done",
        passedExpectation: !res.ok && res.errorCode === "#3604",
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      },
    }));
  }

  async function runAllAdversarialChecks() {
    await Promise.all([
      runAdversarialCheck("allowed"),
      runAdversarialCheck("overcap"),
      runAdversarialCheck("attacker"),
      runAdversarialCheck("inflated"),
    ]);
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-ink-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              VeilPay Zero-Wallet Verifier
            </span>
            {snapshotError ? (
              <StatusBadge status="failed" detail="RPC error" />
            ) : loadingSnapshot ? (
              <StatusBadge status="unverified" detail="syncing" />
            ) : (
              <StatusBadge status="live" detail={`Ledger #${snapshot?.latestLedger ?? "?"}`} />
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Verify Income Proofs &amp; Guardrails On-Chain
          </h1>
          <p className="text-sm text-slate-400 mt-1 max-w-2xl">
            Designed for landlords, lenders, visa desks, and hackathon judges. Every check below
            executes live <span className="font-mono text-slate-300">simulateTransaction</span>{" "}
            calls against our deployed Stellar Testnet contracts with zero wallet connection.
          </p>
        </div>

        <a
          href={explorerContractUrl(TESTNET_CONFIG.contracts.income_verifier)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-ink-700 bg-ink-900 font-mono text-xs text-cyan-300 hover:border-cyan-400/50 shrink-0"
        >
          IncomeVerifier {shortAddress(TESTNET_CONFIG.contracts.income_verifier, 6, 6)}
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Live On-Chain Attestation Banner */}
      <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-emerald-300 uppercase tracking-wider">
              Live On-Chain Attestation (IncomeVerifier::get_attestation)
            </span>
            {snapshotError ? (
              <StatusBadge status="failed" />
            ) : loadingSnapshot ? (
              <StatusBadge status="unverified" />
            ) : snapshot?.attestation ? (
              <StatusBadge status="verified" detail={`Ledger #${snapshot.attestation.verifiedAtLedger}`} />
            ) : (
              <StatusBadge status="unverified" />
            )}
          </div>
          <div className="text-base font-semibold text-white">
            {snapshotError
              ? `RPC Read Failed (Fail-Closed): ${snapshotError}`
              : loadingSnapshot
                ? "Reading live attestation from Stellar Testnet…"
                : snapshot?.attestation
                  ? `${DEMO_PERSONA.contractorName} (${shortAddress(snapshot.attestation.recipient, 6, 6)}) verified ≥ ${Number(snapshot.attestation.threshold).toLocaleString()} units across periods [${snapshot.attestation.periods.join(", ")}]`
                  : "No attestation found for default threshold."}
          </div>
          <div className="text-xs font-mono text-emerald-200/80">
            {snapshot?.attestation
              ? `VK ${snapshot.vkLen} bytes · Zero bypasses · Anchored to PayrollToken`
              : "Querying Testnet RPC…"}
          </div>
        </div>

        <a
          href={explorerTxUrl(PHASE1_EVIDENCE.transactions.step5_verify_income_zk)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 text-ink-950 font-semibold text-xs hover:bg-emerald-300 transition-colors shrink-0"
        >
          Inspect Phase 1 Verification Tx
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Main Grid: Verifier + Anchored Commitments */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* Interactive RPC Verifier */}
        <div className="lg:col-span-7 rounded-2xl border border-ink-800 bg-ink-900/90 p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-white">
                Live BN254 UltraHonk On-Chain Verification
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{proofSourceLabel}</p>
            </div>
            <button
              onClick={loadPhase1Bundle}
              className="px-3 py-1.5 rounded-lg border border-ink-700 bg-ink-950 text-xs font-mono text-slate-300 hover:text-white"
            >
              Load Phase 1 Proof Bundle
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs text-slate-400">Contractor Address</label>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-950 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div>
              <label className="text-xs text-slate-400">Claimed Threshold</label>
              <input
                type="number"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-950 px-3 py-2 font-mono text-xs text-white focus:outline-none focus:border-cyan-400"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs text-slate-400">
                UltraHonk Proof Hex (Keccak transcript, 14,592 bytes)
              </label>
              <span className="font-mono text-[11px] text-slate-500">
                {Math.floor(proofHex.trim().length / 2).toLocaleString()} bytes
              </span>
            </div>
            <textarea
              rows={4}
              value={proofHex}
              onChange={(e) => setProofHex(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-950 p-3 font-mono text-[11px] text-slate-300 focus:outline-none focus:border-cyan-400"
            />
          </div>

          <button
            onClick={handleVerifyOnChain}
            disabled={verifying}
            className="w-full py-3 px-4 rounded-xl bg-cyan-400 text-ink-950 font-semibold text-sm hover:bg-cyan-300 disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
          >
            {verifying ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Simulating BN254 Pairing on Testnet…
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Verify On-Chain via Soroban RPC
              </>
            )}
          </button>

          {verifyResult && (
            <div
              className={`rounded-xl border p-4 space-y-2 ${
                verifyResult.ok && verifyResult.verified
                  ? "border-emerald-500/40 bg-emerald-500/10"
                  : "border-rose-500/40 bg-rose-500/10"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 text-sm font-bold ${
                    verifyResult.ok && verifyResult.verified
                      ? "text-emerald-300"
                      : "text-rose-300"
                  }`}
                >
                  {verifyResult.ok && verifyResult.verified ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      VERIFIED ON-CHAIN (BN254 UltraHonk)
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" />
                      REJECTED ON-CHAIN {verifyResult.errorCode ? `(${verifyResult.errorCode})` : ""}
                    </>
                  )}
                </span>
                <StatusBadge
                  status={verifyResult.ok && verifyResult.verified ? "verified" : "failed"}
                  detail={`${verifyResult.latencyMs} ms`}
                />
              </div>
              <pre className="font-mono text-[11px] text-slate-200 bg-ink-950/80 rounded-lg p-3 overflow-x-auto whitespace-pre-wrap break-all">
                {verifyResult.rawOutput}
              </pre>
            </div>
          )}
        </div>

        {/* Anchored On-Chain Commitments */}
        <div className="lg:col-span-5 rounded-2xl border border-ink-800 bg-ink-900/90 p-6 space-y-4">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300 uppercase tracking-wider">
              <Lock className="h-3.5 w-3.5" />
              Anchored in PayrollToken Storage
            </div>
            <h2 className="text-lg font-bold text-white mt-1">
              3 Immutable Grumpkin Commitments
            </h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              <span className="font-mono text-slate-200">IncomeVerifier</span> never trusts
              caller-supplied commitments—it fetches <span className="font-mono">C0, C1, C2</span>{" "}
              directly from <span className="font-mono">PayrollToken::get_receipt</span> to
              assemble the 224-byte public inputs.
            </p>
          </div>

          <div className="space-y-3">
            {(snapshot?.receipts ?? []).map((r, i) => (
              <div
                key={r.periodId}
                className="rounded-xl border border-ink-800 bg-ink-950/80 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-cyan-300 font-semibold">
                    C{i} · Period #{r.periodId}
                  </span>
                  <span className="text-slate-500">Ledger #{r.ledgerSequence}</span>
                </div>
                <div className="font-mono text-[10px] text-slate-400 break-all bg-ink-900 rounded p-2">
                  {r.commitmentHex64}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Prominent "Try to Break It" Live Adversarial Guardrail Panel */}
      <section className="rounded-2xl border border-rose-500/35 bg-ink-900/90 p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-ink-800">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-rose-400">
              <ShieldAlert className="h-4 w-4" />
              Try to Break It · Live Adversarial Guardrail Audit
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              4 Live Testnet RPC Rejections &amp; Guardrail Checks
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Click any check (or run all 4) to watch deployed Testnet contracts fail closed on
              inflated proofs, over-cap payouts, and unauthorized attackers.
            </p>
          </div>

          <button
            onClick={runAllAdversarialChecks}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-500 text-white font-semibold text-xs hover:bg-rose-400 transition-colors shrink-0"
          >
            <Play className="h-3.5 w-3.5" />
            Run All 4 Live Checks
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            {
              key: "allowed" as const,
              title: "1. Allowlisted Contractor Within Cap",
              call: "PayrollPolicy::can_execute(contractor, 2400)",
              expected: "Expected: true",
            },
            {
              key: "overcap" as const,
              title: "2. Over-Cap Payroll Attempt (50,000 > 10,000)",
              call: "PayrollPolicy::can_execute(contractor, 50000)",
              expected: "Expected: false (blocked by max_cycle_spend)",
            },
            {
              key: "attacker" as const,
              title: "3. Unlisted Attacker Recipient",
              call: "PayrollPolicy::can_execute(attacker, 100)",
              expected: "Expected: false (blocked by recipient allowlist)",
            },
            {
              key: "inflated" as const,
              title: "4. Forged / Inflated Income Threshold (8,000 > 7,400)",
              call: "IncomeVerifier::verify_income_proof(..., threshold=8000)",
              expected: "Expected: HostError: Error(Contract, #3604) InvalidProof",
            },
          ].map((item) => {
            const state = advResults[item.key];
            return (
              <div
                key={item.key}
                className="rounded-xl border border-ink-800 bg-ink-950/80 p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <button
                      onClick={() => runAdversarialCheck(item.key)}
                      disabled={state.status === "running"}
                      className="px-2.5 py-1 rounded-lg bg-ink-800 border border-ink-700 text-[11px] font-mono text-cyan-300 hover:border-cyan-400/50 disabled:opacity-50 shrink-0"
                    >
                      {state.status === "running" ? "Running…" : "Simulate"}
                    </button>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 break-all">
                    {item.call}
                  </div>
                  <div className="text-[11px] text-slate-500">{item.expected}</div>
                </div>

                {state.status === "done" && (
                  <div
                    className={`rounded-lg border p-2.5 font-mono text-[11px] break-all space-y-1.5 ${
                      state.passedExpectation
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                        : "border-rose-500/40 bg-rose-500/10 text-rose-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge
                        status={state.passedExpectation ? "verified" : "failed"}
                        detail={state.passedExpectation ? "gate enforced" : "unexpected"}
                      />
                      <span className="text-[10px]">{state.latencyMs} ms</span>
                    </div>
                    <div className="text-[10px] opacity-90">{state.rawOutput}</div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
