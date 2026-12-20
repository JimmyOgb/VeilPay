import {
  Address,
  Contract,
  Keypair,
  TransactionBuilder,
  nativeToScVal,
  rpc as SorobanRpc,
  scValToNative,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL, STROOPS_PER_XLM, TESTNET_CONFIG } from "./config";
import { simulateReadOnly } from "./soroban";

/**
 * Interactive Mode (live Testnet write path).
 *
 * Only calls `TreasuryVault::deposit_float(from, amount)`, which is callable by any funded
 * Testnet address (`from.require_auth()`, no admin check). Admin-scoped vault methods
 * (`deploy_idle_to_yield`, `recall_from_yield`, `fund_payroll_account`) are never invoked here.
 */

export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const MIN_DEPOSIT_XLM = 1;
export const MAX_DEPOSIT_XLM = 100;
/** ≈ 3h of Testnet ledgers; stays inside a single Soroban RPC getEvents scan chunk. */
export const DEPOSIT_EVENT_WINDOW_LEDGERS = 2_000;

export type InteractiveSigner =
  | { kind: "varial"; address: string }
  | { kind: "sandbox"; address: string; keypair: Keypair };

function rpc(): SorobanRpc.Server {
  return new SorobanRpc.Server(RPC_URL);
}

export function stroopsToXlmNumber(stroops: bigint): number {
  return Number(stroops) / STROOPS_PER_XLM;
}

export async function accountExists(address: string): Promise<boolean> {
  try {
    await rpc().getAccount(address);
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (/not found/i.test(msg)) return false;
    throw err;
  }
}

export async function fundWithFriendbot(address: string): Promise<void> {
  const res = await fetch(`${FRIENDBOT_URL}/?addr=${encodeURIComponent(address)}`);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    // Friendbot returns 400 "createAccountAlreadyExist" when the account is already funded.
    if (/already exist/i.test(body)) return;
    throw new Error(`Friendbot funding failed (HTTP ${res.status}): ${body.slice(0, 240)}`);
  }
}

/** Live Native XLM balance (stroops) via the XLM SAC `balance(id)` read on Soroban RPC. */
export async function fetchXlmBalanceStroops(address: string): Promise<bigint> {
  const res = await simulateReadOnly<bigint>(TESTNET_CONFIG.underlying_asset, "balance", [
    new Address(address).toScVal(),
  ]);
  if (!res.ok || res.value === undefined) {
    throw new Error(`XLM SAC balance read failed: ${res.error ?? "no value"}`);
  }
  return BigInt(res.value);
}

/** Live global `TreasuryVault::total_deposited` (stroops). */
export async function fetchVaultTotalDepositedStroops(): Promise<bigint> {
  const res = await simulateReadOnly<bigint>(
    TESTNET_CONFIG.contracts.treasury_vault,
    "total_deposited"
  );
  if (!res.ok || res.value === undefined) {
    throw new Error(`TreasuryVault::total_deposited read failed: ${res.error ?? "no value"}`);
  }
  return BigInt(res.value);
}

/**
 * The deployed TreasuryVault tracks only a global `total_deposited` (no per-address ledger).
 * A caller's own deposits are therefore summed from on-chain `FloatDeposited { from, amount }`
 * contract events (topic[1] = `from`) inside the recent RPC event window.
 */
export async function fetchMyVaultDepositsStroops(
  address: string,
  minLedger?: number,
  expectedMinStroops?: bigint
): Promise<{
  stroops: bigint;
  eventCount: number;
  latestLedger: number;
}> {
  const server = rpc();
  const addrTopic = new Address(address).toScVal().toXDR("base64");
  const maxAttempts = minLedger ? 8 : 1;

  let lastResult = { stroops: 0n, eventCount: 0, latestLedger: 0 };

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const latest = await server.getLatestLedger();
    const startLedger = Math.max(1, latest.sequence - DEPOSIT_EVENT_WINDOW_LEDGERS);
    const res = await server.getEvents({
      startLedger,
      filters: [
        {
          type: "contract",
          contractIds: [TESTNET_CONFIG.contracts.treasury_vault],
          topics: [["*", addrTopic]],
        },
      ],
      limit: 200,
    });

    let total = 0n;
    let count = 0;
    for (const ev of res.events) {
      const topic0 = ev.topic[0] ? scValToNative(ev.topic[0]) : null;
      if (topic0 !== "float_deposited") continue;
      const native = scValToNative(ev.value) as unknown;
      let amount: bigint | null = null;
      if (typeof native === "bigint") {
        amount = native;
      } else if (native && typeof native === "object" && "amount" in native) {
        amount = BigInt((native as { amount: bigint | number | string }).amount);
      }
      if (amount !== null) {
        total += amount;
        count++;
      }
    }

    lastResult = { stroops: total, eventCount: count, latestLedger: res.latestLedger };
    const ledgerCaughtUp = !minLedger || res.latestLedger >= minLedger;
    const balanceCaughtUp = expectedMinStroops === undefined || total >= expectedMinStroops;
    if (ledgerCaughtUp && balanceCaughtUp) {
      return lastResult;
    }
    await new Promise((r) => setTimeout(r, 1200));
  }

  return lastResult;
}

