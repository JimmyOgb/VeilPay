"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import {
  Building2,
  UserCheck,
  Wallet,
  Eye,
  RefreshCw,
  ExternalLink,
  Lock,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  TrendingUp,
  Play,
} from "lucide-react";
import {
  DEMO_ATTACKER_ADDRESS,
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_EMPLOYER_ADDRESS,
  DEMO_PERSONA,
  PHASE1_EVIDENCE,
  PHASE1_PROOF_FIXTURE,
  TESTNET_CONFIG,
  explorerAccountUrl,
  explorerContractUrl,
  explorerTxUrl,
  formatRawStroops,
  formatStroopsToXlm,
  shortAddress,
} from "@/lib/config";
import {
  buildPreparedContractTx,
  fetchLiveSystemSnapshot,
  simulateIncomeProofVerification,
  simulatePolicyCanExecute,
  submitSignedXdr,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import {
  connectMetaMaskStellar,
  connectVarialWallet,
  signWithConnectedWallet,
  type WalletSession,
} from "@/lib/wallets";
import { StatusBadge } from "@/components/StatusBadge";

type TabId = "employer" | "contractor";

interface GeneratedProofState {
  threshold: number;
  proofHex: string;
  proofBytesLen: number;
  commitmentsHex64: string[];
  durationMs: number;
}

export default function ConsolePage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("employer");
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [rpcError, setRpcError] = useState<string | null>(null);

  // Wallet session (defaults to Read-Only Live Testnet Explorer)
  const [wallet, setWallet] = useState<WalletSession>({
    kind: "readonly",
    publicKey: null,
    label: "Read-Only Live Testnet Explorer",
  });
  const [walletError, setWalletError] = useState<string | null>(null);
  const [txStatus, setTxStatus] = useState<{
    kind: "idle" | "pending" | "success" | "error";
    message: string;
    txHash?: string;
  }>({ kind: "idle", message: "" });

  // Employer action inputs
  const [depositXlm, setDepositXlm] = useState("10");
  const [blendXlm, setBlendXlm] = useState("10");

  // Contractor ZK prover state
  const [thresholdInput, setThresholdInput] = useState(
    String(DEMO_PERSONA.defaultThreshold)
  );
  const [proving, setProving] = useState(false);
  const [proveError, setProveError] = useState<string | null>(null);
  const [generatedProof, setGeneratedProof] =
    useState<GeneratedProofState | null>(null);

  // Quick "Try to Break It" inline state
  const [breakTestRunning, setBreakTestRunning] = useState<string | null>(null);
  const [breakResult, setBreakResult] = useState<{
    title: string;
    blocked: boolean;
    rawOutput: string;
    latencyMs: number;
  } | null>(null);

  async function refreshChainState() {
    setLoading(true);
    setRpcError(null);
    try {
      const data = await fetchLiveSystemSnapshot();
      setSnapshot(data);
    } catch (err) {
      setRpcError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refreshChainState();
  }, []);

  async function handleConnectVarial() {
    setWalletError(null);
    try {
      const session = await connectVarialWallet();
      setWallet(session);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleConnectMetaMask() {
    setWalletError(null);
    try {
      const session = await connectMetaMaskStellar();
      setWallet(session);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : String(err));
    }
  }

  function handleDisconnect() {
    setWalletError(null);
    setWallet({
      kind: "readonly",
      publicKey: null,
      label: "Read-Only Live Testnet Explorer",
    });
  }

  async function executeVaultAction(action: "deposit_float" | "deploy_idle_to_yield") {
    if (wallet.kind === "readonly" || !wallet.publicKey) {
      setTxStatus({
        kind: "error",
        message:
          "Read-Only Explorer mode active. Connect Varial (Freighter) or MetaMask (Stellar) with a funded Testnet account to sign live writes, or run the Try-to-Break-It simulations below with zero wallet.",
      });
      return;
    }

    setTxStatus({ kind: "pending", message: `Preparing ${action} transaction on Stellar Testnet…` });
    try {
      const xlmVal = Number(action === "deposit_float" ? depositXlm : blendXlm);
      if (!Number.isFinite(xlmVal) || xlmVal <= 0) {
        throw new Error("Enter a positive XLM amount.");
      }
      const stroops = BigInt(Math.round(xlmVal * 10_000_000));
      const args =
        action === "deposit_float"
          ? [
              new Address(wallet.publicKey).toScVal(),
              nativeToScVal(stroops, { type: "i128" }),
            ]
          : [nativeToScVal(stroops, { type: "i128" })];

      const unsignedXdr = await buildPreparedContractTx({
        sourcePublicKey: wallet.publicKey,
        contractId: TESTNET_CONFIG.contracts.treasury_vault,
        method: action,
        args,
      });

      setTxStatus({
        kind: "pending",
        message: `Waiting for ${wallet.label} signature…`,
      });
      const signedXdr = await signWithConnectedWallet(wallet, unsignedXdr);
      const sent = await submitSignedXdr(signedXdr);
      setTxStatus({
        kind: "success",
        message: `Submitted ${action} (${sent.status}). Refreshing live RPC state…`,
        txHash: sent.hash,
      });
      await refreshChainState();
    } catch (err) {
      setTxStatus({
        kind: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  async function handleGenerateProof() {
    setProving(true);
    setProveError(null);
    setGeneratedProof(null);
    try {
      const thresholdNum = Number(thresholdInput);
      const res = await fetch("/api/prove", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amounts: DEMO_PERSONA.amounts,
          blindings: DEMO_PERSONA.blindings,
          threshold: thresholdNum,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Proof generation failed");
      }
      setGeneratedProof({
        threshold: data.threshold,
        proofHex: data.proofHex,
        proofBytesLen: data.proofBytesLen,
        commitmentsHex64: data.commitmentsHex64,
        durationMs: data.durationMs,
      });
    } catch (err) {
      setProveError(err instanceof Error ? err.message : String(err));
    } finally {
      setProving(false);
    }
  }

  function handleSendToVerifier() {
    if (!generatedProof) return;
    if (typeof window !== "undefined") {
      window.sessionStorage.setItem(
        "veilpay_generated_proof",
        JSON.stringify({
          recipient: DEMO_CONTRACTOR_ADDRESS,
          periodIds: [1, 2, 3],
          threshold: generatedProof.threshold,
          proofHex: generatedProof.proofHex,
          generatedAtUtc: new Date().toISOString(),
        })
      );
    }
    router.push("/proof?source=generated");
  }

  async function runQuickBreakTest(kind: "overcap" | "attacker" | "inflated") {
    setBreakTestRunning(kind);
    setBreakResult(null);
    if (kind === "overcap") {
      const res = await simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 50000);
      setBreakResult({
        title: "Over-Cap Spend (amount = 50,000 > 10,000 cap)",
        blocked: res.ok && !res.allowed,
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
    } else if (kind === "attacker") {
      const res = await simulatePolicyCanExecute(DEMO_ATTACKER_ADDRESS, 100);
      setBreakResult({
        title: "Unlisted Attacker Recipient (amount = 100)",
        blocked: res.ok && !res.allowed,
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
    } else {
      const res = await simulateIncomeProofVerification({
        recipient: DEMO_CONTRACTOR_ADDRESS,
        periodIds: [1, 2, 3],
        threshold: 8000,
        proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
      });
      setBreakResult({
        title: "Inflated Income Claim (threshold = 8,000 > 7,400)",
        blocked: !res.ok && res.errorCode === "#3604",
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
    }
    setBreakTestRunning(null);
  }

  const totalPrivateIncome = DEMO_PERSONA.amounts.reduce((a, b) => a + b, 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Header & Wallet Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-ink-800">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
              VeilPay Live Console
            </span>
            {rpcError ? (
              <StatusBadge status="failed" detail="RPC error" />
            ) : loading || !snapshot ? (
              <StatusBadge status="unverified" detail="loading RPC" />
            ) : (
              <StatusBadge status="live" detail={`Ledger #${snapshot.latestLedger}`} />
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Employer Treasury &amp; Contractor Private Inbox
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Preloaded with live Stellar Testnet contracts—inspect Blend v2 yield, policy rules,
            and encrypted pay receipts immediately with zero wallet connection.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border ${
                wallet.kind === "readonly"
                  ? "border-cyan-400/30 bg-cyan-400/10 text-cyan-300"
                  : "border-emerald-400/40 bg-emerald-400/10 text-emerald-300"
              }`}
            >
              {wallet.kind === "readonly" ? (
                <Eye className="h-3.5 w-3.5" />
              ) : (
                <Wallet className="h-3.5 w-3.5" />
              )}
              {wallet.kind === "readonly"
                ? "Read-Only Explorer"
                : `${wallet.label}: ${shortAddress(wallet.publicKey || "", 5, 4)}`}
            </span>

            {wallet.kind === "readonly" ? (
              <>
                <button
                  onClick={handleConnectVarial}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-ink-800 border border-ink-700 text-slate-100 hover:border-cyan-400/60 transition-colors"
                >
                  Connect Varial
                </button>
                <button
                  onClick={handleConnectMetaMask}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-ink-800 border border-ink-700 text-slate-100 hover:border-amber-400/60 transition-colors"
                >
                  MetaMask (Stellar)
                </button>
              </>
            ) : (
              <button
                onClick={handleDisconnect}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-ink-900 border border-ink-700 text-slate-300 hover:text-white"
              >
                Switch to Read-Only
              </button>
            )}

            <button
              onClick={refreshChainState}
              disabled={loading}
              aria-label="Refresh chain state"
              className="p-1.5 rounded-lg border border-ink-700 bg-ink-900 text-slate-300 hover:text-white disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          {walletError && (
            <div className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/30 rounded-lg px-3 py-1.5 max-w-md">
              {walletError}
            </div>
          )}
        </div>
      </div>

      {/* Exact Unit Scaling Reference Bar */}
      <div className="rounded-xl border border-ink-800 bg-ink-900/70 px-4 py-3 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="font-mono font-semibold text-cyan-300">1:1 Unit Scaling:</span>{" "}
          Vault &amp; Blend v2 use Testnet Native XLM SAC (<span className="font-mono">1 XLM = 10,000,000 stroops</span>).
          Confidential <span className="font-mono">PayrollToken</span> &amp; Noir{" "}
          <span className="font-mono">IncomeVerifier</span> use integer payroll units (
          <span className="font-mono">2,400 / 2,400 / 2,600</span> raw units ={" "}
          <span className="font-mono">$2,400 / $2,400 / $2,600</span> demo payroll;{" "}
          <span className="font-mono">10,000</span> stroops = <span className="font-mono">0.0010 XLM</span> on Stellar Expert).
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-ink-800 pb-3">
        <button
          onClick={() => setActiveTab("employer")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            activeTab === "employer"
              ? "bg-cyan-400 text-ink-950"
              : "bg-ink-900 text-slate-300 border border-ink-800 hover:border-ink-700"
          }`}
        >
          <Building2 className="h-4 w-4" />
          Employer Treasury &amp; Policy
        </button>
        <button
          onClick={() => setActiveTab("contractor")}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            activeTab === "contractor"
              ? "bg-cyan-400 text-ink-950"
              : "bg-ink-900 text-slate-300 border border-ink-800 hover:border-ink-700"
          }`}
        >
          <UserCheck className="h-4 w-4" />
          Contractor Private Inbox ({DEMO_PERSONA.contractorName})
        </button>
      </div>

      {rpcError && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 text-rose-400 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Stellar Testnet RPC Error (Fail-Closed)</div>
            <div className="font-mono text-xs mt-1 break-all">{rpcError}</div>
          </div>
        </div>
      )}

      {/* EMPLOYER TAB */}
      {activeTab === "employer" && (
        <div className="space-y-6">
          {/* Live Vault Stats */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl border border-ink-800 bg-ink-900/90 p-5">
              <div className="text-xs text-slate-400">Total Deposited Float</div>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {snapshot ? formatStroopsToXlm(snapshot.vault.totalDeposited) : "Loading…"}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-1">
                {snapshot ? formatRawStroops(snapshot.vault.totalDeposited) : "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-emerald-300">Blend v2 Deployed Float</span>
                <TrendingUp className="h-4 w-4 text-emerald-400" />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-300 mt-1">
                {snapshot ? formatStroopsToXlm(snapshot.vault.deployedPrincipal) : "Loading…"}
              </div>
              <div className="text-[11px] font-mono text-emerald-400/70 mt-1">
                {snapshot ? formatRawStroops(snapshot.vault.deployedPrincipal) : "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-ink-800 bg-ink-900/90 p-5">
              <div className="text-xs text-slate-400">Vault Idle Balance</div>
              <div className="text-xl font-bold font-mono text-cyan-300 mt-1">
                {snapshot ? formatStroopsToXlm(snapshot.vault.idleBalance) : "Loading…"}
              </div>
              <div className="text-[11px] font-mono text-slate-500 mt-1">
                {snapshot ? formatRawStroops(snapshot.vault.idleBalance) : "—"}
              </div>
            </div>

            <div className="rounded-2xl border border-ink-800 bg-ink-900/90 p-5">
              <div className="text-xs text-slate-400">Active Yield Adapter</div>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {snapshot ? snapshot.vault.yieldAdapterLabel : "Loading…"}
              </div>
              <a
                href={explorerContractUrl(TESTNET_CONFIG.blend_v2_pool)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 hover:underline mt-1"
              >
                Pool {shortAddress(TESTNET_CONFIG.blend_v2_pool, 6, 4)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Employer Actions + Policy Guardrails */}
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Treasury Actions */}
            <div className="rounded-2xl border border-ink-800 bg-ink-900/80 p-6 space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    TreasuryVault Operations
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Deposit plain SEP-41 XLM float or route idle float to live Blend v2 Pool.
                  </p>
                </div>
                <a
                  href={explorerContractUrl(TESTNET_CONFIG.contracts.treasury_vault)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-mono text-cyan-300 hover:underline inline-flex items-center gap-1"
                >
                  Contract
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="space-y-3">
                <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-4">
                  <label className="text-xs font-medium text-slate-300">
                    Deposit Plain Float (XLM)
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={depositXlm}
                      onChange={(e) => setDepositXlm(e.target.value)}
                      className="flex-1 min-w-0 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-cyan-400"
                    />
                    <button
                      onClick={() => executeVaultAction("deposit_float")}
                      className="px-4 py-2 rounded-lg bg-cyan-400 text-ink-950 text-xs font-semibold hover:bg-cyan-300 transition-colors shrink-0"
                    >
                      Deposit Float
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-4">
                  <label className="text-xs font-medium text-slate-300">
                    Deploy Idle Float to Blend v2 Yield (XLM)
                  </label>
                  <div className="mt-2 flex gap-2">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={blendXlm}
                      onChange={(e) => setBlendXlm(e.target.value)}
                      className="flex-1 min-w-0 rounded-lg border border-ink-700 bg-ink-900 px-3 py-2 text-sm font-mono text-white focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      onClick={() => executeVaultAction("deploy_idle_to_yield")}
                      className="px-4 py-2 rounded-lg bg-emerald-400 text-ink-950 text-xs font-semibold hover:bg-emerald-300 transition-colors shrink-0"
                    >
                      Supply Blend v2
                    </button>
                  </div>
                </div>
              </div>

              {txStatus.kind !== "idle" && (
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    txStatus.kind === "success"
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : txStatus.kind === "error"
                        ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                        : "border-cyan-500/40 bg-cyan-500/10 text-cyan-200"
                  }`}
                >
                  <div>{txStatus.message}</div>
                  {txStatus.txHash && (
                    <a
                      href={explorerTxUrl(txStatus.txHash)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-cyan-300 hover:underline mt-1.5"
                    >
                      View tx {shortAddress(txStatus.txHash, 10, 8)}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* PayrollPolicy Smart Account Guardrails */}
            <div className="rounded-2xl border border-ink-800 bg-ink-900/80 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-semibold text-white">
                    PayrollPolicy Guardrails (OZ v0.8.0)
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Installed on EmployerSmartAccount{" "}
                    <span className="font-mono text-slate-300">
                      {shortAddress(TESTNET_CONFIG.oz_v08_support.employer_smart_account, 6, 4)}
                    </span>{" "}
                    (Rule #{DEMO_PERSONA.policyRuleId})
                  </p>
                </div>
                <a
                  href={explorerContractUrl(TESTNET_CONFIG.contracts.payroll_policy)}
                  target="_blank"
                  rel="noreferrer"
                  className="text-xs font-mono text-cyan-300 hover:underline inline-flex items-center gap-1"
                >
                  Contract
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Max Cycle Spend</div>
                  <div className="text-lg font-bold font-mono text-amber-300 mt-0.5">
                    {snapshot
                      ? `${Number(snapshot.policy.maxCycleSpend).toLocaleString()} units`
                      : "—"}
                  </div>
                </div>
                <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Rolling Window</div>
                  <div className="text-lg font-bold font-mono text-white mt-0.5">
                    {snapshot
                      ? `${snapshot.policy.cycleLedgers.toLocaleString()} ledgers`
                      : "—"}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500">≈ 24 hours</div>
                </div>
              </div>

              <div className="rounded-xl border border-ink-800 bg-ink-950/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Allowlisted Recipients</span>
                  <StatusBadge status="verified" detail={`${snapshot?.policy.allowedRecipients.length ?? 0} active`} />
                </div>
                {(snapshot?.policy.allowedRecipients ?? [DEMO_CONTRACTOR_ADDRESS]).map((addr) => (
                  <a
                    key={addr}
                    href={explorerAccountUrl(addr)}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg bg-ink-900 px-3 py-2 font-mono text-[11px] text-cyan-300 hover:bg-ink-850"
                  >
                    <span className="truncate">{addr}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 ml-2" />
                  </a>
                ))}
              </div>

              <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3 text-[11px] text-amber-200/90 leading-relaxed">
                <strong className="text-amber-300">Audit Transparency:</strong>{" "}
                <span className="font-mono">PayrollPolicy::install</span> and live{" "}
                <span className="font-mono">can_execute</span> guardrails are anchored on Testnet
                against <span className="font-mono">EmployerSmartAccount</span>. Phase 1 E2E
                confidential transfers were signed by Employer G-account (
                <span className="font-mono">{shortAddress(DEMO_EMPLOYER_ADDRESS, 5, 4)}</span>),
                while full <span className="font-mono">PayrollPolicy::enforce</span> state
                transitions are verified in <span className="font-mono">cargo test</span>.
              </div>
            </div>
          </div>

          {/* Settled Confidential Payroll Runs */}
          <div className="rounded-2xl border border-ink-800 bg-ink-900/80 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-white">
                  Live Testnet Confidential Payroll History (On-Chain Receipts)
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Each confidential transfer executes <span className="font-mono">PayrollHooks::on_transfer</span>{" "}
                  and stores an immutable 64-byte Grumpkin Pedersen commitment on-chain.
                </p>
              </div>
              <StatusBadge status="verified" detail="3 periods anchored" />
            </div>
            <div className="mt-4 grid sm:grid-cols-3 gap-3">
              {[
                {
                  period: 1,
                  tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_1,
                  commitment: snapshot?.receipts[0]?.commitmentHex64,
                  ledger: snapshot?.receipts[0]?.ledgerSequence,
                },
                {
                  period: 2,
                  tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_2,
                  commitment: snapshot?.receipts[1]?.commitmentHex64,
                  ledger: snapshot?.receipts[1]?.ledgerSequence,
                },
                {
                  period: 3,
                  tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_3,
                  commitment: snapshot?.receipts[2]?.commitmentHex64,
                  ledger: snapshot?.receipts[2]?.ledgerSequence,
                },
              ].map((row) => (
                <div
                  key={row.period}
                  className="rounded-xl border border-ink-800 bg-ink-950/70 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-cyan-300">
                      Pay Period #{row.period}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/30">
                      <Lock className="h-2.5 w-2.5" />
                      Encrypted
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    Ledger #{row.ledger ?? "—"}
                  </div>
                  <div className="text-[10px] font-mono text-slate-500 break-all bg-ink-900 rounded p-2">
                    C{row.period - 1}: {row.commitment ? `${row.commitment.slice(0, 32)}…` : "Loading…"}
                  </div>
                  <a
                    href={explorerTxUrl(row.tx)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-300 hover:underline"
                  >
                    Tx {shortAddress(row.tx, 8, 6)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CONTRACTOR TAB */}
      {activeTab === "contractor" && (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Contractor Profile + Live Encrypted Receipts */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl border border-ink-800 bg-ink-900/90 p-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-ink-800">
                <div>
                  <div className="text-xs font-mono uppercase tracking-wider text-emerald-400">
                    Contractor Private Inbox
                  </div>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    {DEMO_PERSONA.contractorName}
                  </h2>
                  <div className="text-xs text-slate-400">
                    {DEMO_PERSONA.contractorRole} · {DEMO_PERSONA.contractorLocation}
                  </div>
                </div>
                <a
                  href={explorerAccountUrl(DEMO_CONTRACTOR_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-ink-700 bg-ink-950 font-mono text-xs text-cyan-300 hover:border-cyan-400/50"
                >
                  {shortAddress(DEMO_CONTRACTOR_ADDRESS, 6, 6)}
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Live On-Chain Encrypted Commitments (PayrollToken)</span>
                  <span className="font-mono text-emerald-300">
                    Private Sum: {totalPrivateIncome.toLocaleString()} units
                  </span>
                </div>

                {(snapshot?.receipts ?? []).length === 0 ? (
                  <div className="rounded-xl border border-ink-800 bg-ink-950/60 p-4 text-xs text-slate-400">
                    {loading ? "Fetching live receipts from Stellar Testnet…" : "No receipts found."}
                  </div>
                ) : (
                  snapshot?.receipts.map((r, idx) => (
                    <div
                      key={r.periodId}
                      className="rounded-xl border border-ink-800 bg-ink-950/80 p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyan-300">
                            C{idx} · Period #{r.periodId}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500">
                            Ledger #{r.ledgerSequence}
                          </span>
                        </div>
                        <span className="font-mono text-xs font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-0.5 rounded">
                          Private: ${DEMO_PERSONA.amounts[idx]?.toLocaleString() ?? "?"} (blinding{" "}
                          {DEMO_PERSONA.blindings[idx] ?? "?"})
                        </span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-400 break-all bg-ink-900 rounded-lg p-2.5">
                        {r.commitmentHex64}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Right: Real Noir / UltraHonk Proof Generator */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-cyan-500/30 bg-ink-900/90 p-6 space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300 uppercase tracking-wider">
                  <Sparkles className="h-3.5 w-3.5" />
                  Pinned Noir + Barretenberg 0.87.0 Prover
                </div>
                <h3 className="text-lg font-bold text-white mt-1">
                  Generate Real BN254 UltraHonk Proof
                </h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Proves <span className="font-mono text-slate-200">sum(period_1..3) ≥ threshold</span>{" "}
                  against your 3 on-chain Grumpkin commitments without revealing individual
                  paychecks. Uses <span className="font-mono">keccak: true</span> matching{" "}
                  <span className="font-mono">ultrahonk_soroban_verifier v0.1.1</span>.
                </p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300">
                  Income Threshold to Prove (Payroll Units / USD-eq)
                </label>
                <input
                  type="number"
                  value={thresholdInput}
                  onChange={(e) => setThresholdInput(e.target.value)}
                  className="w-full rounded-xl border border-ink-700 bg-ink-950 px-3.5 py-2.5 font-mono text-sm text-white focus:outline-none focus:border-cyan-400"
                />
                <div className="flex flex-wrap gap-2 pt-1">
                  {[
                    { label: "≥ 6,000 (Valid)", val: "6000", bad: false },
                    { label: "≥ 7,400 (Exact)", val: "7400", bad: false },
                    { label: "≥ 8,000 (Fail Test)", val: "8000", bad: true },
                  ].map((preset) => (
                    <button
                      key={preset.val}
                      onClick={() => setThresholdInput(preset.val)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border transition-colors ${
                        preset.bad
                          ? "border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20"
                          : "border-ink-700 bg-ink-950 text-slate-300 hover:border-cyan-400/50"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={handleGenerateProof}
                disabled={proving}
                className="w-full py-3 px-4 rounded-xl bg-cyan-400 text-ink-950 font-semibold text-sm hover:bg-cyan-300 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                {proving ? (
                  <>
                    <RefreshCw className="h-4 w-4 animate-spin" />
                    Synthesizing UltraHonk Proof (Keccak)…
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    Generate Real UltraHonk Proof
                  </>
                )}
              </button>

              {proveError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                      <ShieldAlert className="h-4 w-4" />
                      Circuit Rejected Witness
                    </span>
                    <StatusBadge status="failed" />
                  </div>
                  <div className="font-mono text-[11px] break-all">{proveError}</div>
                </div>
              )}

              {generatedProof && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Proof Generated
                    </span>
                    <StatusBadge
                      status="verified"
                      detail={`${(generatedProof.durationMs / 1000).toFixed(1)}s`}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-slate-300">
                    <div>Threshold: ≥ {generatedProof.threshold.toLocaleString()}</div>
                    <div>Size: {generatedProof.proofBytesLen.toLocaleString()} bytes</div>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400 bg-ink-950/90 rounded-lg p-2.5 break-all">
                    {generatedProof.proofHex.slice(0, 120)}…
                  </div>
                  <button
                    onClick={handleSendToVerifier}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-400 text-ink-950 font-semibold text-xs hover:bg-emerald-300 transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    Send Proof Straight to /proof On-Chain Verifier
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Prominent Inline "Try to Break It" Panel inside /app */}
      <section className="rounded-2xl border border-rose-500/30 bg-ink-900/90 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-rose-400">
              <ShieldAlert className="h-4 w-4" />
              Try to Break It · Live Testnet Fail-Closed Checks
            </div>
            <h2 className="text-lg font-bold text-white mt-0.5">
              Trigger Real On-Chain Rejections (Zero Wallet)
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => runQuickBreakTest("overcap")}
              disabled={breakTestRunning !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 font-mono text-xs hover:bg-amber-500/20 disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              amount=50000
            </button>
            <button
              onClick={() => runQuickBreakTest("attacker")}
              disabled={breakTestRunning !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/40 bg-amber-500/10 text-amber-200 font-mono text-xs hover:bg-amber-500/20 disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              attacker=100
            </button>
            <button
              onClick={() => runQuickBreakTest("inflated")}
              disabled={breakTestRunning !== null}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-200 font-mono text-xs hover:bg-rose-500/20 disabled:opacity-50"
            >
              <Play className="h-3 w-3" />
              threshold=8000 (#3604)
            </button>
          </div>
        </div>

        {breakResult && (
          <div
            className={`rounded-xl border p-4 space-y-2 ${
              breakResult.blocked
                ? "border-emerald-500/40 bg-emerald-500/10"
                : "border-rose-500/40 bg-rose-500/10"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white">{breakResult.title}</span>
              <StatusBadge
                status={breakResult.blocked ? "verified" : "failed"}
                detail={breakResult.blocked ? `blocked (${breakResult.latencyMs}ms)` : "unexpected"}
              />
            </div>
            <div className="font-mono text-[11px] text-slate-200 break-all bg-ink-950/80 rounded-lg p-2.5">
              {breakResult.rawOutput}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
