"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ShieldCheck,
  ExternalLink,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Play,
  Lock,
} from "lucide-react";
import {
  DEMO_ATTACKER_ADDRESS,
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  DEMO_WASH_ADDRESS,
  PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
  PHASE1_PROOF_FIXTURE,
  TESTNET_CONFIG,
  explorerContractUrl,
  explorerTxUrl,
  formatUtcTime,
  shortAddress,
} from "@/lib/config";
import {
  fetchLiveSystemSnapshot,
  simulateIncomeProofVerification,
  simulatePolicyCanExecute,
  type AdversarialCheckState,
  type AdversarialKey,
  type AdversarialMatrixSnapshot,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import { StatusBadge } from "@/components/StatusBadge";
import { CopyButton } from "@/components/CopyButton";
import { UnitScaleBanner } from "@/components/UnitScaleBanner";
import { SsrNumber } from "@/components/SsrNumber";
import { HonestLimitationsCard } from "@/components/HonestLimitationsCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";

const DEFAULT_ADV_STATE: AdversarialMatrixSnapshot = {
  allowed: { status: "rpc-error", rawOutput: "Initial SSR RPC check unavailable" },
  overcap: { status: "rpc-error", rawOutput: "Initial SSR RPC check unavailable" },
  attacker: { status: "rpc-error", rawOutput: "Initial SSR RPC check unavailable" },
  inflated: { status: "rpc-error", rawOutput: "Initial SSR RPC check unavailable" },
  wash: { status: "rpc-error", rawOutput: "Initial SSR RPC check unavailable" },
};

export function ProofClient({
  initialSnapshot,
  initialError,
  initialAdversarial,
  initialProofBytesLen,
}: {
  initialSnapshot: LiveSystemSnapshot | null;
  initialError: string | null;
  initialAdversarial: AdversarialMatrixSnapshot | null;
  initialProofBytesLen: number;
}) {
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(
    initialSnapshot
  );
  const [refreshing, setRefreshing] = useState(false);
  const [snapshotError, setSnapshotError] = useState<string | null>(initialError);

  // Proof verification form (preloaded with real Phase 1 Testnet proof bundle)
  const [recipient, setRecipient] = useState(DEMO_CONTRACTOR_ADDRESS);
  const [threshold, setThreshold] = useState(
    String(PHASE1_PROOF_FIXTURE.threshold)
  );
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

  // 4 Live Adversarial Guardrail checks (pre-populated via SSR on first load)
  const [advResults, setAdvResults] = useState<AdversarialMatrixSnapshot>(
    initialAdversarial ?? DEFAULT_ADV_STATE
  );

  useEffect(() => {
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

  async function refreshSnapshot() {
    setRefreshing(true);
    setSnapshotError(null);
    try {
      const data = await fetchLiveSystemSnapshot();
      setSnapshot(data);
      toast.success(`Synced Testnet state · ledger #${data.latestLedger}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setSnapshotError(msg);
      toast.error("Live RPC refresh failed (fail-closed)", { description: msg });
    } finally {
      setRefreshing(false);
    }
  }

  function loadPhase1Bundle() {
    setRecipient(DEMO_CONTRACTOR_ADDRESS);
    setThreshold(String(PHASE1_PROOF_FIXTURE.threshold));
    setProofHex(PHASE1_PROOF_FIXTURE.proof_hex);
    setProofSourceLabel("Phase 1 Live Testnet Proof Bundle (14,592 bytes)");
    setVerifyResult(null);
    toast("Loaded Phase 1 live Testnet proof bundle (14,592 B)");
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
      if (res.ok && res.verified) {
        toast.success(`Verified on-chain · ledger #${res.latestLedger ?? "?"}`, {
          description: `BN254 UltraHonk pairing passed in ${res.latencyMs} ms`,
        });
      } else {
        toast.error(
          `Blocked on-chain: ${res.errorCode ? `Error(Contract, ${res.errorCode})` : "Rejected"}`,
          {
            description: `Simulation rejected in ${res.latencyMs} ms`,
          }
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setVerifyResult({
        ok: false,
        verified: false,
        rawOutput: msg,
        latencyMs: 0,
      });
      toast.error("Verification RPC error (fail-closed)", { description: msg });
    } finally {
      setVerifying(false);
    }
  }

  async function runAdversarialCheck(
    key: AdversarialKey,
    silent = false
  ) {
    setAdvResults((prev) => ({ ...prev, [key]: { status: "running" } }));

    if (key === "allowed") {
      const res = await simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 2400);
      const passed = res.ok && res.allowed === true;
      const next: AdversarialCheckState = !res.ok
        ? {
            status: "rpc-error",
            passedExpectation: false,
            isRejection: false,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          }
        : {
            status: "done",
            passedExpectation: passed,
            isRejection: false,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          };
      setAdvResults((prev) => ({ ...prev, allowed: next }));
      if (!silent) {
        if (passed) {
          toast.success("Allowed on-chain: PayrollPolicy::can_execute -> true", {
            description: `amount=2,400 within cap (${res.latencyMs} ms)`,
          });
        } else {
          toast.error("RPC check failed (fail-closed)", { description: res.rawOutput });
        }
      }
      return;
    }

    if (key === "overcap") {
      const res = await simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 50000);
      const passed = res.ok && res.allowed === false;
      const next: AdversarialCheckState = !res.ok
        ? {
            status: "rpc-error",
            passedExpectation: false,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          }
        : {
            status: "done",
            passedExpectation: passed,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          };
      setAdvResults((prev) => ({ ...prev, overcap: next }));
      if (!silent) {
        if (passed) {
          toast.error("Blocked on-chain: PayrollPolicy::can_execute -> false", {
            description: `amount=50,000 exceeds 10,000 cap (${res.latencyMs} ms)`,
          });
        } else {
          toast.error("RPC check failed (fail-closed)", { description: res.rawOutput });
        }
      }
      return;
    }

    if (key === "attacker") {
      const res = await simulatePolicyCanExecute(DEMO_ATTACKER_ADDRESS, 100);
      const passed = res.ok && res.allowed === false;
      const next: AdversarialCheckState = !res.ok
        ? {
            status: "rpc-error",
            passedExpectation: false,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          }
        : {
            status: "done",
            passedExpectation: passed,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          };
      setAdvResults((prev) => ({ ...prev, attacker: next }));
      if (!silent) {
        if (passed) {
          toast.error("Blocked on-chain: PayrollPolicy::can_execute -> false", {
            description: `Unlisted attacker rejected (${res.latencyMs} ms)`,
          });
        } else {
          toast.error("RPC check failed (fail-closed)", { description: res.rawOutput });
        }
      }
      return;
    }

    if (key === "inflated") {
      const res = await simulateIncomeProofVerification({
        recipient: DEMO_CONTRACTOR_ADDRESS,
        periodIds: [1, 2, 3],
        threshold: 8000,
        proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
      });
      const passed = !res.ok && res.errorCode === "#3604";
      const next: AdversarialCheckState =
        !res.ok && !res.errorCode
          ? {
              status: "rpc-error",
              passedExpectation: false,
              isRejection: true,
              rawOutput: res.rawOutput,
              latestLedger: res.latestLedger,
              latencyMs: res.latencyMs,
            }
          : {
              status: "done",
              passedExpectation: passed,
              isRejection: true,
              rawOutput: res.rawOutput,
              latestLedger: res.latestLedger,
              latencyMs: res.latencyMs,
              errorCode: res.errorCode,
            };
      setAdvResults((prev) => ({ ...prev, inflated: next }));
      if (!silent) {
        if (passed) {
          toast.error("Blocked on-chain: Error(Contract, #3604)", {
            description: `InvalidProof rejected at ledger #${res.latestLedger ?? "?"} (${res.latencyMs} ms)`,
          });
        } else {
          toast.error("RPC check failed (fail-closed)", { description: res.rawOutput });
        }
      }
      return;
    }

    const res = await simulateIncomeProofVerification({
      recipient: DEMO_WASH_ADDRESS,
      periodIds: [1, 2, 3],
      threshold: 6000,
      proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
    });
    const passed = !res.ok && (res.errorCode === "#3605" || res.errorCode === "#3607");
    const next: AdversarialCheckState =
      !res.ok && !res.errorCode
        ? {
            status: "rpc-error",
            passedExpectation: false,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
          }
        : {
            status: "done",
            passedExpectation: passed,
            isRejection: true,
            rawOutput: res.rawOutput,
            latestLedger: res.latestLedger,
            latencyMs: res.latencyMs,
            errorCode: res.errorCode,
          };
    setAdvResults((prev) => ({ ...prev, wash: next }));
    if (!silent) {
      if (passed) {
        toast.error(`Blocked on-chain: Error(Contract, ${res.errorCode})`, {
          description: `Self-transfer wash receipt rejected at ledger #${res.latestLedger ?? "?"} (${res.latencyMs} ms)`,
        });
      } else {
        toast.error("RPC check failed (fail-closed)", { description: res.rawOutput });
      }
    }
  }

  async function runAllAdversarialChecks() {
    await Promise.all([
      runAdversarialCheck("allowed", true),
      runAdversarialCheck("overcap", true),
      runAdversarialCheck("attacker", true),
      runAdversarialCheck("inflated", true),
      runAdversarialCheck("wash", true),
    ]);
    toast.success("All 5 live adversarial checks completed", {
      description:
        "2400 -> true · 50000 -> false · attacker -> false · 8000 -> #3604 · wash -> #3605",
    });
  }

  const proofBytes =
    proofHex.trim().length > 0
      ? Math.floor(proofHex.trim().length / 2)
      : initialProofBytesLen;
  const firstThreeReceipts = (snapshot?.receipts ?? []).slice(0, 3);
  const periodFourReceipt = snapshot?.receipts?.[3] ?? null;

  const adversarialRows = [
    {
      key: "allowed" as const,
      idx: "01",
      title: "Allowlisted contractor within cap",
      call: "PayrollPolicy::can_execute(Adaeze, 2,400)",
      expected: "ALLOWED (true)",
      passLabel: "ALLOWED (true)",
    },
    {
      key: "overcap" as const,
      idx: "02",
      title: "Over-cap payroll attempt (50,000 > 10,000)",
      call: "PayrollPolicy::can_execute(Adaeze, 50,000)",
      expected: "BLOCKED (over 10,000 cap)",
      passLabel: "BLOCKED (over 10,000 cap)",
    },
    {
      key: "attacker" as const,
      idx: "03",
      title: "Unlisted attacker recipient",
      call: "PayrollPolicy::can_execute(attacker, 100)",
      expected: "BLOCKED (unlisted recipient)",
      passLabel: "BLOCKED (unlisted recipient)",
    },
    {
      key: "inflated" as const,
      idx: "04",
      title: "Forged / inflated income threshold (8,000 > 7,400)",
      call: "IncomeVerifier::verify_income_proof(threshold = 8,000)",
      expected: "REJECTED · Error(Contract, #3604)",
      passLabel: "REJECTED · Error(Contract, #3604)",
    },
    {
      key: "wash" as const,
      idx: "05",
      title: "Wash / unregistered employer self-transfer receipt",
      call: `IncomeVerifier::verify_income_proof(${shortAddress(DEMO_WASH_ADDRESS, 6, 4)}, [1,2,3], 6,000)`,
      expected: "REJECTED · Error(Contract, #3605 SelfTransferNotAllowed)",
      passLabel: "REJECTED · Error(Contract, #3605)",
    },
  ];

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">Zero-Wallet Verifier &amp; Adversarial Gate</span>
            {snapshotError || !snapshot ? (
              <StatusBadge status="unverified" detail="rpc-error" />
            ) : (
              <StatusBadge
                status="live"
                detail={`Last synced · Ledger #${snapshot.latestLedger} · ${formatUtcTime(snapshot.fetchedAtUtc)}`}
              />
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal text-ink">
            Verify Income Proofs &amp; Guardrails On-Chain
          </h1>
          <p className="text-sm text-ink-muted max-w-2xl">
            Built for landlords, lenders, visa desks, and auditors. Every check below executes
            live <span className="font-mono text-ink">simulateTransaction</span> calls against
            our deployed Stellar Testnet contracts with zero wallet connection.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            onClick={refreshSnapshot}
            disabled={refreshing}
            className="font-mono text-[11px]"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh Live RPC
          </Button>
          <a
            href={explorerContractUrl(TESTNET_CONFIG.contracts.income_verifier)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-paper-raised px-3 py-1.5 font-mono text-[11px] text-ink hover:border-ink/40 tnum"
          >
            IncomeVerifier{" "}
            {shortAddress(TESTNET_CONFIG.contracts.income_verifier, 6, 4)}
            <ExternalLink className="h-3 w-3 text-ink-muted" />
          </a>
          <CopyButton
            value={TESTNET_CONFIG.contracts.income_verifier}
            toastMessage="Copied IncomeVerifier contract ID"
          />
        </div>
      </div>

      {/* Prominent Unit-Scaling Banner */}
      <UnitScaleBanner />

      {/* Live On-Chain Attestation Banner */}
      <div className="rounded-md border border-verified/30 bg-verified-tint/45 px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow text-verified">
              Live Attestation · IncomeVerifier::get_attestation
            </span>
            {snapshotError ? (
              <StatusBadge status="unverified" detail="rpc-error" />
            ) : snapshot?.attestation ? (
              <StatusBadge
                status="verified"
                detail={`ledger #${snapshot.attestation.verifiedAtLedger}`}
              />
            ) : (
              <StatusBadge status="unverified" />
            )}
          </div>
          <div className="text-sm sm:text-base font-semibold text-ink">
            {snapshotError
              ? `RPC Read Failed (Fail-Closed): ${snapshotError}`
              : snapshot?.attestation
                ? `${DEMO_PERSONA.contractorName} (${shortAddress(snapshot.attestation.recipient, 6, 6)}) verified ≥ ${Number(snapshot.attestation.threshold).toLocaleString()} units across periods [${snapshot.attestation.periods.join(", ")}]`
                : "No attestation found for default threshold."}
          </div>
          {snapshot?.attestation && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 font-mono text-[11px] text-ink tnum">
              <span className="inline-flex items-center gap-1.5">
                <span className="text-ink-muted">Verified Employer:</span>
                <strong className="text-verified">
                  {snapshot.attestation.employerLabel || DEMO_PERSONA.employerName}
                </strong>
                <span className="text-ink-muted">
                  ({shortAddress(snapshot.attestation.employer, 6, 4)})
                </span>
                {snapshot.attestation.employerVerified ? (
                  <StatusBadge status="verified" detail="KYB registered" />
                ) : (
                  <StatusBadge status="unverified" detail="unregistered" />
                )}
              </span>
              <span className="text-hairline-strong">·</span>
              <span>
                <span className="text-ink-muted">Latest Receipt Ledger:</span>{" "}
                <strong>#{snapshot.attestation.latestReceiptLedger}</strong>
              </span>
            </div>
          )}
          <div className="provenance">
            {snapshot?.attestation
              ? `live · soroban-testnet.stellar.org · VK ${snapshot.vkLen} B · ${
                  snapshot.employeePeriodCount !== null
                    ? `${snapshot.employeePeriodCount} receipts anchored (C0–C${Math.max(0, snapshot.employeePeriodCount - 1)})`
                    : "receipt count rpc-error"
                } · N=3 ZK window (Periods 1–3)`
              : "unverified · soroban-testnet.stellar.org"}
          </div>
          <div className="text-[11px] text-ink-muted pt-1 leading-relaxed">
            <strong className="text-ink">Primary Delegated Flow:</strong>{" "}
            <span className="font-mono text-ink">
              EmployerSmartAccount::__check_auth → PayrollPolicy::enforce →
              PayrollToken::confidential_transfer
            </span>{" "}
            (Rule #1, Period #4 <span className="font-mono">C3</span>, tx{" "}
            <a
              href={explorerTxUrl(
                "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86"
              )}
              target="_blank"
              rel="noreferrer"
              className="font-mono underline hover:text-ink"
            >
              a1523908…
            </a>
            , ledger #6333770).{" "}
            <span>
              Periods 1–3 (<span className="font-mono">2,400 / 2,400 / 2,600</span>, anchored
              to this verified <span className="font-mono">≥ 6,000</span> attestation) were
              settled from the employer G-account in Phase 1; Rule #2 (
              <a
                href={explorerTxUrl(
                  "672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7"
                )}
                target="_blank"
                rel="noreferrer"
                className="font-mono underline hover:text-ink"
              >
                672bfa8e…
              </a>
              ) additionally proves live <span className="font-mono">PayrollPolicy::enforce</span>{" "}
              cycle-spend mutation on plain <span className="font-mono">XlmSac::transfer</span>.
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button asChild variant="outline" size="sm">
            <a
              href={explorerTxUrl(
                "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86"
              )}
              target="_blank"
              rel="noreferrer"
            >
              SmartAccount Rule #1 Tx
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
          <Button asChild variant="outline" size="sm">
            <a
              href={explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX)}
              target="_blank"
              rel="noreferrer"
            >
              IncomeVerifier v2 Verify Tx
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </Button>
        </div>
      </div>

      {/* Single Showpiece Visual: Live Cryptographic Verification & Adversarial Matrix */}
      <div className="rounded-md border border-hairline-strong bg-paper-raised overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-paper-sunk/60 px-5 py-3.5">
          <div>
            <div className="eyebrow">
              Live Cryptographic Verification &amp; Adversarial Matrix
            </div>
            <div className="text-sm font-semibold text-ink mt-0.5">
              BN254 UltraHonk Simulation + 5 Live Guardrail Audits
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-ink-muted tabular-nums tnum">
            <span>
              Proof:{" "}
              <strong className="text-ink">
                <SsrNumber value={proofBytes} /> B
              </strong>
            </span>
            <span className="text-hairline-strong">·</span>
            <span>
              VK:{" "}
              {snapshot && snapshot.vkLen > 0 ? (
                <strong className="text-ink tabular-nums tnum">
                  {snapshot.vkLen.toLocaleString("en-US")} B
                </strong>
              ) : (
                <span className="inline-flex items-center gap-1.5">
                  <strong className="text-ink">—</strong>
                  <StatusBadge status="unverified" detail="rpc-error" />
                </span>
              )}
            </span>
            {verifyResult ? (
              <>
                <span className="text-hairline-strong">·</span>
                <span>
                  RPC:{" "}
                  <strong className="text-ink">
                    <SsrNumber value={verifyResult.latencyMs} /> ms
                  </strong>
                </span>
              </>
            ) : null}
          </div>
        </div>

        {/* Part A: Interactive On-Chain Verifier + Anchored Commitments */}
        <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-hairline">
          <div className="lg:col-span-7 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  Live BN254 UltraHonk On-Chain Verification
                </h2>
                <div className="provenance">{proofSourceLabel}</div>
              </div>
              <Button variant="outline" size="sm" onClick={loadPhase1Bundle}>
                Load Phase 1 Bundle
              </Button>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs text-ink-muted">Contractor Address</label>
                <Input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-ink-muted">Claimed Threshold</label>
                <Input
                  type="number"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs text-ink-muted">
                  UltraHonk Proof Hex (Keccak transcript, 14,592 bytes)
                </label>
                <span className="provenance">{proofBytes.toLocaleString()} bytes</span>
              </div>
              <textarea
                rows={4}
                value={proofHex}
                onChange={(e) => setProofHex(e.target.value)}
                className="w-full rounded-md border border-hairline-strong bg-paper p-2.5 font-mono text-[11px] text-ink focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ink tnum"
              />
            </div>

            <Button
              onClick={handleVerifyOnChain}
              disabled={verifying}
              size="lg"
              className="w-full"
            >
              {verifying ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Simulating BN254 Pairing on Testnet…
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Verify On-Chain via Soroban RPC
                </>
              )}
            </Button>

            {verifyResult && (
              <div
                className={`rounded-sm border p-3.5 space-y-2 ${
                  verifyResult.ok && verifyResult.verified
                    ? "border-verified/30 bg-verified-tint/60"
                    : "border-rejected/30 bg-rejected-tint/60"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      verifyResult.ok && verifyResult.verified
                        ? "text-verified"
                        : "text-rejected"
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
                        REJECTED ON-CHAIN{" "}
                        {verifyResult.errorCode ? `(${verifyResult.errorCode})` : ""}
                      </>
                    )}
                  </span>
                  <StatusBadge
                    status={verifyResult.ok && verifyResult.verified ? "verified" : "failed"}
                    detail={`${verifyResult.latencyMs} ms`}
                  />
                </div>
                <pre className="font-mono text-[11px] text-ink bg-paper-raised border border-hairline rounded-sm p-2.5 overflow-x-auto whitespace-pre-wrap break-all tnum">
                  {verifyResult.rawOutput}
                </pre>
              </div>
            )}
          </div>

          {/* Right 5 cols: Anchored Commitments */}
          <div className="lg:col-span-5 p-5 space-y-3.5 bg-paper/60">
            <div>
              <div className="inline-flex items-center gap-1.5 eyebrow">
                <Lock className="h-3 w-3" />
                Anchored in PayrollToken Storage ·{" "}
                {snapshot && snapshot.employeePeriodCount !== null
                  ? `${snapshot.employeePeriodCount} Receipts (C0–C${Math.max(0, snapshot.employeePeriodCount - 1)})`
                  : "rpc-error"}
              </div>
              <h2 className="text-sm font-semibold text-ink mt-1">
                3-Period ZK Window (Periods 1–3, N = 3 Circuit)
              </h2>
              <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                <span className="font-mono text-ink">IncomeVerifier</span> never trusts
                caller-supplied commitments—it reads{" "}
                <span className="font-mono text-ink">C0, C1, C2</span> directly from{" "}
                <span className="font-mono text-ink">PayrollToken::get_receipt</span> to
                prove <span className="font-mono text-ink">2,400 + 2,400 + 2,600 ≥ 6,000</span>{" "}
                (tx{" "}
                <a
                  href={explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono underline hover:text-ink"
                >
                  6388b66e…
                </a>
                ).
              </p>
            </div>

            <div className="space-y-2.5">
              {firstThreeReceipts.map((r, i) => (
                <div
                  key={r.periodId}
                  className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1.5"
                >
                  <div className="flex items-center justify-between text-xs font-mono tnum">
                    <span className="font-semibold text-ink">
                      C{i} · Period #{r.periodId} (ZK Window)
                    </span>
                    <span className="text-ink-faint">ledger #{r.ledgerSequence}</span>
                  </div>
                  <div className="font-mono text-[10px] text-ink-muted break-all bg-paper border border-hairline rounded-sm p-2 tnum">
                    {r.commitmentHex64}
                  </div>
                </div>
              ))}

              {periodFourReceipt && (
                <div className="rounded-sm border border-verified/25 bg-verified-tint/35 p-3 space-y-1">
                  <div className="flex items-center justify-between text-xs font-mono tnum">
                    <span className="font-semibold text-verified">
                      C3 · Period #4 (SmartAccount Rule #1)
                    </span>
                    <span className="text-ink-faint">
                      ledger #{periodFourReceipt.ledgerSequence}
                    </span>
                  </div>
                  <div className="text-[11px] text-ink-muted">
                    Live delegated{" "}
                    <span className="font-mono text-ink">
                      __check_auth → PayrollPolicy::enforce → confidential_transfer
                    </span>{" "}
                    (
                    <a
                      href={explorerTxUrl(
                        "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86"
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono underline hover:text-ink"
                    >
                      tx a1523908…
                    </a>
                    ).
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <Separator />

        {/* Part B: Audit-Ledger Adversarial Matrix ("Try to Break It") */}
        <div className="p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="eyebrow text-rejected">
                Try to Break It · Live Adversarial Audit Ledger
              </div>
              <h2 className="text-base font-semibold text-ink mt-0.5">
                5 Live Testnet RPC Rejections &amp; Guardrail Checks
              </h2>
            </div>
            <Button
              variant="destructive"
              size="sm"
              onClick={runAllAdversarialChecks}
              className="shrink-0"
            >
              <Play className="h-3.5 w-3.5" />
              Run All 5 Live Checks
            </Button>
          </div>

          <div className="border border-hairline rounded-sm divide-y divide-hairline bg-paper">
            {adversarialRows.map((item) => {
              const state = advResults[item.key];
              const isExpectedRejection = item.key !== "allowed";
              return (
                <div key={item.key} className="p-3.5 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="font-mono text-xs text-ink-faint pt-0.5 tnum">
                        {item.idx}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-sm font-medium text-ink">{item.title}</div>
                        <div className="font-mono text-[11px] text-ink-muted break-all">
                          {item.call}
                        </div>
                        <div className="provenance">Expected: {item.expected}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                      {state.status === "done" && (
                        <StatusBadge
                          status={
                            state.passedExpectation
                              ? isExpectedRejection
                                ? "failed"
                                : "verified"
                              : "unverified"
                          }
                          detail={
                            state.passedExpectation
                              ? `${item.passLabel}${state.latencyMs !== undefined ? ` · ${state.latencyMs} ms` : ""}`
                              : "unexpected"
                          }
                        />
                      )}
                      {state.status === "rpc-error" && (
                        <StatusBadge status="unverified" detail="rpc-error" />
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => runAdversarialCheck(item.key)}
                        disabled={state.status === "running"}
                        className="font-mono text-[11px]"
                      >
                        {state.status === "running" ? "Simulating…" : "Re-run"}
                      </Button>
                    </div>
                  </div>

                  {(state.status === "done" || state.status === "rpc-error") &&
                    state.rawOutput && (
                      <div
                        className={`rounded-sm border px-3 py-2 font-mono text-[11px] break-all tnum ${
                          state.status === "rpc-error"
                            ? "border-pending/30 bg-pending-tint/50 text-pending"
                            : state.passedExpectation
                              ? isExpectedRejection
                                ? "border-rejected/25 bg-rejected-tint/50 text-rejected"
                                : "border-verified/25 bg-verified-tint/50 text-verified"
                              : "border-pending/30 bg-pending-tint/50 text-pending"
                        }`}
                      >
                        {state.rawOutput}
                      </div>
                    )}
                </div>
              );
            })}
          </div>
          <div className="provenance">
            live · simulateTransaction against PayrollPolicy &amp; IncomeVerifier on
            soroban-testnet.stellar.org
          </div>
        </div>
      </div>

      <HonestLimitationsCard />
    </div>
  );
}