async function signPreparedXdr(signer: InteractiveSigner, preparedXdr: string): Promise<string> {
  if (signer.kind === "sandbox") {
    const tx = TransactionBuilder.fromXDR(preparedXdr, NETWORK_PASSPHRASE);
    tx.sign(signer.keypair);
    return tx.toXDR();
  }
  const varial = await import("@stellar/varial-sdk");
  const res = await varial.signTransaction(preparedXdr, {
    networkPassphrase: NETWORK_PASSPHRASE,
    address: signer.address,
  });
  if (res.error) {
    throw new Error(`Varial signTransaction rejected: ${res.error.message ?? String(res.error)}`);
  }
  if (!res.signedTxXdr) throw new Error("Varial returned no signed transaction XDR.");
  return res.signedTxXdr;
}

export interface DepositReceipt {
  hash: string;
  ledger: number;
  amountStroops: bigint;
  createdAtUtc: string;
}

/**
 * Builds, simulates (prepareTransaction — fail-closed), signs, submits and polls a real
 * `TreasuryVault::deposit_float(from, amount)` invocation on Stellar Testnet.
 */
export async function executeDepositFloat(
  signer: InteractiveSigner,
  amountStroops: bigint,
  onStage?: (stage: string) => void
): Promise<DepositReceipt> {
  const server = rpc();
  onStage?.("Loading source account from Testnet RPC…");
  const account = await server.getAccount(signer.address);
  const contract = new Contract(TESTNET_CONFIG.contracts.treasury_vault);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      contract.call(
        "deposit_float",
        new Address(signer.address).toScVal(),
        nativeToScVal(amountStroops, { type: "i128" })
      )
    )
    .setTimeout(120)
    .build();

  onStage?.("Simulating deposit_float (prepareTransaction)…");
  let prepared;
  try {
    prepared = await server.prepareTransaction(tx);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Simulation failed (fail-closed): ${msg}`);
  }

  onStage?.(signer.kind === "varial" ? "Waiting for Varial signature…" : "Signing with in-memory sandbox key…");
  const signedXdr = await signPreparedXdr(signer, prepared.toXDR());
  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);

  onStage?.("Submitting via sendTransaction…");
  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    const detail = sent.errorResult ? sent.errorResult.toXDR("base64") : sent.status;
    throw new Error(`sendTransaction ${sent.status}: ${detail}`);
  }

  onStage?.(`Polling getTransaction ${sent.hash.slice(0, 10)}…`);
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    // Poll raw JSON-RPC getTransaction directly so Protocol 23+ TransactionMetaV4
    // (union switch 4) never throws inside older stellar-base XDR decoders.
    const pollRes = await fetch(RPC_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "getTransaction",
        params: { hash: sent.hash },
      }),
    });
    if (!pollRes.ok) {
      throw new Error(`getTransaction HTTP ${pollRes.status}`);
    }
    const pollJson = (await pollRes.json()) as {
      result?: { status?: string; ledger?: number; resultXdr?: string };
      error?: { message?: string };
    };
    if (pollJson.error) {
      throw new Error(
        `getTransaction RPC error: ${pollJson.error.message ?? JSON.stringify(pollJson.error)}`
      );
    }
    const got = pollJson.result;
    if (got?.status === "SUCCESS") {
      return {
        hash: sent.hash,
        ledger: Number(got.ledger ?? 0),
        amountStroops,
        createdAtUtc: new Date().toISOString(),
      };
    }
    if (got?.status === "FAILED") {
      throw new Error(`Transaction ${sent.hash} FAILED on-chain: ${got.resultXdr ?? "FAILED"}`);
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(`Timed out waiting for ${sent.hash} to confirm (fail-closed; check Stellar Expert).`);
}
