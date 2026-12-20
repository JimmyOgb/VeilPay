"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { SsrNumber } from "@/components/SsrNumber";
import { HonestLimitationsCard } from "@/components/HonestLimitationsCard";
import { toast } from "sonner";
import { Address, nativeToScVal } from "@stellar/stellar-sdk";
import {
  Building2,
  UserCheck,
  Wallet,
  Eye,
  RefreshCw,
  ExternalLink,
  Lock,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldAlert,
  Play,
} from "lucide-react";
import {
  DEMO_ATTACKER_ADDRESS,
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  PHASE1_EVIDENCE,
  PHASE1_PROOF_FIXTURE,
  STROOPS_PER_XLM,
  TESTNET_CONFIG,
  explorerAccountUrl,
  explorerContractUrl,
  explorerTxUrl,
  formatRawStroops,
  formatUtcTime,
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
import { CopyButton } from "@/components/CopyButton";
import { BlendYieldCard } from "@/components/BlendYieldCard";
import { UnitScaleBanner } from "@/components/UnitScaleBanner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface GeneratedProofState {
  threshold: number;
  proofHex: string;
  proofBytesLen: number;
  commitmentsHex64: string[];
  durationMs: number;
}

function stroopsToNumber(stroops: string | undefined): number | null {
  if (!stroops) return null;
  return Number(BigInt(stroops)) / STROOPS_PER_XLM;
}

