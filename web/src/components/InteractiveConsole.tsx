"use client";

import { useEffect, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { toast } from "sonner";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  Lock,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  UserPlus,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  STROOPS_PER_XLM,
  TESTNET_CONFIG,
  explorerAccountUrl,
  explorerContractUrl,
  explorerTxUrl,
  shortAddress,
} from "@/lib/config";
import {
  MAX_DEPOSIT_XLM,
  MAX_PAYDAY_UNITS,
  MIN_DEPOSIT_XLM,
  MIN_PAYDAY_UNITS,
  accountExists,
  executeConfidentialPayday,
  executeDepositFloat,
  fetchMyVaultDepositsStroops,
  fetchVaultTotalDepositedStroops,
  fetchXlmBalanceStroops,
  fundWithFriendbot,
  isValidStellarAddress,
  stroopsToXlmNumber,
  type ConfidentialPaydayReceipt,
  type DepositReceipt,
  type InteractiveSigner,
  type PaydayStepId,
  type PaydayStepStatus,
} from "@/lib/interactive";
import { simulatePolicyCanExecute } from "@/lib/soroban";
import { connectVarial, isVarialInstalled } from "@/lib/wallets";
import { SsrNumber } from "@/components/SsrNumber";
import { StatusBadge } from "@/components/StatusBadge";
import { CopyButton } from "@/components/CopyButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface LiveBalances {
  walletStroops: bigint;
  myDepositsStroops: bigint;
  myDepositEvents: number;
  vaultTotalStroops: bigint;
  latestLedger: number;
}

interface ReceiptView extends DepositReceipt {
  beforeMyDeposits: bigint;
  afterMyDeposits: bigint;
  beforeVaultTotal: bigint;
  afterVaultTotal: bigint;
}

interface PaydayStepRow {
  id: PaydayStepId;
  label: string;
  status: PaydayStepStatus;
  detail: string;
}

const INITIAL_PAYDAY_STEPS: PaydayStepRow[] = [
  {
    id: "register",
    label: "1. Register sender & recipient on PayrollToken",
    status: "pending",
    detail: "Skips automatically if already registered",
  },
  {
    id: "fund",
    label: "2. Deposit & merge confidential balance",
    status: "pending",
    detail: "PayrollToken::deposit + merge",
  },
  {
    id: "transfer",
    label: "3. Execute confidential_transfer",
    status: "pending",
    detail: "Grumpkin Pedersen C = v·G + r·H → Hooks::on_transfer",
  },
  {
    id: "verify",
    label: "4. Verify receipt live via Soroban RPC",
    status: "pending",
    detail: "get_employee_period_count + get_receipt",
  },
];

const XLM4 = { minimumFractionDigits: 4, maximumFractionDigits: 4 };

