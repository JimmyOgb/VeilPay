import {
  Address,
  Contract,
  Keypair,
  StrKey,
  TransactionBuilder,
  nativeToScVal,
  rpc as SorobanRpc,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { NETWORK_PASSPHRASE, RPC_URL, STROOPS_PER_XLM, TESTNET_CONFIG } from "./config";
import {
  GRUMPKIN_G_HEX,
  computeGrumpkinPedersenCommitment,
  hexToUint8Array,
  randomCanonicalFieldBytes,
  uint8ArrayToHex,
} from "./grumpkin";
import { simulateReadOnly } from "./soroban";

export { computeGrumpkinPedersenCommitment };

/**
 * Interactive Mode (live Testnet write paths).
 *
 * 1. `TreasuryVault::deposit_float(from, amount)` — open to any funded Testnet address
 *    (`from.require_auth()`, no admin check). Admin-scoped vault methods
 *    (`deploy_idle_to_yield`, `recall_from_yield`, `fund_payroll_account`) are never invoked here.
 * 2. `PayrollToken` permissionless confidential transfer flow (`register`, `deposit`, `merge`,
 *    `confidential_transfer`) — computes a genuine Grumpkin Pedersen commitment `C = v*G + r*H`
 *    and anchors a brand-new immutable receipt via `PayrollHooks::on_transfer`.
 */

export const FRIENDBOT_URL = "https://friendbot.stellar.org";
export const MIN_DEPOSIT_XLM = 1;
export const MAX_DEPOSIT_XLM = 100;
export const MIN_PAYDAY_UNITS = 100;
export const MAX_PAYDAY_UNITS = 10_000;
/** ≈ 3h of Testnet ledgers; stays inside a single Soroban RPC getEvents scan chunk. */
export const DEPOSIT_EVENT_WINDOW_LEDGERS = 2_000;

export type InteractiveSigner =
  | { kind: "varial"; address: string }
  | { kind: "sandbox"; address: string; keypair: Keypair };

function scValMapSorted(entries: Array<[string, xdr.ScVal]>): xdr.ScVal {
  const sorted = [...entries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  return xdr.ScVal.scvMap(
    sorted.map(
      ([key, val]) =>
        new xdr.ScMapEntry({
          key: xdr.ScVal.scvSymbol(key),
          val,
        })
    )
  );
}

function encodeRegisterDataXdr(): Buffer {
  const gBuf = Buffer.from(hexToUint8Array(GRUMPKIN_G_HEX));
  const payload = scValMapSorted([
    ["pvk", xdr.ScVal.scvBytes(gBuf)],
    ["y", xdr.ScVal.scvBytes(gBuf)],
  ]);
  const top = scValMapSorted([
    ["payload", payload],
    ["proof", xdr.ScVal.scvBytes(Buffer.alloc(0))],
  ]);
  return top.toXDR();
}

function encodeTransferDataXdr(commitmentBytes64: Uint8Array): Buffer {
  const gBuf = Buffer.from(hexToUint8Array(GRUMPKIN_G_HEX));
  const cTransferBuf = Buffer.from(commitmentBytes64);
  const payload = scValMapSorted([
    ["c_spend_new", xdr.ScVal.scvBytes(gBuf)],
    ["c_transfer", xdr.ScVal.scvBytes(cTransferBuf)],
    ["r_e_point", xdr.ScVal.scvBytes(gBuf)],
    ["v_tilde", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["b_tilde", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["sigma", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["v_tilde_aud_r", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["r_tilde_aud_r", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["v_tilde_aud_s", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["b_tilde_aud_s", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
    ["r_tilde_aud_s", xdr.ScVal.scvBytes(Buffer.from(randomCanonicalFieldBytes()))],
  ]);
  const top = scValMapSorted([
    ["payload", payload],
    ["proof", xdr.ScVal.scvBytes(Buffer.alloc(0))],
  ]);
  return top.toXDR();
}

function rpc(): SorobanRpc.Server {
  return new SorobanRpc.Server(RPC_URL);
}

export function stroopsToXlmNumber(stroops: bigint): number {
  return Number(stroops) / STROOPS_PER_XLM;
}

export function isValidStellarAddress(address: string): boolean {
  return StrKey.isValidEd25519PublicKey(address.trim());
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

/** Checks whether `address` is already registered on `PayrollToken` via `confidential_balance`. */
export async function isConfidentialAccountRegistered(address: string): Promise<boolean> {
  const res = await simulateReadOnly<unknown>(
    TESTNET_CONFIG.contracts.payroll_token,
    "confidential_balance",
    [new Address(address).toScVal()]
  );
  if (res.ok) return true;
  if (res.error && /#3501|AccountNotRegistered/i.test(res.error)) {
    return false;
  }
  throw new Error(
    `PayrollToken::confidential_balance read failed: ${res.error ?? "unknown RPC error"}`
  );
}

/** Reads live `PayrollToken::get_employee_period_count(employee)`. */
export async function fetchEmployeePeriodCount(employee: string): Promise<number> {
  const res = await simulateReadOnly<number>(
    TESTNET_CONFIG.contracts.payroll_token,
    "get_employee_period_count",
    [new Address(employee).toScVal()]
  );
  if (!res.ok || typeof res.value !== "number") {
    throw new Error(
      `PayrollToken::get_employee_period_count failed: ${res.error ?? "no value"}`
    );
  }
  return res.value;
}

/** Reads live `PayrollToken::get_receipt(employee, periodId)`. */
export async function fetchPayrollReceipt(
  employee: string,
  periodId: number
): Promise<{
  employer: string;
  employee: string;
  periodId: number;
  commitmentHex64: string;
  ledgerSequence: number;
} | null> {
  const res = await simulateReadOnly<{
    employer: string;
    employee: string;
    period_id: number;
    commitment_point: Uint8Array;
    ledger_sequence: number;
  } | null>(TESTNET_CONFIG.contracts.payroll_token, "get_receipt", [
    new Address(employee).toScVal(),
    nativeToScVal(periodId, { type: "u32" }),
  ]);
  if (!res.ok) {
    throw new Error(`PayrollToken::get_receipt failed: ${res.error ?? "RPC error"}`);
  }
  if (!res.value) return null;
  return {
    employer: res.value.employer,
    employee: res.value.employee,
    periodId: Number(res.value.period_id),
    commitmentHex64: uint8ArrayToHex(res.value.commitment_point),
    ledgerSequence: Number(res.value.ledger_sequence),
  };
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

interface SubmittedTxResult {
  hash: string;
  ledger: number;
}

/**
 * Shared fail-closed Soroban transaction pipeline:
 * load source account → build op → `prepareTransaction` → sign → `sendTransaction`
 * → raw JSON-RPC `getTransaction` polling (Protocol 23+ TransactionMetaV4 safe).
 */
async function submitContractCall(
  signer: InteractiveSigner,
  contractId: string,
  method: string,
  args: xdr.ScVal[],
  onStage?: (stage: string) => void
): Promise<SubmittedTxResult> {
  const server = rpc();
  onStage?.(`Loading source account for ${method}…`);
  const account = await server.getAccount(signer.address);
  const contract = new Contract(contractId);
  const tx = new TransactionBuilder(account, {
    fee: "1000000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(120)
    .build();

  onStage?.(`Simulating ${method} (prepareTransaction)…`);
  let prepared;
  try {
    prepared = await server.prepareTransaction(tx);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(`Simulation failed for ${method} (fail-closed): ${msg}`);
  }

  onStage?.(
    signer.kind === "varial"
      ? `Waiting for Varial signature (${method})…`
      : `Signing ${method} with in-memory key…`
  );
  const signedXdr = await signPreparedXdr(signer, prepared.toXDR());
  const signedTx = TransactionBuilder.fromXDR(signedXdr, NETWORK_PASSPHRASE);

  onStage?.(`Submitting ${method} via sendTransaction…`);
  const sent = await server.sendTransaction(signedTx);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    const detail = sent.errorResult ? sent.errorResult.toXDR("base64") : sent.status;
    throw new Error(`sendTransaction(${method}) ${sent.status}: ${detail}`);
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
      };
    }
    if (got?.status === "FAILED") {
      throw new Error(
        `Transaction ${sent.hash} (${method}) FAILED on-chain: ${got.resultXdr ?? "FAILED"}`
      );
    }
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error(
    `Timed out waiting for ${method} (${sent.hash}) to confirm (fail-closed; check Stellar Expert).`
  );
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
  const res = await submitContractCall(
    signer,
    TESTNET_CONFIG.contracts.treasury_vault,
    "deposit_float",
    [
      new Address(signer.address).toScVal(),
      nativeToScVal(amountStroops, { type: "i128" }),
    ],
    onStage
  );
  return {
    hash: res.hash,
    ledger: res.ledger,
    amountStroops,
    createdAtUtc: new Date().toISOString(),
  };
}

export type PaydayStepId = "register" | "fund" | "transfer" | "verify";
export type PaydayStepStatus = "pending" | "running" | "done" | "failed";

export interface PaydayStepUpdate {
  step: PaydayStepId;
  status: PaydayStepStatus;
  detail: string;
}

export interface ConfidentialPaydayReceipt {
  sender: string;
  recipient: string;
  amountUnits: number;
  beforePeriodCount: number;
  afterPeriodCount: number;
  newPeriodId: number;
  commitmentHex64: string;
  transferTxHash: string;
  transferLedger: number;
  depositTxHash: string;
  mergeTxHash: string;
  registerSenderTxHash?: string;
  registerRecipientTxHash?: string;
  verifiedAtUtc: string;
}

/**
 * Executes the full 4-step permissionless confidential payroll transfer directly on
 * `PayrollToken` (`CBWXBE...LBR`):
 *   1. `register` sender & recipient on `PayrollToken` (skips if already registered)
 *   2. `deposit` + `merge` into sender's confidential balance
 *   3. `confidential_transfer` (sender → recipient, triggering `Hooks::on_transfer`)
 *   4. Live RPC verification of `get_employee_period_count` + `get_receipt`
 */
export async function executeConfidentialPayday(params: {
  sender: InteractiveSigner;
  recipientAddress: string;
  recipientKeypair?: Keypair | null;
  amountUnits: number;
  onStep?: (update: PaydayStepUpdate) => void;
}): Promise<ConfidentialPaydayReceipt> {
  const { sender, recipientKeypair, amountUnits, onStep } = params;
  const recipientAddress = params.recipientAddress.trim();
  const payrollTokenId = TESTNET_CONFIG.contracts.payroll_token;

  if (!isValidStellarAddress(recipientAddress)) {
    throw new Error("Recipient must be a valid Stellar Testnet G-address.");
  }
  if (
    !Number.isInteger(amountUnits) ||
    amountUnits < MIN_PAYDAY_UNITS ||
    amountUnits > MAX_PAYDAY_UNITS
  ) {
    throw new Error(
      `Amount must be an integer between ${MIN_PAYDAY_UNITS} and ${MAX_PAYDAY_UNITS} payroll units.`
    );
  }

  // Step 1: Register sender & recipient on PayrollToken (skip if already registered)
  onStep?.({
    step: "register",
    status: "running",
    detail: "Checking PayrollToken registration for sender & recipient…",
  });
  let registerSenderTxHash: string | undefined;
  let registerRecipientTxHash: string | undefined;
  try {
    const [senderRegistered, recipientRegistered, beforePeriodCount] = await Promise.all([
      isConfidentialAccountRegistered(sender.address),
      isConfidentialAccountRegistered(recipientAddress),
      fetchEmployeePeriodCount(recipientAddress),
    ]);

    const regDataBuf = encodeRegisterDataXdr();

    if (!senderRegistered) {
      const txRegSender = await submitContractCall(
        sender,
        payrollTokenId,
        "register",
        [
          new Address(sender.address).toScVal(),
          nativeToScVal(0, { type: "u32" }),
          xdr.ScVal.scvBytes(regDataBuf),
        ],
        (detail) => onStep?.({ step: "register", status: "running", detail })
      );
      registerSenderTxHash = txRegSender.hash;
    }

    if (!recipientRegistered) {
      if (!recipientKeypair || recipientKeypair.publicKey() !== recipientAddress) {
        throw new Error(
          "Recipient address is not registered on PayrollToken. Click 'Generate Ephemeral Contractor Address' (auto-registers) or paste an already-registered Testnet address."
        );
      }
      const recipientSigner: InteractiveSigner = {
        kind: "sandbox",
        address: recipientAddress,
        keypair: recipientKeypair,
      };
      const txRegRecip = await submitContractCall(
        recipientSigner,
        payrollTokenId,
        "register",
        [
          new Address(recipientAddress).toScVal(),
          nativeToScVal(0, { type: "u32" }),
          xdr.ScVal.scvBytes(regDataBuf),
        ],
        (detail) => onStep?.({ step: "register", status: "running", detail })
      );
      registerRecipientTxHash = txRegRecip.hash;
    }

    const regSummary =
      !registerSenderTxHash && !registerRecipientTxHash
        ? "Sender & recipient already registered on PayrollToken"
        : `Registered ${[
            registerSenderTxHash ? "sender" : null,
            registerRecipientTxHash ? "recipient" : null,
          ]
            .filter(Boolean)
            .join(" & ")} on PayrollToken`;
    onStep?.({ step: "register", status: "done", detail: regSummary });

    // Step 2: Deposit + merge into sender's confidential balance
    onStep?.({
      step: "fund",
      status: "running",
      detail: `Depositing ${amountUnits.toLocaleString("en-US")} units into sender's confidential balance…`,
    });
    const txDeposit = await submitContractCall(
      sender,
      payrollTokenId,
      "deposit",
      [
        new Address(sender.address).toScVal(),
        new Address(sender.address).toScVal(),
        nativeToScVal(BigInt(amountUnits), { type: "i128" }),
      ],
      (detail) => onStep?.({ step: "fund", status: "running", detail })
    );
    const txMerge = await submitContractCall(
      sender,
      payrollTokenId,
      "merge",
      [new Address(sender.address).toScVal()],
      (detail) => onStep?.({ step: "fund", status: "running", detail })
    );
    onStep?.({
      step: "fund",
      status: "done",
      detail: `Deposited & merged ${amountUnits.toLocaleString("en-US")} units (ledger #${txMerge.ledger})`,
    });

    // Step 3: Compute genuine Grumpkin Pedersen commitment & execute confidential_transfer
    onStep?.({
      step: "transfer",
      status: "running",
      detail: "Computing Grumpkin Pedersen commitment C = v·G + r·H…",
    });
    const { commitmentHex64, commitmentBytes64 } = computeGrumpkinPedersenCommitment(
      BigInt(amountUnits)
    );
    const transferDataBuf = encodeTransferDataXdr(commitmentBytes64);

    const txTransfer = await submitContractCall(
      sender,
      payrollTokenId,
      "confidential_transfer",
      [
        new Address(sender.address).toScVal(),
        new Address(recipientAddress).toScVal(),
        xdr.ScVal.scvBytes(transferDataBuf),
      ],
      (detail) => onStep?.({ step: "transfer", status: "running", detail })
    );
    onStep?.({
      step: "transfer",
      status: "done",
      detail: `confidential_transfer confirmed at ledger #${txTransfer.ledger}`,
    });

    // Step 4: Live RPC verification of new period count + anchored commitment
    onStep?.({
      step: "verify",
      status: "running",
      detail: "Querying PayrollToken::get_employee_period_count & get_receipt…",
    });

    let afterPeriodCount = beforePeriodCount;
    for (let attempt = 0; attempt < 8; attempt++) {
      afterPeriodCount = await fetchEmployeePeriodCount(recipientAddress);
      if (afterPeriodCount > beforePeriodCount) break;
      await new Promise((r) => setTimeout(r, 1200));
    }

    if (afterPeriodCount <= beforePeriodCount) {
      throw new Error(
        `Fail-closed verification failed: recipient period count stayed at ${afterPeriodCount} after confidential_transfer.`
      );
    }

    const newPeriodId = afterPeriodCount;
    const onChainReceipt = await fetchPayrollReceipt(recipientAddress, newPeriodId);
    if (!onChainReceipt || !onChainReceipt.commitmentHex64) {
      throw new Error(
        `Fail-closed verification failed: PayrollToken::get_receipt(${recipientAddress}, ${newPeriodId}) returned empty.`
      );
    }

    if (onChainReceipt.commitmentHex64.toLowerCase() !== commitmentHex64.toLowerCase()) {
      throw new Error(
        `Fail-closed commitment mismatch: expected ${commitmentHex64.slice(0, 16)}…, got ${onChainReceipt.commitmentHex64.slice(0, 16)}…`
      );
    }

    onStep?.({
      step: "verify",
      status: "done",
      detail: `Verified receipt #${newPeriodId} (${beforePeriodCount} → ${afterPeriodCount}) on Testnet RPC`,
    });

    return {
      sender: sender.address,
      recipient: recipientAddress,
      amountUnits,
      beforePeriodCount,
      afterPeriodCount,
      newPeriodId,
      commitmentHex64: onChainReceipt.commitmentHex64,
      transferTxHash: txTransfer.hash,
      transferLedger: txTransfer.ledger,
      depositTxHash: txDeposit.hash,
      mergeTxHash: txMerge.hash,
      registerSenderTxHash,
      registerRecipientTxHash,
      verifiedAtUtc: new Date().toISOString(),
    };
  } catch (err) {
    throw err;
  }
}