export function ConsoleClient({
  initialSnapshot,
  initialError,
}: {
  initialSnapshot: LiveSystemSnapshot | null;
  initialError: string | null;
}) {
  const router = useRouter();
  const [snapshot, setSnapshot] = useState<LiveSystemSnapshot | null>(
    initialSnapshot
  );
  const [refreshing, setRefreshing] = useState(false);
  const [rpcError, setRpcError] = useState<string | null>(initialError);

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

  // Inline "Try to Break It" state
  const [breakTestRunning, setBreakTestRunning] = useState<string | null>(null);
  const [breakResult, setBreakResult] = useState<{
    title: string;
    blocked: boolean;
    rawOutput: string;
    latencyMs: number;
  } | null>(null);

  async function refreshChainState() {
    setRefreshing(true);
    setRpcError(null);
    try {
      const data = await fetchLiveSystemSnapshot();
      setSnapshot(data);
      toast.success(`Synced Testnet state · ledger #${data.latestLedger}`, {
        description: "Live RPC read from soroban-testnet.stellar.org",
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setRpcError(msg);
      toast.error("Live RPC read failed (fail-closed)", { description: msg });
    } finally {
      setRefreshing(false);
    }
  }

  async function handleConnectVarial() {
    setWalletError(null);
    try {
      const session = await connectVarialWallet();
      setWallet(session);
      toast.success(`Connected ${session.label}`, {
        description: shortAddress(session.publicKey || "", 8, 6),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setWalletError(msg);
      toast.error("Varial / Freighter unavailable", { description: msg });
    }
  }

  async function handleConnectMetaMask() {
    setWalletError(null);
    try {
      const session = await connectMetaMaskStellar();
      setWallet(session);
      toast.success(`Connected ${session.label}`, {
        description: shortAddress(session.publicKey || "", 8, 6),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setWalletError(msg);
      toast.error("MetaMask Stellar Snap unavailable", { description: msg });
    }
  }

  function handleDisconnect() {
    setWalletError(null);
    setWallet({
      kind: "readonly",
      publicKey: null,
      label: "Read-Only Live Testnet Explorer",
    });
    toast("Switched to Read-Only Live Testnet Explorer");
  }

  async function executeVaultAction(
    action: "deposit_float" | "deploy_idle_to_yield"
  ) {
    if (wallet.kind === "readonly" || !wallet.publicKey) {
      const msg =
        "Read-Only Explorer mode active. Connect Varial (Freighter) or MetaMask (Stellar) with a funded Testnet account to sign live writes, or run the Try-to-Break-It simulations below with zero wallet.";
      setTxStatus({ kind: "error", message: msg });
      toast.error("Wallet required for live writes", { description: msg });
      return;
    }

    setTxStatus({
      kind: "pending",
      message: `Preparing ${action} transaction on Stellar Testnet…`,
    });
    try {
      const xlmVal = Number(action === "deposit_float" ? depositXlm : blendXlm);
      if (!Number.isFinite(xlmVal) || xlmVal <= 0) {
        throw new Error("Enter a positive XLM amount.");
      }
      const stroops = BigInt(Math.round(xlmVal * STROOPS_PER_XLM));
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
      toast.success(`Submitted ${action} on Testnet`, {
        description: shortAddress(sent.hash, 10, 8),
      });
      await refreshChainState();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setTxStatus({ kind: "error", message: msg });
      toast.error(`Transaction failed: ${action}`, { description: msg });
    }
  }

  async function handleGenerateProof() {
    setProving(true);
    setProveError(null);
    setGeneratedProof(null);
    const thresholdNum = Number(thresholdInput);

    const provePromise = (async () => {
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
      const next: GeneratedProofState = {
        threshold: data.threshold,
        proofHex: data.proofHex,
        proofBytesLen: data.proofBytesLen,
        commitmentsHex64: data.commitmentsHex64,
        durationMs: data.durationMs,
      };
      setGeneratedProof(next);
      return next;
    })();

    toast.promise(provePromise, {
      loading: `Generating UltraHonk proof (threshold ≥ ${thresholdNum.toLocaleString()})…`,
      success: (data) =>
        `UltraHonk proof verified locally in ${data.durationMs.toLocaleString()} ms (${data.proofBytesLen.toLocaleString()} B)`,
      error: (err) =>
        `Circuit rejected witness: ${err instanceof Error ? err.message : String(err)}`,
    });

    try {
      await provePromise;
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
      const blocked = res.ok && !res.allowed;
      setBreakResult({
        title: "Over-Cap Spend (amount = 50,000 > 10,000 cap)",
        blocked,
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
      if (blocked) {
        toast.error("Blocked on-chain: PayrollPolicy::can_execute -> false", {
          description: `amount=50,000 exceeds 10,000 cap (${res.latencyMs} ms)`,
        });
      }
    } else if (kind === "attacker") {
      const res = await simulatePolicyCanExecute(DEMO_ATTACKER_ADDRESS, 100);
      const blocked = res.ok && !res.allowed;
      setBreakResult({
        title: "Unlisted Attacker Recipient (amount = 100)",
        blocked,
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
      if (blocked) {
        toast.error("Blocked on-chain: PayrollPolicy::can_execute -> false", {
          description: `Unlisted recipient rejected (${res.latencyMs} ms)`,
        });
      }
    } else {
      const res = await simulateIncomeProofVerification({
        recipient: DEMO_CONTRACTOR_ADDRESS,
        periodIds: [1, 2, 3],
        threshold: 8000,
        proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
      });
      const blocked = !res.ok && res.errorCode === "#3604";
      setBreakResult({
        title: "Inflated Income Claim (threshold = 8,000 > 7,400)",
        blocked,
        rawOutput: res.rawOutput,
        latencyMs: res.latencyMs,
      });
      if (blocked) {
        toast.error("Blocked on-chain: Error(Contract, #3604)", {
          description: `InvalidProof at ledger #${res.latestLedger ?? "?"} (${res.latencyMs} ms)`,
        });
      }
    }
    setBreakTestRunning(null);
  }

  const totalPrivateIncome = DEMO_PERSONA.amounts.reduce((a, b) => a + b, 0);
  const depositedXlm = stroopsToNumber(snapshot?.vault.totalDeposited);
  const deployedXlm = stroopsToNumber(snapshot?.vault.deployedPrincipal);
  const idleXlm = stroopsToNumber(snapshot?.vault.idleBalance);
  const firstThreeReceipts = (snapshot?.receipts ?? []).slice(0, 3);

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
      {/* Header & Read-Only Explorer / Wallet Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">VeilPay Live Console</span>
            {rpcError || !snapshot ? (
              <StatusBadge status="unverified" detail="rpc-error" />
            ) : (
              <StatusBadge
                status="live"
                detail={`Last synced · Ledger #${snapshot.latestLedger} · ${formatUtcTime(snapshot.fetchedAtUtc)}`}
              />
            )}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-normal text-ink">
            Employer Treasury &amp; Contractor Private Inbox
          </h1>
          <p className="text-sm text-ink-muted max-w-2xl">
            Preloaded with live Stellar Testnet contracts—inspect Blend v2 yield, policy rules,
            and encrypted pay receipts immediately with zero wallet connection.
          </p>
        </div>

        <div className="flex flex-col sm:items-end gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1.5 font-mono text-[11px] tnum ${
                wallet.kind === "readonly"
                  ? "border-hairline-strong bg-paper-sunk text-ink"
                  : "border-verified/30 bg-verified-tint text-verified"
              }`}
            >
              {wallet.kind === "readonly" ? (
                <Eye className="h-3.5 w-3.5 text-ink-muted" />
              ) : (
                <Wallet className="h-3.5 w-3.5" />
              )}
              {wallet.kind === "readonly"
                ? "Read-Only Explorer"
                : `${wallet.label}: ${shortAddress(wallet.publicKey || "", 5, 4)}`}
            </span>

            {wallet.kind === "readonly" ? (
              <>
                <Button variant="outline" size="sm" onClick={handleConnectVarial}>
                  Connect Varial
                </Button>
                <Button variant="outline" size="sm" onClick={handleConnectMetaMask}>
                  MetaMask (Stellar)
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={handleDisconnect}>
                Switch to Read-Only
              </Button>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={refreshChainState}
              disabled={refreshing}
              className="font-mono text-[11px]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
              Refresh Live RPC
            </Button>
          </div>

          {walletError && (
            <div className="rounded-sm border border-pending/30 bg-pending-tint px-3 py-1.5 text-xs text-pending max-w-md">
              {walletError}
            </div>
          )}
        </div>
      </div>

      {/* Prominent Unit-Scaling Banner */}
      <UnitScaleBanner />

      {rpcError && (
        <div className="rounded-md border border-rejected/30 bg-rejected-tint p-4 text-xs text-rejected flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">
              Stellar Testnet RPC Error (Fail-Closed)
            </div>
            <div className="font-mono text-[11px] mt-1 break-all">{rpcError}</div>
          </div>
        </div>
      )}

      {/* shadcn/ui Tabs */}
      <Tabs defaultValue="employer" className="w-full">
        <TabsList>
          <TabsTrigger value="employer">
            <Building2 className="h-3.5 w-3.5" />
            Employer Treasury &amp; Policy
          </TabsTrigger>
          <TabsTrigger value="contractor">
            <UserCheck className="h-3.5 w-3.5" />
            Contractor Private Inbox ({DEMO_PERSONA.contractorName})
          </TabsTrigger>
        </TabsList>

        {/* EMPLOYER TAB */}
        <TabsContent value="employer" className="space-y-6">
          {/* Live Vault Stats (NumberFlow + Provenance) */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 border border-hairline rounded-md bg-paper-raised divide-y sm:divide-y-0 sm:divide-x divide-hairline overflow-hidden">
            <div className="p-4 space-y-1.5">
              <div className="eyebrow">Total Deposited Float</div>
              <div className="font-mono text-xl font-semibold text-ink tnum">
                {depositedXlm !== null ? (
                  <>
                    <SsrNumber
                      value={depositedXlm}
                      format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                    />{" "}
                    <span className="text-xs font-normal text-ink-muted">XLM</span>
                  </>
                ) : (
                  <span className="text-rejected text-sm">unverified</span>
                )}
              </div>
              <div className="provenance">
                {snapshot ? formatRawStroops(snapshot.vault.totalDeposited) : "rpc-error"}
              </div>
            </div>

            <div className="p-4 space-y-1.5">
              <div className="eyebrow text-verified">Blend v2 Deployed Float</div>
              <div className="font-mono text-xl font-semibold text-verified tnum">
                {deployedXlm !== null ? (
                  <>
                    <SsrNumber
                      value={deployedXlm}
                      format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                    />{" "}
                    <span className="text-xs font-normal text-verified/80">XLM</span>
                  </>
                ) : (
                  <span className="text-rejected text-sm">unverified</span>
                )}
              </div>
              <div className="provenance">
                {snapshot ? formatRawStroops(snapshot.vault.deployedPrincipal) : "rpc-error"}
              </div>
            </div>

            <div className="p-4 space-y-1.5">
              <div className="eyebrow">Vault Idle Balance</div>
              <div className="font-mono text-xl font-semibold text-ink tnum">
                {idleXlm !== null ? (
                  <>
                    <SsrNumber
                      value={idleXlm}
                      format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                    />{" "}
                    <span className="text-xs font-normal text-ink-muted">XLM</span>
                  </>
                ) : (
                  <span className="text-rejected text-sm">unverified</span>
                )}
              </div>
              <div className="provenance">
                {snapshot ? formatRawStroops(snapshot.vault.idleBalance) : "rpc-error"}
              </div>
            </div>

            <div className="p-4 space-y-1.5">
              <div className="eyebrow">Active Yield Adapter</div>
              <div className="font-mono text-xl font-semibold text-ink">
                {snapshot ? snapshot.vault.yieldAdapterLabel : "—"}
              </div>
              <a
                href={explorerContractUrl(TESTNET_CONFIG.blend_v2_pool)}
                target="_blank"
                rel="noreferrer"
                className="provenance inline-flex items-center gap-1 hover:text-ink hover:underline"
              >
                Pool {shortAddress(TESTNET_CONFIG.blend_v2_pool, 6, 4)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Live Blend v2 Principal vs. Accrued Yield Readout */}
          <BlendYieldCard snapshot={snapshot} error={rpcError} />

          {/* Employer Actions + Policy Guardrails */}
          <div className="grid lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>TreasuryVault Operations</CardTitle>
                  <CardDescription className="mt-1">
                    Deposit plain SEP-41 XLM float or route idle float to live Blend v2 Pool.
                  </CardDescription>
                </div>
                <a
                  href={explorerContractUrl(TESTNET_CONFIG.contracts.treasury_vault)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[11px] text-ink-muted hover:text-ink inline-flex items-center gap-1 shrink-0"
                >
                  Contract
                  <ExternalLink className="h-3 w-3" />
                </a>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-sm border border-hairline bg-paper p-3.5 space-y-2">
                  <label className="text-xs font-medium text-ink">
                    Deposit Plain Float (XLM)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={depositXlm}
                      onChange={(e) => setDepositXlm(e.target.value)}
                    />
                    <Button
                      onClick={() => executeVaultAction("deposit_float")}
                      className="shrink-0"
                    >
                      Deposit Float
                    </Button>
                  </div>
                </div>

                <div className="rounded-sm border border-hairline bg-paper p-3.5 space-y-2">
                  <label className="text-xs font-medium text-ink">
                    Deploy Idle Float to Blend v2 Yield (XLM)
                  </label>
                  <div className="flex gap-2">
                    <Input
                      type="number"
                      min="1"
                      step="1"
                      value={blendXlm}
                      onChange={(e) => setBlendXlm(e.target.value)}
                    />
                    <Button
                      variant="verified"
                      onClick={() => executeVaultAction("deploy_idle_to_yield")}
                      className="shrink-0"
                    >
                      Supply Blend v2
                    </Button>
                  </div>
                </div>

                {txStatus.kind !== "idle" && (
                  <div
                    className={`rounded-sm border p-3 text-xs ${
                      txStatus.kind === "success"
                        ? "border-verified/30 bg-verified-tint text-verified"
                        : txStatus.kind === "error"
                          ? "border-pending/30 bg-pending-tint text-pending"
                          : "border-hairline-strong bg-paper-sunk text-ink"
                    }`}
                  >
                    <div>{txStatus.message}</div>
                    {txStatus.txHash && (
                      <a
                        href={explorerTxUrl(txStatus.txHash)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] underline mt-1.5"
                      >
                        View tx {shortAddress(txStatus.txHash, 10, 8)}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}

                <div className="provenance">
                  live · TreasuryVault{" "}
                  {shortAddress(TESTNET_CONFIG.contracts.treasury_vault, 6, 4)}
                </div>
              </CardContent>
            </Card>

            {/* PayrollPolicy Smart Account Guardrails */}
            <Card>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>PayrollPolicy Guardrails (OZ v0.8.0)</CardTitle>
                  <CardDescription className="mt-1">
                    Installed on EmployerSmartAccount{" "}
                    <span className="font-mono text-ink">
                      {shortAddress(
                        TESTNET_CONFIG.oz_v08_support.employer_smart_account,
                        6,
                        4
                      )}
                    </span>{" "}
                    (Rules #1 &amp; #2)
                  </CardDescription>
                </div>
                <a
                  href={explorerContractUrl(TESTNET_CONFIG.contracts.payroll_policy)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-mono text-[11px] text-ink-muted hover:text-ink inline-flex items-center gap-1 shrink-0"
                >
                  Contract
                  <ExternalLink className="h-3 w-3" />
                </a>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-sm border border-hairline bg-paper p-3">
                    <div className="eyebrow">Max Cycle Spend</div>
                    <div className="font-mono text-lg font-semibold text-ink mt-1 tnum">
                      {snapshot ? (
                        <>
                          <SsrNumber value={Number(snapshot.policy.maxCycleSpend)} />{" "}
                          <span className="text-xs font-normal text-ink-muted">units</span>
                        </>
                      ) : (
                        <span className="text-rejected text-sm">rpc-error</span>
                      )}
                    </div>
                    <div className="provenance">
                      {snapshot
                        ? `cached ${Number(snapshot.policy.cachedCycleSpend).toLocaleString("en-US")} · remaining ${Number(snapshot.policy.remainingBudget).toLocaleString("en-US")}`
                        : "unverified"}
                    </div>
                  </div>
                  <div className="rounded-sm border border-hairline bg-paper p-3">
                    <div className="eyebrow">Rolling Window</div>
                    <div className="font-mono text-lg font-semibold text-ink mt-1 tnum">
                      {snapshot ? (
                        <>
                          <SsrNumber value={snapshot.policy.cycleLedgers} />{" "}
                          <span className="text-xs font-normal text-ink-muted">ledgers</span>
                        </>
                      ) : (
                        <span className="text-rejected text-sm">rpc-error</span>
                      )}
                    </div>
                    <div className="provenance">≈ 24h rolling cycle</div>
                  </div>
                </div>

                <div className="rounded-sm border border-hairline bg-paper p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-ink-muted">Allowlisted Recipients</span>
                    <StatusBadge
                      status="verified"
                      detail={`${snapshot?.policy.allowedRecipients.length ?? 0} active`}
                    />
                  </div>
                  {(snapshot?.policy.allowedRecipients ?? [DEMO_CONTRACTOR_ADDRESS]).map(
                    (addr) => (
                      <div
                        key={addr}
                        className="flex items-center justify-between gap-2 rounded-sm border border-hairline bg-paper-raised px-2.5 py-1.5"
                      >
                        <a
                          href={explorerAccountUrl(addr)}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[11px] text-ink truncate hover:underline tnum"
                        >
                          {addr}
                        </a>
                        <CopyButton value={addr} toastMessage="Copied allowlisted address" />
                      </div>
                    )
                  )}
                </div>

                {/* Primary End-to-End Delegated Smart Account Flow */}
                <div className="rounded-sm border border-verified/25 bg-verified-tint/45 p-3 space-y-1.5 text-[11px] text-ink leading-relaxed">
                  <div>
                    <strong className="text-verified">Primary Delegated Flow:</strong>{" "}
                    <span className="font-mono">
                      EmployerSmartAccount::__check_auth → PayrollPolicy::enforce →
                      PayrollToken::confidential_transfer
                    </span>{" "}
                    (Rule #1, Period #4,{" "}
                    <a
                      href={explorerTxUrl(
                        "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86"
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono underline hover:text-verified"
                    >
                      tx a1523908…
                    </a>
                    , ledger #6333770).
                  </div>
                  <div className="text-ink-muted border-t border-verified/15 pt-1.5">
                    <strong className="text-ink">Historical &amp; secondary context:</strong>{" "}
                    Periods 1–3 (<span className="font-mono">2,400 / 2,400 / 2,600</span>,
                    anchored to the verified <span className="font-mono">≥ 6,000</span>{" "}
                    attestation) were settled from the employer G-account during Phase 1; Rule
                    #2 (
                    <a
                      href={explorerTxUrl(
                        "672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7"
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono underline hover:text-ink"
                    >
                      tx 672bfa8e…
                    </a>
                    , ledger #6333473) additionally demonstrates live{" "}
                    <span className="font-mono">PayrollPolicy::enforce</span> cycle-spend
                    mutation on plain <span className="font-mono">XlmSac::transfer</span>.
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Settled Confidential Payroll Runs */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>
                  Live Testnet Confidential Payroll History (On-Chain Receipts)
                </CardTitle>
                <CardDescription className="mt-1">
                  <strong>
                    {snapshot ? `${snapshot.employeePeriodCount} receipts (C0–C${Math.max(0, snapshot.employeePeriodCount - 1)})` : "4 receipts (C0–C3)"}
                  </strong>{" "}
                  anchored on <span className="font-mono text-ink">PayrollToken</span> via{" "}
                  <span className="font-mono text-ink">PayrollHooks::on_transfer</span>.{" "}
                  <strong>Periods 1–3</strong> feed the <span className="font-mono text-ink">N = 3</span>{" "}
                  ZK Proof of Income circuit (<span className="font-mono text-ink">2,400 + 2,400 + 2,600 ≥ 6,000</span>,{" "}
                  <a
                    href={explorerTxUrl(PHASE1_EVIDENCE.transactions.step5_verify_income_zk)}
                    target="_blank"
                    rel="noreferrer"
                    className="font-mono underline hover:text-ink"
                  >
                    tx 3fae4833…
                  </a>
                  ); <strong>Period #4 (C3)</strong> is the live delegated{" "}
                  <span className="font-mono text-ink">EmployerSmartAccount</span> Rule #1 transfer.
                </CardDescription>
              </div>
              {snapshot ? (
                <StatusBadge
                  status="verified"
                  detail={`${snapshot.employeePeriodCount} receipts anchored (C0–C${Math.max(0, snapshot.employeePeriodCount - 1)})`}
                />
              ) : (
                <StatusBadge status="unverified" detail="rpc-error" />
              )}
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {[
                  {
                    period: 1,
                    label: "Period #1 · ZK Window",
                    sublabel: "Phase 1 G-Acct · N=3 circuit",
                    tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_1,
                    commitment: snapshot?.receipts[0]?.commitmentHex64,
                    ledger: snapshot?.receipts[0]?.ledgerSequence,
                  },
                  {
                    period: 2,
                    label: "Period #2 · ZK Window",
                    sublabel: "Phase 1 G-Acct · N=3 circuit",
                    tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_2,
                    commitment: snapshot?.receipts[1]?.commitmentHex64,
                    ledger: snapshot?.receipts[1]?.ledgerSequence,
                  },
                  {
                    period: 3,
                    label: "Period #3 · ZK Window",
                    sublabel: "Phase 1 G-Acct · N=3 circuit",
                    tx: PHASE1_EVIDENCE.transactions.step3_payroll_period_3,
                    commitment: snapshot?.receipts[2]?.commitmentHex64,
                    ledger: snapshot?.receipts[2]?.ledgerSequence,
                  },
                  {
                    period: 4,
                    label: "Period #4 · SmartAcct Rule #1",
                    sublabel: "__check_auth -> enforce -> transfer",
                    tx: "a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86",
                    commitment: snapshot?.receipts[3]?.commitmentHex64,
                    ledger: snapshot?.receipts[3]?.ledgerSequence,
                  },
                ].map((row) => (
                  <div
                    key={row.period}
                    className="rounded-sm border border-hairline bg-paper p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-mono text-xs font-semibold text-ink">
                        {row.label}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-sm border border-verified/25 bg-verified-tint px-1.5 py-0.5 font-mono text-[10px] text-verified">
                        <Lock className="h-2.5 w-2.5" />
                        Encrypted
                      </span>
                    </div>
                    <div className="provenance">
                      {row.sublabel} · Ledger #{row.ledger ?? "—"}
                    </div>
                    <div className="font-mono text-[10.5px] text-ink-muted break-all rounded-sm border border-hairline bg-paper-raised p-2 tnum">
                      C{row.period - 1}:{" "}
                      {row.commitment ? `${row.commitment.slice(0, 28)}…` : "—"}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <a
                        href={explorerTxUrl(row.tx)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-[11px] text-ink hover:underline tnum"
                      >
                        Tx {shortAddress(row.tx, 6, 4)}
                        <ExternalLink className="h-3 w-3 text-ink-muted" />
                      </a>
                      <CopyButton
                        value={row.tx}
                        toastMessage={`Copied Period #${row.period} tx hash`}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="provenance">
                live · PayrollToken::get_receipt ·{" "}
                {shortAddress(TESTNET_CONFIG.contracts.payroll_token, 6, 4)}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* CONTRACTOR TAB — Single Showpiece Visual: Live Receipt Commitment & Prover Inspector */}
        <TabsContent value="contractor" className="space-y-6">
          <div className="rounded-md border border-hairline-strong bg-paper-raised overflow-hidden">
            {/* Showpiece Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline px-5 py-4 bg-paper-sunk/60">
              <div>
                <div className="eyebrow">
                  Live Receipt Commitment &amp; Prover Inspector
                </div>
                <h2 className="text-lg font-semibold text-ink mt-0.5">
                  {DEMO_PERSONA.contractorName}{" "}
                  <span className="font-normal text-ink-muted text-sm">
                    · {DEMO_PERSONA.contractorRole} · {DEMO_PERSONA.contractorLocation}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={explorerAccountUrl(DEMO_CONTRACTOR_ADDRESS)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-hairline-strong bg-paper-raised px-2.5 py-1 font-mono text-[11px] text-ink hover:border-ink/40 tnum"
                >
                  {shortAddress(DEMO_CONTRACTOR_ADDRESS, 6, 6)}
                  <ExternalLink className="h-3 w-3 text-ink-muted" />
                </a>
                <CopyButton
                  value={DEMO_CONTRACTOR_ADDRESS}
                  toastMessage="Copied contractor address"
                />
              </div>
            </div>

            <div className="grid lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-hairline">
              {/* Left 7 cols: Anchored On-Chain Commitments beside Local Private Openings */}
              <div className="lg:col-span-7 p-5 space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-ink">
                      3-Period ZK Window (Periods 1–3 of{" "}
                      {snapshot ? snapshot.employeePeriodCount : 4} Anchored Receipts)
                    </div>
                    <div className="provenance">
                      live · PayrollToken::get_receipt ·{" "}
                      {snapshot ? `ledger #${snapshot.latestLedger}` : "rpc-error"} · Period #4
                      (C3) is SmartAccount Rule #1
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="eyebrow">Private Cumulative Sum</div>
                    <div className="font-mono text-lg font-semibold text-verified tnum">
                      $<SsrNumber value={totalPrivateIncome} />{" "}
                      <span className="text-xs font-normal text-ink-muted">
                        (local only)
                      </span>
                    </div>
                  </div>
                </div>

                {firstThreeReceipts.length === 0 ? (
                  <div className="rounded-sm border border-hairline bg-paper p-4 text-xs text-ink-muted">
                    No receipts found on Testnet RPC.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {firstThreeReceipts.map((r, idx) => (
                      <div
                        key={r.periodId}
                        className="rounded-sm border border-hairline bg-paper p-3.5 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 font-mono text-xs">
                            <span className="font-semibold text-ink">
                              C{idx} · Period #{r.periodId}
                            </span>
                            <span className="text-ink-faint tnum">
                              ledger #{r.ledgerSequence}
                            </span>
                          </div>
                          <span className="rounded-sm border border-verified/25 bg-verified-tint px-2 py-0.5 font-mono text-[11px] font-medium text-verified tnum">
                            Private: ${DEMO_PERSONA.amounts[idx]?.toLocaleString() ?? "?"} ·
                            blinding {DEMO_PERSONA.blindings[idx] ?? "?"}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-2 rounded-sm border border-hairline bg-paper-raised p-2">
                          <code className="font-mono text-[10.5px] text-ink-muted break-all tnum">
                            {r.commitmentHex64}
                          </code>
                          <CopyButton
                            value={r.commitmentHex64}
                            toastMessage={`Copied C${idx} commitment`}
                            className="shrink-0"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Right 5 cols: Real Noir + Barretenberg 0.87.0 Prover */}
              <div className="lg:col-span-5 p-5 space-y-5 bg-paper/60">
                <div>
                  <div className="eyebrow">Pinned Noir + Barretenberg 0.87.0</div>
                  <h3 className="text-base font-semibold text-ink mt-1">
                    Generate Real BN254 UltraHonk Proof
                  </h3>
                  <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                    Proves{" "}
                    <span className="font-mono text-ink">
                      sum(period_1..3) ≥ threshold
                    </span>{" "}
                    against your 3 on-chain Grumpkin commitments without revealing exact
                    paychecks. Uses <span className="font-mono text-ink">keccak: true</span>{" "}
                    matching{" "}
                    <span className="font-mono text-ink">
                      ultrahonk_soroban_verifier v0.1.1
                    </span>
                    .
                  </p>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-ink">
                    Income Threshold to Prove (Payroll Units / USD-eq)
                  </label>
                  <Input
                    type="number"
                    value={thresholdInput}
                    onChange={(e) => setThresholdInput(e.target.value)}
                  />
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      { label: "≥ 6,000 (Valid)", val: "6000", bad: false },
                      { label: "≥ 7,400 (Exact)", val: "7400", bad: false },
                      { label: "≥ 8,000 (Fail Test)", val: "8000", bad: true },
                    ].map((preset) => (
                      <button
                        key={preset.val}
                        type="button"
                        onClick={() => setThresholdInput(preset.val)}
                        className={`px-2 py-1 rounded-sm font-mono text-[11px] border transition-colors tnum ${
                          preset.bad
                            ? "border-rejected/30 bg-rejected-tint text-rejected hover:bg-rejected-tint/80"
                            : "border-hairline-strong bg-paper-raised text-ink-muted hover:text-ink hover:border-ink/40"
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <Button
                  onClick={handleGenerateProof}
                  disabled={proving}
                  className="w-full"
                  size="lg"
                >
                  {proving ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      Synthesizing UltraHonk Proof…
                    </>
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Generate Real UltraHonk Proof
                    </>
                  )}
                </Button>

                {proveError && (
                  <div className="rounded-sm border border-rejected/30 bg-rejected-tint p-3.5 text-xs text-rejected space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <ShieldAlert className="h-4 w-4" />
                        Circuit Rejected Witness
                      </span>
                      <StatusBadge status="failed" />
                    </div>
                    <div className="font-mono text-[11px] break-all">{proveError}</div>
                  </div>
                )}

                {generatedProof && (
                  <div className="rounded-sm border border-verified/30 bg-verified-tint/60 p-3.5 space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-verified">
                        <CheckCircle2 className="h-4 w-4" />
                        Proof Generated
                      </span>
                      <StatusBadge
                        status="verified"
                        detail={`${generatedProof.durationMs.toLocaleString()} ms`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-ink tnum">
                      <div>
                        Threshold: ≥ <SsrNumber value={generatedProof.threshold} />
                      </div>
                      <div>
                        Size: <SsrNumber value={generatedProof.proofBytesLen} /> B
                      </div>
                    </div>
                    <div className="font-mono text-[10px] text-ink-muted bg-paper-raised border border-hairline rounded-sm p-2 break-all tnum">
                      {generatedProof.proofHex.slice(0, 120)}…
                    </div>
                    <Button
                      variant="verified"
                      onClick={handleSendToVerifier}
                      className="w-full"
                    >
                      Send Proof to /proof On-Chain Verifier
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}

                <div className="provenance">
                  POST /api/prove · @noir-lang/noir_js@1.0.0-beta.9 · @aztec/bb.js@0.87.0
                </div>
              </div>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      <Separator />

      {/* Inline "Try to Break It" Live Testnet Fail-Closed Panel */}
      <section className="rounded-md border border-rejected/25 bg-paper-raised p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="eyebrow text-rejected">
              Try to Break It · Live Testnet Fail-Closed Checks
            </div>
            <h2 className="text-base font-semibold text-ink mt-0.5">
              Trigger real on-chain rejections with zero wallet
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => runQuickBreakTest("overcap")}
              disabled={breakTestRunning !== null}
              className="font-mono text-xs"
            >
              <Play className="h-3 w-3" />
              amount=50000
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => runQuickBreakTest("attacker")}
              disabled={breakTestRunning !== null}
              className="font-mono text-xs"
            >
              <Play className="h-3 w-3" />
              attacker=100
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => runQuickBreakTest("inflated")}
              disabled={breakTestRunning !== null}
              className="font-mono text-xs"
            >
              <Play className="h-3 w-3" />
              threshold=8000 (#3604)
            </Button>
          </div>
        </div>

        {breakResult && (
          <div
            className={`rounded-sm border p-3.5 space-y-2 ${
              breakResult.blocked
                ? "border-rejected/30 bg-rejected-tint/50"
                : "border-pending/30 bg-pending-tint/50"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                {breakResult.title}
              </span>
              <StatusBadge
                status={breakResult.blocked ? "failed" : "unverified"}
                detail={
                  breakResult.blocked
                    ? `blocked on-chain (${breakResult.latencyMs} ms)`
                    : "unexpected"
                }
              />
            </div>
            <div className="font-mono text-[11px] text-ink break-all bg-paper-raised border border-hairline rounded-sm p-2.5 tnum">
              {breakResult.rawOutput}
            </div>
          </div>
        )}
      </section>

      <HonestLimitationsCard />
    </div>
  );
}
