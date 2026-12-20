"use client";

import { useEffect, useState } from "react";
import { Keypair } from "@stellar/stellar-sdk";
import { toast } from "sonner";
import {
  CheckCircle2,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldAlert,
  Sparkles,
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
  MIN_DEPOSIT_XLM,
  accountExists,
  executeDepositFloat,
  fetchMyVaultDepositsStroops,
  fetchVaultTotalDepositedStroops,
  fetchXlmBalanceStroops,
  fundWithFriendbot,
  stroopsToXlmNumber,
  type DepositReceipt,
  type InteractiveSigner,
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

const XLM4 = { minimumFractionDigits: 4, maximumFractionDigits: 4 };

export function InteractiveConsole() {
  const [signer, setSigner] = useState<InteractiveSigner | null>(null);
  const [funded, setFunded] = useState<boolean | null>(null);
  const [varialDetected, setVarialDetected] = useState<boolean | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [balances, setBalances] = useState<LiveBalances | null>(null);
  const [balanceError, setBalanceError] = useState<string | null>(null);

  const [amountInput, setAmountInput] = useState("10");
  const [stage, setStage] = useState<string | null>(null);
  const [depositError, setDepositError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptView | null>(null);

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

  return (
    <div className="space-y-6" data-testid="interactive-console">
      {/* Signer selection */}
      <div className="rounded-md border border-hairline-strong bg-paper-raised overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-hairline bg-paper-sunk/60 px-5 py-4">
          <div>
            <div className="eyebrow">Interactive Testnet Console · Live Writes</div>
            <h2 className="text-lg font-semibold text-ink mt-0.5">
              Sign a real <span className="font-mono">TreasuryVault::deposit_float</span> on Stellar
              Testnet
            </h2>
            <p className="text-xs text-ink-muted mt-1 max-w-2xl leading-relaxed">
              Uses your own Testnet signer—never the Phase 1–4 demo employer or contractor keys.
              Any funded address can call <span className="font-mono text-ink">deposit_float</span>{" "}
              (<span className="font-mono text-ink">from.require_auth()</span>, no admin check).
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
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Account + deposit */}
          <div className="lg:col-span-7 rounded-md border border-hairline bg-paper-raised p-5 space-y-4">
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
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 border border-hairline rounded-sm bg-paper divide-y sm:divide-y-0 sm:divide-x divide-hairline">
                  <div className="p-3 space-y-1">
                    <div className="eyebrow">Wallet Balance</div>
                    <div className="font-mono text-base font-semibold text-ink tnum" data-testid="wallet-balance">
                      {balances ? (
                        <>
                          <SsrNumber value={stroopsToXlmNumber(balances.walletStroops)} format={XLM4} />{" "}
                          <span className="text-xs font-normal text-ink-muted">XLM</span>
                        </>
                      ) : (
                        <span className="text-rejected text-sm">{balanceError ? "rpc-error" : "—"}</span>
                      )}
                    </div>
                    <div className="provenance">live · XLM SAC balance()</div>
                  </div>
                  <div className="p-3 space-y-1">
                    <div className="eyebrow text-verified">Your Vault Deposits</div>
                    <div className="font-mono text-base font-semibold text-verified tnum" data-testid="my-vault-deposits">
                      {balances ? (
                        <>
                          <SsrNumber value={stroopsToXlmNumber(balances.myDepositsStroops)} format={XLM4} />{" "}
                          <span className="text-xs font-normal text-verified/80">XLM</span>
                        </>
                      ) : (
                        <span className="text-rejected text-sm">{balanceError ? "rpc-error" : "—"}</span>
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
                    <div className="font-mono text-base font-semibold text-ink tnum">
                      {balances ? (
                        <>
                          <SsrNumber value={stroopsToXlmNumber(balances.vaultTotalStroops)} format={XLM4} />{" "}
                          <span className="text-xs font-normal text-ink-muted">XLM</span>
                        </>
                      ) : (
                        <span className="text-rejected text-sm">{balanceError ? "rpc-error" : "—"}</span>
                      )}
                    </div>
                    <div className="provenance">
                      {balances ? `shared vault · ledger #${balances.latestLedger}` : "live · shared vault"}
                    </div>
                  </div>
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
              </>
            )}
          </div>

          {/* Policy guardrail check */}
          <div className="lg:col-span-5 rounded-md border border-rejected/25 bg-paper-raised p-5 space-y-3">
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
        </div>
      )}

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
              <div className="font-mono text-[12px] text-ink tnum" data-testid="receipt-my-deposits">
                Your deposits:{" "}
                {stroopsToXlmNumber(receipt.beforeMyDeposits).toLocaleString("en-US", XLM4)} XLM →{" "}
                <strong className="text-verified">
                  {stroopsToXlmNumber(receipt.afterMyDeposits).toLocaleString("en-US", XLM4)} XLM
                </strong>
              </div>
              <div className="font-mono text-[12px] text-ink-muted tnum">
                Vault total:{" "}
                {stroopsToXlmNumber(receipt.beforeVaultTotal).toLocaleString("en-US", XLM4)} XLM →{" "}
                {stroopsToXlmNumber(receipt.afterVaultTotal).toLocaleString("en-US", XLM4)} XLM
              </div>
            </div>
          </div>
          <div className="provenance">
            live · sendTransaction + getTransaction SUCCESS · re-read from soroban-testnet.stellar.org
          </div>
        </div>
      )}
    </div>
  );
}