export function InteractiveConsole() {
  const [signer, setSigner] = useState<InteractiveSigner | null>(null);
  const [funded, setFunded] = useState<boolean | null>(null);
  const [varialDetected, setVarialDetected] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [balances, setBalances] = useState<LiveBalances | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  // Card 1: TreasuryVault::deposit_float
  const [amountInput, setAmountInput] = useState("10");
  const [stage, setStage] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptView | null>(null);

  // Card 2: PayrollToken::confidential_transfer
  const [recipientInput, setRecipientInput] = useState("");
  const [recipientKeypair, setRecipientKeypair] = useState<Keypair | null>(null);
  const [paydayAmountInput, setPaydayAmountInput] = useState("2400");
  const [paydaySteps, setPaydaySteps] = useState<PaydayStepRow[]>(INITIAL_PAYDAY_STEPS);
  const [paydayError, setPaydayError] = useState<string | null>(null);
  const [paydayReceipt, setPaydayReceipt] = useState<ConfidentialPaydayReceipt | null>(null);

  const [policyCheck, setPolicyCheck] = useState<{
    status: "idle" | "running" | "done" | "rpc-error";
    allowed?: boolean;
    raw?: string;
    latencyMs?: number;
  }>({ status: "idle" });

  useEffect(() => {
    let cancelled = false;
    isVarialInstalled().then((ok) => {
      if (!cancelled) setVarialDetected(ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function loadBalances(
    address: string,
    minLedger?: number,
    expectedMinDeposits?: bigint
  ): Promise<LiveBalances> {
    const [walletStroops, mine, vaultTotalStroops] = await Promise.all([
      fetchXlmBalanceStroops(address),
      fetchMyVaultDepositsStroops(address, minLedger, expectedMinDeposits),
      fetchVaultTotalDepositedStroops(),
    ]);
    const next: LiveBalances = {
      walletStroops,
      myDepositsStroops: mine.stroops,
      myDepositEvents: mine.eventCount,
      vaultTotalStroops,
      latestLedger: mine.latestLedger,
    };
    setBalances(next);
    setBalanceError(null);
    return next;
  }

  async function refreshBalances(address: string) {
    try {
      await loadBalances(address);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setBalances(null);
      setBalanceError(msg);
      toast.error("Live balance read failed (fail-closed)", { description: msg });
    }
  }

  async function runPolicyCheck(address: string) {
    setPolicyCheck({ status: "running" });
    const res = await simulatePolicyCanExecute(address, 2400);
    if (!res.ok) {
      setPolicyCheck({ status: "rpc-error", raw: res.rawOutput, latencyMs: res.latencyMs });
      return;
    }
    setPolicyCheck({
      status: "done",
      allowed: res.allowed,
      raw: res.rawOutput,
      latencyMs: res.latencyMs,
    });
  }

  async function activateSigner(next: InteractiveSigner) {
    setSigner(next);
    setReceipt(null);
    setDepositError(null);
    setPaydayReceipt(null);
    setPaydayError(null);
    setPaydaySteps(INITIAL_PAYDAY_STEPS);
    const exists = await accountExists(next.address);
    setFunded(exists);
    if (exists) {
      await Promise.all([refreshBalances(next.address), runPolicyCheck(next.address)]);
    } else {
      setBalances(null);
    }
  }

  async function handleCreateSandbox() {
    setBusy("sandbox");
    setError(null);
    try {
      // Generated strictly in React state; never persisted to storage, cookies, or any backend.
      const keypair = Keypair.random();
      const address = keypair.publicKey();
      await fundWithFriendbot(address);
      await activateSigner({ kind: "sandbox", address, keypair });
      toast.success("Ephemeral Testnet account funded via Friendbot", {
        description: shortAddress(address, 8, 6),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error("Sandbox account setup failed", { description: msg });
    } finally {
      setBusy(null);
    }
  }

  async function handleConnectVarial() {
    setBusy("varial");
    setError(null);
    try {
      const address = await connectVarial();
      await activateSigner({ kind: "varial", address });
      toast.success("Connected Varial (Testnet)", { description: shortAddress(address, 8, 6) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error("Varial unavailable", { description: msg });
    } finally {
      setBusy(null);
    }
  }

  async function handleFriendbotFund() {
    if (!signer) return;
    setBusy("friendbot");
    setError(null);
    try {
      await fundWithFriendbot(signer.address);
      setFunded(true);
      await Promise.all([refreshBalances(signer.address), runPolicyCheck(signer.address)]);
      toast.success("Funded via Friendbot", { description: shortAddress(signer.address, 8, 6) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      toast.error("Friendbot funding failed", { description: msg });
    } finally {
      setBusy(null);
    }
  }

  function handleDisconnect() {
    setSigner(null);
    setFunded(null);
    setBalances(null);
    setBalanceError(null);
    setReceipt(null);
    setDepositError(null);
    setRecipientInput("");
    setRecipientKeypair(null);
    setPaydayReceipt(null);
    setPaydayError(null);
    setPaydaySteps(INITIAL_PAYDAY_STEPS);
    setPolicyCheck({ status: "idle" });
  }

  const amountNum = Number(amountInput);
  const amountValid =
    Number.isFinite(amountNum) && amountNum >= MIN_DEPOSIT_XLM && amountNum <= MAX_DEPOSIT_XLM;

  async function handleDeposit() {
    if (!signer || !funded) return;
    if (!amountValid) {
      const msg = `Enter an amount between ${MIN_DEPOSIT_XLM} and ${MAX_DEPOSIT_XLM} XLM.`;
      setDepositError(msg);
      toast.error("Invalid deposit amount", { description: msg });
      return;
    }
    setBusy("deposit");
    setDepositError(null);
    setReceipt(null);
    try {
      const before = await loadBalances(signer.address);
      const amountStroops = BigInt(Math.round(amountNum * STROOPS_PER_XLM));
      const result = await executeDepositFloat(signer, amountStroops, setStage);
      setStage("Re-reading live Testnet RPC state…");
      const after = await loadBalances(
        signer.address,
        result.ledger,
        before.myDepositsStroops + amountStroops
      );
      setReceipt({
        ...result,
        beforeMyDeposits: before.myDepositsStroops,
        afterMyDeposits: after.myDepositsStroops,
        beforeVaultTotal: before.vaultTotalStroops,
        afterVaultTotal: after.vaultTotalStroops,
      });
      toast.success(`Confirmed on Testnet · ledger #${result.ledger}`, {
        description: `deposit_float ${amountNum.toLocaleString("en-US")} XLM · ${shortAddress(result.hash, 8, 6)}`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setDepositError(msg);
      toast.error("deposit_float failed (fail-closed)", { description: msg });
    } finally {
      setStage(null);
      setBusy(null);
    }
  }

  async function handleGenerateEphemeralContractor() {
    setBusy("contractor");
    setPaydayError(null);
    try {
      const kp = Keypair.random();
      const addr = kp.publicKey();
      await fundWithFriendbot(addr);
      setRecipientKeypair(kp);
      setRecipientInput(addr);
      setPaydayReceipt(null);
      setPaydaySteps(INITIAL_PAYDAY_STEPS);
      toast.success("Ephemeral contractor funded via Friendbot", {
        description: shortAddress(addr, 8, 6),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setPaydayError(msg);
      toast.error("Failed to create ephemeral contractor", { description: msg });
    } finally {
      setBusy(null);
    }
  }

  const paydayAmountNum = Number(paydayAmountInput);
  const paydayAmountValid =
    Number.isInteger(paydayAmountNum) &&
    paydayAmountNum >= MIN_PAYDAY_UNITS &&
    paydayAmountNum <= MAX_PAYDAY_UNITS;
  const recipientValid = isValidStellarAddress(recipientInput);

  async function handleRunConfidentialPayday() {
    if (!signer || !funded) return;
    if (!recipientValid) {
      const msg = "Enter a valid Testnet G-address or generate an ephemeral contractor address.";
      setPaydayError(msg);
      toast.error("Invalid contractor address", { description: msg });
      return;
    }
    if (!paydayAmountValid) {
      const msg = `Enter an integer between ${MIN_PAYDAY_UNITS} and ${MAX_PAYDAY_UNITS} payroll units.`;
      setPaydayError(msg);
      toast.error("Invalid payroll amount", { description: msg });
      return;
    }

    setBusy("payday");
    setPaydayError(null);
    setPaydayReceipt(null);
    setPaydaySteps(INITIAL_PAYDAY_STEPS);

    try {
      const res = await executeConfidentialPayday({
        sender: signer,
        recipientAddress: recipientInput.trim(),
        recipientKeypair,
        amountUnits: paydayAmountNum,
        onStep: ({ step, status, detail }) => {
          setPaydaySteps((prev) =>
            prev.map((row) => (row.id === step ? { ...row, status, detail } : row))
          );
        },
      });
      setPaydayReceipt(res);
      toast.success(`Receipt anchored on Testnet · ledger #${res.transferLedger}`, {
        description: `Period #${res.newPeriodId} (${res.beforePeriodCount} → ${res.afterPeriodCount}) · ${shortAddress(res.transferTxHash, 8, 6)}`,
      });
      // Refresh wallet balance in the background (best-effort)
      loadBalances(signer.address).catch(() => {});
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setPaydayError(msg);
      setPaydaySteps((prev) =>
        prev.map((row) =>
          row.status === "running" ? { ...row, status: "failed", detail: msg } : row
        )
      );
      toast.error("Confidential transfer failed (fail-closed)", { description: msg });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6" data-testid="interactive-console">
      {/* Signer selection */}
      <div className="rounded-md border border-hairline-strong bg-paper-raised overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline bg-paper-sunk/60 px-5 py-4">
          <div>
            <div className="eyebrow">Interactive Testnet Console · Live Writes</div>
            <h2 className="text-lg font-semibold text-ink mt-0.5">
              Execute real Testnet transactions on{" "}
              <span className="font-mono">TreasuryVault</span> &amp;{" "}
              <span className="font-mono">PayrollToken</span>
            </h2>
            <p className="text-xs text-ink-muted mt-1 max-w-2xl leading-relaxed">
              Uses your own Testnet signer—never the Phase 1–4 demo employer or contractor keys.
              Deposit plain XLM float via{" "}
              <span className="font-mono text-ink">TreasuryVault::deposit_float</span> and run a
              full permissionless{" "}
              <span className="font-mono text-ink">PayrollToken::confidential_transfer</span> that
              anchors a brand-new 64-byte Grumpkin receipt on-chain.
            </p>
          </div>
          {signer && (
            <Button variant="outline" size="sm" onClick={handleDisconnect}>
              Reset signer
            </Button>
          )}
        </div>

        <div className="grid md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-hairline">
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-ink">1-Click Testnet Sandbox Account</div>
              <span className="provenance">zero extension needed</span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Generates <span className="font-mono text-ink">Keypair.random()</span> in React
              memory only (never localStorage, cookies, or a backend) and funds it with 10,000
              Testnet XLM from Friendbot. Reloading the page discards the key.
            </p>
            <Button
              onClick={handleCreateSandbox}
              disabled={busy !== null}
              className="w-full"
            >
              {busy === "sandbox" ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              Create &amp; Fund Ephemeral Testnet Account
            </Button>
          </div>

          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-sm font-semibold text-ink">Varial Wallet</div>
              <span className="provenance">
                {varialDetected === null
                  ? "detecting…"
                  : varialDetected
                    ? "extension detected"
                    : "extension not installed"}
              </span>
            </div>
            <p className="text-xs text-ink-muted leading-relaxed">
              Connect via <span className="font-mono text-ink">@stellar/varial-sdk</span> (
              <span className="font-mono text-ink">requestAccess</span> →{" "}
              <span className="font-mono text-ink">signTransaction</span> on TESTNET). Unfunded
              accounts get a 1-click Friendbot button.
            </p>
            <Button
              variant="outline"
              onClick={handleConnectVarial}
              disabled={busy !== null}
              className="w-full"
            >
              {busy === "varial" ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Wallet className="h-4 w-4" />
              )}
              Connect Varial
            </Button>
          </div>
        </div>

        {error && (
          <div className="mx-5 mb-5 rounded-sm border border-rejected/30 bg-rejected-tint px-3 py-2 text-xs text-rejected break-all">
            {error}
          </div>
        )}
      </div>

      {signer && (
        <>
          {/* Active Signer + Balances Bar */}
          <div className="rounded-md border border-hairline bg-paper-raised p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="eyebrow">
                  {signer.kind === "sandbox" ? "Ephemeral Sandbox Signer" : "Varial Signer"}
                </div>
                <div className="flex items-center gap-1.5 mt-1 min-w-0">
                  <a
                    href={explorerAccountUrl(signer.address)}
                    target="_blank"
                    rel="noreferrer"
                    data-testid="signer-address"
                    className="font-mono text-xs text-ink hover:underline break-all tnum"
                  >
                    {signer.address}
                  </a>
                  <CopyButton value={signer.address} toastMessage="Copied signer address" />
                </div>
              </div>
              {funded === null ? (
                <StatusBadge status="unverified" detail="checking" />
              ) : funded ? (
                <StatusBadge status="verified" detail="funded on Testnet" />
              ) : (
                <StatusBadge status="unverified" detail="unfunded" />
              )}
            </div>

            {funded === false && (
              <div className="rounded-sm border border-pending/30 bg-pending-tint p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-pending">
                <span>This Testnet account does not exist yet.</span>
                <Button size="sm" onClick={handleFriendbotFund} disabled={busy !== null}>
                  {busy === "friendbot" && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                  Fund via Friendbot
                </Button>
              </div>
            )}

            {funded && (
              <div className="grid grid-cols-2 sm:grid-cols-3 border border-hairline rounded-sm bg-paper divide-y sm:divide-y-0 sm:divide-x divide-hairline">
                <div className="p-3 space-y-1">
                  <div className="eyebrow">Wallet Balance</div>
                  <div
                    className="font-mono text-base font-semibold text-ink tabular-nums tnum"
                    data-testid="wallet-balance"
                  >
                    {balances ? (
                      <>
                        <SsrNumber value={stroopsToXlmNumber(balances.walletStroops)} format={XLM4} />{" "}
                        <span className="text-xs font-normal text-ink-muted">XLM</span>
                      </>
                    ) : balanceError ? (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span>—</span>
                        <StatusBadge status="unverified" detail="rpc-error" />
                      </span>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  <div className="provenance">live · XLM SAC balance()</div>
                </div>
                <div className="p-3 space-y-1">
                  <div className="eyebrow text-verified">Your Vault Deposits</div>
                  <div
                    className="font-mono text-base font-semibold text-verified tabular-nums tnum"
                    data-testid="my-vault-deposits"
                  >
                    {balances ? (
                      <>
                        <SsrNumber
                          value={stroopsToXlmNumber(balances.myDepositsStroops)}
                          format={XLM4}
                        />{" "}
                        <span className="text-xs font-normal text-verified/80">XLM</span>
                      </>
                    ) : balanceError ? (
                      <span className="inline-flex flex-wrap items-center gap-1.5 text-ink">
                        <span>—</span>
                        <StatusBadge status="unverified" detail="rpc-error" />
                      </span>
                    ) : (
                      <span className="text-ink">—</span>
                    )}
                  </div>
                  <div className="provenance">
                    {balances
                      ? `${balances.myDepositEvents} FloatDeposited event(s) · ~3h window`
                      : "live · FloatDeposited events"}
                  </div>
                </div>
                <div className="p-3 space-y-1 col-span-2 sm:col-span-1">
                  <div className="eyebrow">Vault total_deposited</div>
                  <div className="font-mono text-base font-semibold text-ink tabular-nums tnum">
                    {balances ? (
                      <>
                        <SsrNumber
                          value={stroopsToXlmNumber(balances.vaultTotalStroops)}
                          format={XLM4}
                        />{" "}
                        <span className="text-xs font-normal text-ink-muted">XLM</span>
                      </>
                    ) : balanceError ? (
                      <span className="inline-flex flex-wrap items-center gap-1.5">
                        <span>—</span>
                        <StatusBadge status="unverified" detail="rpc-error" />
                      </span>
                    ) : (
                      <span>—</span>
                    )}
                  </div>
                  <div className="provenance">
                    {balances
                      ? `shared vault · ledger #${balances.latestLedger}`
                      : "live · shared vault"}
                  </div>
                </div>
              </div>
            )}
          </div>

          {funded && (
            <div className="grid lg:grid-cols-2 gap-6 items-start">
              {/* Card 1: Deposit Float */}
              <div className="rounded-md border border-hairline bg-paper-raised p-5 space-y-4 min-w-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="eyebrow">Live Write 1 · TreasuryVault</div>
                    <h3 className="text-sm font-semibold text-ink mt-0.5">
                      1. Deposit Treasury Float (<span className="font-mono">deposit_float</span>)
                    </h3>
                  </div>
                  <a
                    href={explorerContractUrl(TESTNET_CONFIG.contracts.treasury_vault)}
                    target="_blank"
                    rel="noreferrer"
                    className="provenance inline-flex items-center gap-1 hover:text-ink hover:underline"
                  >
                    {shortAddress(TESTNET_CONFIG.contracts.treasury_vault, 6, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="rounded-sm border border-hairline bg-paper p-3.5 space-y-2">
                  <label htmlFor="deposit-amount" className="text-xs font-medium text-ink">
                    Deposit Amount (XLM, {MIN_DEPOSIT_XLM}–{MAX_DEPOSIT_XLM})
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Input
                      id="deposit-amount"
                      type="number"
                      min={MIN_DEPOSIT_XLM}
                      max={MAX_DEPOSIT_XLM}
                      step="1"
                      value={amountInput}
                      onChange={(e) => setAmountInput(e.target.value)}
                    />
                    <Button
                      onClick={handleDeposit}
                      disabled={busy !== null || !amountValid}
                      className="shrink-0"
                    >
                      {busy === "deposit" ? (
                        <RefreshCw className="h-4 w-4 animate-spin" />
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                      Deposit Float On-Chain
                    </Button>
                  </div>
                  {!amountValid && (
                    <div className="text-[11px] text-rejected">
                      Amount must be between {MIN_DEPOSIT_XLM} and {MAX_DEPOSIT_XLM} XLM.
                    </div>
                  )}
                  {stage && <div className="provenance">{stage}</div>}
                </div>

                {depositError && (
                  <div className="rounded-sm border border-rejected/30 bg-rejected-tint p-3 space-y-1.5 text-xs text-rejected">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <XCircle className="h-4 w-4" />
                        deposit_float rejected
                      </span>
                      <StatusBadge status="failed" detail="fail-closed" />
                    </div>
                    <div className="font-mono text-[11px] break-all">{depositError}</div>
                  </div>
                )}

                <div className="rounded-sm border border-hairline bg-paper-sunk/60 p-3 text-[11px] text-ink-muted leading-relaxed">
                  <strong className="text-ink">Admin-scoped on demo vault:</strong>{" "}
                  <span className="font-mono">deploy_idle_to_yield</span>,{" "}
                  <span className="font-mono">recall_from_yield</span>, and{" "}
                  <span className="font-mono">fund_payroll_account</span> require the vault admin
                  and are intentionally not exposed here.{" "}
                  <span className="font-mono">deposit_float</span> is one-way: deposited Testnet XLM
                  becomes shared treasury float in the demo vault (no per-user withdrawal).
                </div>
              </div>

              {/* Card 2: Execute Live Confidential Transfer */}
              <div
                className="rounded-md border border-verified/30 bg-paper-raised p-5 space-y-4 min-w-0"
                data-testid="confidential-payday-card"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="eyebrow text-verified">Live Write 2 · PayrollToken</div>
                    <h3 className="text-sm font-semibold text-ink mt-0.5">
                      2. Execute Live Confidential Transfer (Creates New On-Chain Receipt)
                    </h3>
                  </div>
                  <a
                    href={explorerContractUrl(TESTNET_CONFIG.contracts.payroll_token)}
                    target="_blank"
                    rel="noreferrer"
                    className="provenance inline-flex items-center gap-1 hover:text-ink hover:underline"
                  >
                    {shortAddress(TESTNET_CONFIG.contracts.payroll_token, 6, 4)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <div className="rounded-sm border border-hairline bg-paper p-3.5 space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label htmlFor="contractor-recipient" className="text-xs font-medium text-ink">
                        Contractor Recipient (Testnet G-Address)
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleGenerateEphemeralContractor}
                        disabled={busy !== null}
                        className="font-mono text-[11px]"
                      >
                        {busy === "contractor" ? (
                          <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                        Generate Ephemeral Contractor Address
                      </Button>
                    </div>
                    <Input
                      id="contractor-recipient"
                      type="text"
                      placeholder="G... (or click Generate Ephemeral Contractor Address)"
                      value={recipientInput}
                      onChange={(e) => {
                        setRecipientInput(e.target.value);
                        if (
                          recipientKeypair &&
                          e.target.value.trim() !== recipientKeypair.publicKey()
                        ) {
                          setRecipientKeypair(null);
                        }
                      }}
                      className="font-mono text-xs"
                    />
                    {recipientInput && !recipientValid && (
                      <div className="text-[11px] text-rejected">
                        Enter a valid Stellar Testnet G-address (56 chars starting with G).
                      </div>
                    )}
                    {recipientKeypair && recipientInput.trim() === recipientKeypair.publicKey() && (
                      <div className="provenance text-verified">
                        In-memory ephemeral contractor funded via Friendbot · auto-registers on
                        PayrollToken
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="payday-amount" className="text-xs font-medium text-ink">
                      Amount (raw payroll units, {MIN_PAYDAY_UNITS.toLocaleString("en-US")}–
                      {MAX_PAYDAY_UNITS.toLocaleString("en-US")})
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <Input
                        id="payday-amount"
                        type="number"
                        min={MIN_PAYDAY_UNITS}
                        max={MAX_PAYDAY_UNITS}
                        step="100"
                        value={paydayAmountInput}
                        onChange={(e) => setPaydayAmountInput(e.target.value)}
                      />
                      <Button
                        type="button"
                        onClick={handleRunConfidentialPayday}
                        disabled={busy !== null || !recipientValid || !paydayAmountValid}
                        className="shrink-0"
                      >
                        {busy === "payday" ? (
                          <RefreshCw className="h-4 w-4 animate-spin" />
                        ) : (
                          <Send className="h-4 w-4" />
                        )}
                        Run Confidential Payday On-Chain
                      </Button>
                    </div>
                    {!paydayAmountValid && (
                      <div className="text-[11px] text-rejected">
                        Amount must be an integer between {MIN_PAYDAY_UNITS} and {MAX_PAYDAY_UNITS}.
                      </div>
                    )}
                  </div>
                </div>

                {/* 4-Step Live Status Rail */}
                <div
                  className="rounded-sm border border-hairline bg-paper p-3 space-y-2"
                  data-testid="payday-status-rail"
                >
                  <div className="eyebrow">4-Step On-Chain Execution Rail</div>
                  <ol className="space-y-2">
                    {paydaySteps.map((step) => (
                      <li
                        key={step.id}
                        className="flex items-start gap-2 text-xs min-w-0"
                      >
                        {step.status === "done" ? (
                          <CheckCircle2 className="h-4 w-4 text-verified shrink-0 mt-0.5" />
                        ) : step.status === "running" ? (
                          <RefreshCw className="h-4 w-4 text-ink animate-spin shrink-0 mt-0.5" />
                        ) : step.status === "failed" ? (
                          <XCircle className="h-4 w-4 text-rejected shrink-0 mt-0.5" />
                        ) : (
                          <Circle className="h-4 w-4 text-ink-faint shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className={`font-medium ${
                              step.status === "done"
                                ? "text-verified"
                                : step.status === "failed"
                                  ? "text-rejected"
                                  : "text-ink"
                            }`}
                          >
                            {step.label}
                          </div>
                          <div className="font-mono text-[10.5px] text-ink-muted break-all">
                            {step.detail}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </div>

                {paydayError && (
                  <div
                    className="rounded-sm border border-rejected/30 bg-rejected-tint p-3 space-y-1.5 text-xs text-rejected"
                    data-testid="payday-error"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <XCircle className="h-4 w-4" />
                        Confidential transfer rejected
                      </span>
                      <StatusBadge status="failed" detail="fail-closed" />
                    </div>
                    <div className="font-mono text-[11px] break-all">{paydayError}</div>
                  </div>
                )}

                <div className="rounded-sm border border-hairline bg-paper-sunk/60 p-3 text-[11px] text-ink-muted leading-relaxed space-y-1.5">
                  <p>
                    <strong className="text-ink">Sandbox privacy boundary:</strong> Interactive
                    sandbox transfers fund via a public deposit immediately beforehand and do not
                    yet deliver encrypted blinding factors out-of-band to recipients. On Testnet,{" "}
                    <span className="font-mono">OzVerifier</span> currently bypasses{" "}
                    <span className="font-mono">Transfer</span> proofs pending OpenZeppelin
                    v0.8.0&apos;s client prover SDK, while{" "}
                    <span className="font-mono">Withdraw</span> is locked with a registered VK to
                    prevent empty-proof drains.
                  </p>
                  <p>
                    <strong className="text-ink">Verifier permission boundary:</strong>{" "}
                    <span className="font-mono">IncomeVerifier v2</span>&apos;s{" "}
                    <span className="font-mono">verify_income_proof</span> is currently
                    permissionless to keep <span className="font-mono">/proof</span> zero-wallet
                    verifiable; Mainnet v2 splits read-only verification from an{" "}
                    <span className="font-mono">employee.require_auth()</span>-gated attestation
                    publish call.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Persistent Live Confidential Receipt Card */}
          {paydayReceipt && (
            <div
              className="rounded-md border border-verified/35 bg-verified-tint/40 p-5 space-y-4"
              data-testid="confidential-receipt-card"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-verified">
                  <CheckCircle2 className="h-4 w-4" />
                  Live Confidential Receipt Card
                </div>
                <StatusBadge status="verified" detail="RECEIPT ANCHORED ON TESTNET" />
              </div>

              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1.5 min-w-0">
                  <div className="eyebrow">Contractor Recipient &amp; Receipt Count</div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <a
                      href={explorerAccountUrl(paydayReceipt.recipient)}
                      target="_blank"
                      rel="noreferrer"
                      className="font-mono text-[11px] text-ink underline break-all tnum"
                    >
                      {paydayReceipt.recipient}
                    </a>
                    <CopyButton
                      value={paydayReceipt.recipient}
                      toastMessage="Copied contractor address"
                    />
                  </div>
                  <div
                    className="font-mono text-[12px] text-ink tabular-nums"
                    data-testid="payday-receipt-count"
                  >
                    On-chain receipts:{" "}
                    <strong className="text-verified">
                      {paydayReceipt.beforePeriodCount} → {paydayReceipt.afterPeriodCount}
                    </strong>{" "}
                    (Period #{paydayReceipt.newPeriodId})
                  </div>
                </div>

                <div className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1.5 min-w-0">
                  <div className="eyebrow">confidential_transfer Transaction</div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <a
                      href={explorerTxUrl(paydayReceipt.transferTxHash)}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="payday-tx-hash"
                      className="font-mono text-[11px] text-ink underline break-all tnum"
                    >
                      {paydayReceipt.transferTxHash}
                    </a>
                    <CopyButton
                      value={paydayReceipt.transferTxHash}
                      toastMessage="Copied confidential_transfer tx hash"
                    />
                  </div>
                  <div className="provenance tabular-nums">
                    ledger #{paydayReceipt.transferLedger} ·{" "}
                    {paydayReceipt.amountUnits.toLocaleString("en-US")} payroll units
                  </div>
                </div>
              </div>

              <div className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">
                    Anchored Grumpkin Pedersen Commitment (Read Live from PayrollToken)
                  </span>
                  <CopyButton
                    value={paydayReceipt.commitmentHex64}
                    toastMessage="Copied Grumpkin commitment hex"
                  />
                </div>
                <code
                  className="block font-mono text-[11px] text-ink break-all tnum"
                  data-testid="payday-commitment-hex"
                >
                  {paydayReceipt.commitmentHex64}
                </code>
              </div>

              <div className="text-[11px] text-ink-muted leading-relaxed">
                Executed directly by your Testnet account on PayrollToken (CBWXBE...LBR) —
                independent of the admin-scoped demo vault.
              </div>
            </div>
          )}

          {/* Persistent Vault Deposit Receipt Card */}
          {receipt && (
            <div
              className="rounded-md border border-verified/35 bg-verified-tint/40 p-5 space-y-3"
              data-testid="tx-receipt"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-verified">
                  <CheckCircle2 className="h-4 w-4" />
                  Live Transaction Receipt
                </div>
                <StatusBadge status="verified" detail="CONFIRMED ON TESTNET" />
              </div>
              <div className="grid sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1">
                  <div className="eyebrow">Transaction</div>
                  <div className="flex items-center gap-1.5 min-w-0">
                    <a
                      href={explorerTxUrl(receipt.hash)}
                      target="_blank"
                      rel="noreferrer"
                      data-testid="tx-hash"
                      className="font-mono text-[11px] text-ink underline break-all tnum"
                    >
                      {receipt.hash}
                    </a>
                    <CopyButton value={receipt.hash} toastMessage="Copied tx hash" />
                  </div>
                  <div className="provenance" data-testid="tx-ledger">
                    ledger #{receipt.ledger} · TreasuryVault::deposit_float ·{" "}
                    {stroopsToXlmNumber(receipt.amountStroops).toLocaleString("en-US", XLM4)} XLM
                  </div>
                </div>
                <div className="rounded-sm border border-hairline bg-paper-raised p-3 space-y-1.5">
                  <div className="eyebrow">On-Chain Before → After</div>
                  <div
                    className="font-mono text-[12px] text-ink tnum"
                    data-testid="receipt-my-deposits"
                  >
                    Your deposits:{" "}
                    {stroopsToXlmNumber(receipt.beforeMyDeposits).toLocaleString("en-US", XLM4)}{" "}
                    XLM →{" "}
                    <strong className="text-verified">
                      {stroopsToXlmNumber(receipt.afterMyDeposits).toLocaleString("en-US", XLM4)}{" "}
                      XLM
                    </strong>
                  </div>
                  <div className="font-mono text-[12px] text-ink-muted tnum">
                    Vault total:{" "}
                    {stroopsToXlmNumber(receipt.beforeVaultTotal).toLocaleString("en-US", XLM4)}{" "}
                    XLM →{" "}
                    {stroopsToXlmNumber(receipt.afterVaultTotal).toLocaleString("en-US", XLM4)} XLM
                  </div>
                </div>
              </div>
              <div className="provenance">
                live · sendTransaction + getTransaction SUCCESS · re-read from
                soroban-testnet.stellar.org
              </div>
            </div>
          )}

          {/* Policy guardrail check */}
          <div className="rounded-md border border-rejected/25 bg-paper-raised p-5 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="eyebrow text-rejected">Live Policy Guardrail Check</div>
                <h3 className="text-sm font-semibold text-ink mt-0.5">
                  Can the employer pay <em>your</em> address?
                </h3>
                <p className="text-xs text-ink-muted mt-1 leading-relaxed">
                  Simulates{" "}
                  <span className="font-mono text-ink">
                    PayrollPolicy::can_execute(myAddress, 2,400)
                  </span>{" "}
                  against the live employer Smart Account rule. Your address is not on the
                  allowlist, so the policy must refuse.
                </p>
              </div>
              <a
                href={explorerContractUrl(TESTNET_CONFIG.contracts.payroll_policy)}
                target="_blank"
                rel="noreferrer"
                className="provenance inline-flex items-center gap-1 hover:text-ink hover:underline"
              >
                PayrollPolicy {shortAddress(TESTNET_CONFIG.contracts.payroll_policy, 6, 4)}
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <div className="flex items-center justify-between gap-2" data-testid="policy-check">
              {policyCheck.status === "done" ? (
                policyCheck.allowed ? (
                  <StatusBadge status="unverified" detail="unexpected: ALLOWED" />
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-rejected">
                    <ShieldAlert className="h-4 w-4" />
                    BLOCKED (not on employer allowlist)
                  </span>
                )
              ) : policyCheck.status === "rpc-error" ? (
                <StatusBadge status="unverified" detail="rpc-error" />
              ) : policyCheck.status === "running" ? (
                <span className="provenance">simulating…</span>
              ) : (
                <span className="provenance">{funded ? "not run" : "fund account first"}</span>
              )}
              <Button
                variant="outline"
                size="sm"
                className="font-mono text-[11px]"
                onClick={() => runPolicyCheck(signer.address)}
                disabled={policyCheck.status === "running"}
              >
                Re-run
              </Button>
            </div>
            {policyCheck.raw && (
              <div
                className={`rounded-sm border px-3 py-2 font-mono text-[11px] break-all tnum ${
                  policyCheck.status === "done" && !policyCheck.allowed
                    ? "border-rejected/25 bg-rejected-tint/50 text-rejected"
                    : "border-pending/30 bg-pending-tint/50 text-pending"
                }`}
              >
                {policyCheck.raw}
                {policyCheck.latencyMs !== undefined ? ` · ${policyCheck.latencyMs} ms` : ""}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
