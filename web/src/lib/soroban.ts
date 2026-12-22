import {
  Account,
  Address,
  Contract,
  TransactionBuilder,
  nativeToScVal,
  scValToNative,
  xdr,
} from "@stellar/stellar-sdk";
import { Server as RpcServer, Api as RpcApi } from "@stellar/stellar-sdk/rpc";
import {
  DEMO_ATTACKER_ADDRESS,
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_EMPLOYER_ADDRESS,
  DEMO_PERSONA,
  DEMO_WASH_ADDRESS,
  NETWORK_PASSPHRASE,
  PHASE1_PROOF_FIXTURE,
  RPC_URL,
  TESTNET_CONFIG,
} from "./config";

const READONLY_SOURCE = DEMO_EMPLOYER_ADDRESS;

function getRpc(): RpcServer {
  return new RpcServer(RPC_URL);
}

export async function simulateReadOnly<T>(
  contractId: string,
  method: string,
  args: xdr.ScVal[] = [],
  sourceAddress = READONLY_SOURCE
): Promise<{
  ok: boolean;
  value?: T;
  error?: string;
  latestLedger?: number;
  latencyMs: number;
}> {
  const started = performance.now();
  try {
    const server = getRpc();
    const contract = new Contract(contractId);
    const dummyAccount = new Account(sourceAddress, "0");
    const tx = new TransactionBuilder(dummyAccount, {
      fee: "100",
      networkPassphrase: NETWORK_PASSPHRASE,
    })
      .addOperation(contract.call(method, ...args))
      .setTimeout(30)
      .build();

    const sim = await server.simulateTransaction(tx);
    const latencyMs = Math.round(performance.now() - started);

    if (RpcApi.isSimulationError(sim)) {
      return {
        ok: false,
        error: sim.error,
        latestLedger: sim.latestLedger,
        latencyMs,
      };
    }

    if (RpcApi.isSimulationSuccess(sim) && sim.result) {
      const value = scValToNative(sim.result.retval) as T;
      return {
        ok: true,
        value,
        latestLedger: sim.latestLedger,
        latencyMs,
      };
    }

    return {
      ok: false,
      error: "Simulation returned no retval",
      latestLedger: sim.latestLedger,
      latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      latencyMs: Math.round(performance.now() - started),
    };
  }
}

export interface VaultTelemetry {
  totalDeposited: string;
  idleBalance: string;
  deployedPrincipal: string;
  realizedYield: string;
  yieldPool: string | null;
  yieldAdapterLabel: string;
  admin: string;
  latestLedger: number;
}

export interface PolicyState {
  maxCycleSpend: string;
  cycleLedgers: number;
  allowedRecipients: string[];
  cachedCycleSpend: string;
  remainingBudget: string;
  historyCount: number;
}

export interface OnChainReceipt {
  employer: string;
  employee: string;
  periodId: number;
  commitmentHex64: string;
  ledgerSequence: number;
}

export interface OnChainAttestation {
  recipient: string;
  employer: string;
  employerVerified: boolean;
  employerLabel: string | null;
  threshold: string;
  periods: number[];
  latestReceiptLedger: number;
  verifiedAtLedger: number;
}

export interface BlendPositionTelemetry {
  poolId: string;
  reserveIndex: number;
  bTokens: string;
  bRate: string;
  suppliedPrincipalStroops: string;
  currentRedeemableStroops: string;
  accruedYieldStroops: string;
  utilizationPct: number;
}

export interface LiveSystemSnapshot {
  fetchedAtUtc: string;
  latestLedger: number;
  vault: VaultTelemetry;
  blendPosition: BlendPositionTelemetry | null;
  policy: PolicyState | null;
  employeePeriodCount: number | null;
  receipts: OnChainReceipt[];
  attestation: OnChainAttestation | null;
  vkLen: number;
  proofBytesLen: number;
}

export type AdversarialKey =
  | "allowed"
  | "overcap"
  | "attacker"
  | "inflated"
  | "wash";

export interface AdversarialCheckState {
  status: "idle" | "running" | "done" | "rpc-error";
  passedExpectation?: boolean;
  isRejection?: boolean;
  rawOutput?: string;
  latestLedger?: number;
  latencyMs?: number;
  errorCode?: string;
}

export type AdversarialMatrixSnapshot = Record<
  AdversarialKey,
  AdversarialCheckState
>;

function bytesToHex(input: unknown): string {
  if (input instanceof Uint8Array) {
    return Array.from(input)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(input)) {
    return input.toString("hex");
  }
  if (typeof input === "string") {
    return input;
  }
  return "";
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length % 2 !== 0) {
    throw new Error("Invalid hex string length");
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export async function fetchLiveSystemSnapshot(
  employeeAddress = DEMO_CONTRACTOR_ADDRESS,
  attestationThreshold = DEMO_PERSONA.defaultThreshold
): Promise<LiveSystemSnapshot> {
  const { treasury_vault, payroll_token, payroll_policy, income_verifier } =
    TESTNET_CONFIG.contracts;
  const smartAccount = TESTNET_CONFIG.oz_v08_support.employer_smart_account;

  const [
    totalDepRes,
    idleRes,
    deployedRes,
    realizedRes,
    poolRes,
    adapterRes,
    adminRes,
    policyRes,
    remainingRes,
    periodCountRes,
    attestationRes,
    vkLenRes,
    blendReserveRes,
    blendPosRes,
  ] = await Promise.all([
    simulateReadOnly<bigint>(treasury_vault, "total_deposited"),
    simulateReadOnly<bigint>(treasury_vault, "idle_balance"),
    simulateReadOnly<bigint>(treasury_vault, "deployed_principal"),
    simulateReadOnly<bigint>(treasury_vault, "realized_yield"),
    simulateReadOnly<string | null>(treasury_vault, "yield_pool"),
    simulateReadOnly<string>(treasury_vault, "yield_adapter_label"),
    simulateReadOnly<string>(treasury_vault, "admin"),
    simulateReadOnly<{
      max_cycle_spend: bigint;
      cycle_ledgers: number;
      allowed_recipients: string[];
      spending_history: Array<{ amount: bigint; ledger_sequence: number }>;
      cached_cycle_spend: bigint;
    }>(payroll_policy, "get_policy", [
      new Address(smartAccount).toScVal(),
      nativeToScVal(DEMO_PERSONA.policyRuleId, { type: "u32" }),
    ]),
    simulateReadOnly<bigint>(payroll_policy, "get_remaining_cycle_budget", [
      new Address(smartAccount).toScVal(),
      nativeToScVal(DEMO_PERSONA.policyRuleId, { type: "u32" }),
    ]),
    simulateReadOnly<number>(payroll_token, "get_employee_period_count", [
      new Address(employeeAddress).toScVal(),
    ]),
    simulateReadOnly<{
      recipient: string;
      employer: string;
      employer_verified: boolean;
      threshold: bigint;
      periods: number[];
      latest_receipt_ledger: number;
      verified_at_ledger: number;
    } | null>(income_verifier, "get_attestation", [
      new Address(employeeAddress).toScVal(),
      nativeToScVal(BigInt(attestationThreshold), { type: "u64" }),
    ]),
    simulateReadOnly<number>(income_verifier, "vk_len"),
    simulateReadOnly<{
      config?: { index?: number };
      data?: { b_rate?: bigint; b_supply?: bigint; d_supply?: bigint };
    }>(TESTNET_CONFIG.blend_v2_pool, "get_reserve", [
      new Address(TESTNET_CONFIG.underlying_asset).toScVal(),
    ]),
    simulateReadOnly<{
      supply?: Record<string, bigint>;
    }>(TESTNET_CONFIG.blend_v2_pool, "get_positions", [
      new Address(treasury_vault).toScVal(),
    ]),
  ]);

  if (!totalDepRes.ok || !idleRes.ok || !deployedRes.ok) {
    throw new Error(
      `Testnet RPC read failed for TreasuryVault: ${
        totalDepRes.error || idleRes.error || deployedRes.error
      }`
    );
  }

  const periodCount: number | null =
    periodCountRes.ok && typeof periodCountRes.value === "number"
      ? periodCountRes.value
      : null;

  const receiptCalls = [];
  const cap = periodCount !== null ? Math.min(periodCount, 10) : 0;
  for (let p = 1; p <= cap; p++) {
    receiptCalls.push(
      simulateReadOnly<{
        employer: string;
        employee: string;
        period_id: number;
        commitment_point: Uint8Array;
        ledger_sequence: number;
      } | null>(payroll_token, "get_receipt", [
        new Address(employeeAddress).toScVal(),
        nativeToScVal(p, { type: "u32" }),
      ])
    );
  }
  const receiptResults = await Promise.all(receiptCalls);
  const receipts: OnChainReceipt[] = [];
  for (const r of receiptResults) {
    if (r.ok && r.value) {
      receipts.push({
        employer: r.value.employer,
        employee: r.value.employee,
        periodId: Number(r.value.period_id),
        commitmentHex64: bytesToHex(r.value.commitment_point),
        ledgerSequence: Number(r.value.ledger_sequence),
      });
    }
  }

  const latestLedger =
    totalDepRes.latestLedger ||
    periodCountRes.latestLedger ||
    attestationRes.latestLedger ||
    0;

  const policyRaw = policyRes.ok ? policyRes.value : undefined;
  const policy: PolicyState | null =
    policyRaw && remainingRes.ok && remainingRes.value !== undefined
      ? {
          maxCycleSpend: policyRaw.max_cycle_spend.toString(),
          cycleLedgers: Number(policyRaw.cycle_ledgers),
          allowedRecipients: policyRaw.allowed_recipients,
          cachedCycleSpend: policyRaw.cached_cycle_spend.toString(),
          remainingBudget: remainingRes.value.toString(),
          historyCount: policyRaw.spending_history.length,
        }
      : null;
  const deployedPrincipalBig = deployedRes.value ?? 0n;

  let blendPosition: BlendPositionTelemetry | null = null;
  if (blendReserveRes.ok && blendReserveRes.value && blendPosRes.ok && blendPosRes.value) {
    const reserveIdx = Number(blendReserveRes.value.config?.index ?? 0);
    const bRate = BigInt(blendReserveRes.value.data?.b_rate ?? 0n);
    const bSupply = BigInt(blendReserveRes.value.data?.b_supply ?? 0n);
    const dSupply = BigInt(blendReserveRes.value.data?.d_supply ?? 0n);
    const supplyMap = blendPosRes.value.supply ?? {};
    const bTokens = BigInt(
      supplyMap[String(reserveIdx)] ?? (supplyMap as Record<number, bigint>)[reserveIdx] ?? 0n
    );
    const BLEND_RATE_SCALE = 1_000_000_000_000n;
    const redeemable = bRate > 0n ? (bTokens * bRate) / BLEND_RATE_SCALE : deployedPrincipalBig;
    const accrued = redeemable > deployedPrincipalBig ? redeemable - deployedPrincipalBig : 0n;
    const utilPct =
      bSupply > 0n ? Math.round((Number(dSupply) / Number(bSupply)) * 1000) / 10 : 0;

    blendPosition = {
      poolId: TESTNET_CONFIG.blend_v2_pool,
      reserveIndex: reserveIdx,
      bTokens: bTokens.toString(),
      bRate: bRate.toString(),
      suppliedPrincipalStroops: deployedPrincipalBig.toString(),
      currentRedeemableStroops: redeemable.toString(),
      accruedYieldStroops: accrued.toString(),
      utilizationPct: utilPct,
    };
  }

  let employerLabel: string | null = null;
  if (attestationRes.ok && attestationRes.value?.employer) {
    const labelRes = await simulateReadOnly<string | null>(
      income_verifier,
      "get_employer_label",
      [new Address(attestationRes.value.employer).toScVal()]
    );
    if (labelRes.ok && typeof labelRes.value === "string") {
      employerLabel = labelRes.value;
    }
  }

  return {
    fetchedAtUtc: new Date().toISOString(),
    latestLedger,
    vault: {
      totalDeposited: (totalDepRes.value ?? 0n).toString(),
      idleBalance: (idleRes.value ?? 0n).toString(),
      deployedPrincipal: deployedPrincipalBig.toString(),
      realizedYield: (realizedRes.value ?? 0n).toString(),
      yieldPool: poolRes.ok ? (poolRes.value ?? null) : null,
      yieldAdapterLabel: adapterRes.ok ? String(adapterRes.value ?? "") : "blend_v2",
      admin: adminRes.ok ? String(adminRes.value ?? "") : "",
      latestLedger,
    },
    blendPosition,
    policy,
    employeePeriodCount: periodCount,
    receipts,
    attestation:
      attestationRes.ok && attestationRes.value
        ? {
            recipient: attestationRes.value.recipient,
            employer: attestationRes.value.employer,
            employerVerified: Boolean(attestationRes.value.employer_verified),
            employerLabel,
            threshold: attestationRes.value.threshold.toString(),
            periods: attestationRes.value.periods.map(Number),
            latestReceiptLedger: Number(attestationRes.value.latest_receipt_ledger),
            verifiedAtLedger: Number(attestationRes.value.verified_at_ledger),
          }
        : null,
    vkLen: vkLenRes.ok && typeof vkLenRes.value === "number" ? vkLenRes.value : 0,
    proofBytesLen: Math.floor(PHASE1_PROOF_FIXTURE.proof_hex.trim().length / 2),
  };
}

export async function simulatePolicyCanExecute(
  recipient: string,
  amount: number | bigint
): Promise<{
  ok: boolean;
  allowed: boolean;
  rawOutput: string;
  latestLedger?: number;
  latencyMs: number;
}> {
  const res = await simulateReadOnly<boolean>(
    TESTNET_CONFIG.contracts.payroll_policy,
    "can_execute",
    [
      new Address(TESTNET_CONFIG.oz_v08_support.employer_smart_account).toScVal(),
      nativeToScVal(DEMO_PERSONA.policyRuleId, { type: "u32" }),
      new Address(recipient).toScVal(),
      nativeToScVal(BigInt(amount), { type: "i128" }),
    ]
  );

  if (!res.ok) {
    return {
      ok: false,
      allowed: false,
      rawOutput: res.error || "Simulation error",
      latestLedger: res.latestLedger,
      latencyMs: res.latencyMs,
    };
  }

  return {
    ok: true,
    allowed: Boolean(res.value),
    rawOutput: `PayrollPolicy::can_execute -> ${String(res.value)} (ledger #${res.latestLedger ?? "?"})`,
    latestLedger: res.latestLedger,
    latencyMs: res.latencyMs,
  };
}

export async function simulateIncomeProofVerification(params: {
  recipient: string;
  periodIds: number[];
  threshold: number;
  proofHex: string;
}): Promise<{
  ok: boolean;
  verified: boolean;
  rawOutput: string;
  errorCode?: string;
  latestLedger?: number;
  latencyMs: number;
}> {
  const proofBytes = hexToBytes(params.proofHex.trim());
  const res = await simulateReadOnly<boolean>(
    TESTNET_CONFIG.contracts.income_verifier,
    "verify_income_proof",
    [
      new Address(params.recipient).toScVal(),
      nativeToScVal(params.periodIds, { type: "u32" }),
      nativeToScVal(BigInt(params.threshold), { type: "u64" }),
      xdr.ScVal.scvBytes(Buffer.from(proofBytes)),
    ],
    params.recipient
  );

  if (!res.ok) {
    const errText = res.error || "Verification rejected by contract";
    const match = errText.match(/Error\(Contract,\s*#(\d+)\)/);
    return {
      ok: false,
      verified: false,
      rawOutput: errText,
      errorCode: match ? `#${match[1]}` : undefined,
      latestLedger: res.latestLedger,
      latencyMs: res.latencyMs,
    };
  }

  return {
    ok: true,
    verified: Boolean(res.value),
    rawOutput: `IncomeVerifier::verify_income_proof -> ${String(res.value)} (BN254 UltraHonk PASSED at ledger #${res.latestLedger ?? "?"})`,
    latestLedger: res.latestLedger,
    latencyMs: res.latencyMs,
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function fetchLiveAdversarialMatrix(
  timeoutMs = 12000
): Promise<AdversarialMatrixSnapshot> {
  const runAllowed = async (): Promise<AdversarialCheckState> => {
    try {
      const res = await withTimeout(
        simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 2400),
        timeoutMs,
        "PayrollPolicy::can_execute(2400)"
      );
      if (!res.ok) {
        return {
          status: "rpc-error",
          passedExpectation: false,
          isRejection: false,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
        };
      }
      return {
        status: "done",
        passedExpectation: res.allowed === true,
        isRejection: false,
        rawOutput: res.rawOutput,
        latestLedger: res.latestLedger,
        latencyMs: res.latencyMs,
      };
    } catch (err) {
      return {
        status: "rpc-error",
        passedExpectation: false,
        isRejection: false,
        rawOutput: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const runOvercap = async (): Promise<AdversarialCheckState> => {
    try {
      const res = await withTimeout(
        simulatePolicyCanExecute(DEMO_CONTRACTOR_ADDRESS, 50000),
        timeoutMs,
        "PayrollPolicy::can_execute(50000)"
      );
      if (!res.ok) {
        return {
          status: "rpc-error",
          passedExpectation: false,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
        };
      }
      return {
        status: "done",
        passedExpectation: res.allowed === false,
        isRejection: true,
        rawOutput: res.rawOutput,
        latestLedger: res.latestLedger,
        latencyMs: res.latencyMs,
      };
    } catch (err) {
      return {
        status: "rpc-error",
        passedExpectation: false,
        isRejection: true,
        rawOutput: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const runAttacker = async (): Promise<AdversarialCheckState> => {
    try {
      const res = await withTimeout(
        simulatePolicyCanExecute(DEMO_ATTACKER_ADDRESS, 100),
        timeoutMs,
        "PayrollPolicy::can_execute(attacker)"
      );
      if (!res.ok) {
        return {
          status: "rpc-error",
          passedExpectation: false,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
        };
      }
      return {
        status: "done",
        passedExpectation: res.allowed === false,
        isRejection: true,
        rawOutput: res.rawOutput,
        latestLedger: res.latestLedger,
        latencyMs: res.latencyMs,
      };
    } catch (err) {
      return {
        status: "rpc-error",
        passedExpectation: false,
        isRejection: true,
        rawOutput: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const runInflated = async (): Promise<AdversarialCheckState> => {
    try {
      const res = await withTimeout(
        simulateIncomeProofVerification({
          recipient: DEMO_CONTRACTOR_ADDRESS,
          periodIds: [1, 2, 3],
          threshold: 8000,
          proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
        }),
        timeoutMs,
        "IncomeVerifier::verify_income_proof(8000)"
      );
      if (!res.ok && res.errorCode === "#3604") {
        return {
          status: "done",
          passedExpectation: true,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
          errorCode: res.errorCode,
        };
      }
      if (!res.ok && !res.errorCode) {
        return {
          status: "rpc-error",
          passedExpectation: false,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
        };
      }
      return {
        status: "done",
        passedExpectation: false,
        isRejection: true,
        rawOutput: res.rawOutput,
        latestLedger: res.latestLedger,
        latencyMs: res.latencyMs,
        errorCode: res.errorCode,
      };
    } catch (err) {
      return {
        status: "rpc-error",
        passedExpectation: false,
        isRejection: true,
        rawOutput: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const runWash = async (): Promise<AdversarialCheckState> => {
    try {
      const res = await withTimeout(
        simulateIncomeProofVerification({
          recipient: DEMO_WASH_ADDRESS,
          periodIds: [1, 2, 3],
          threshold: 6000,
          proofHex: PHASE1_PROOF_FIXTURE.proof_hex,
        }),
        timeoutMs,
        "IncomeVerifier::verify_income_proof(wash-self-transfer)"
      );
      if (!res.ok && (res.errorCode === "#3605" || res.errorCode === "#3607")) {
        return {
          status: "done",
          passedExpectation: true,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
          errorCode: res.errorCode,
        };
      }
      if (!res.ok && !res.errorCode) {
        return {
          status: "rpc-error",
          passedExpectation: false,
          isRejection: true,
          rawOutput: res.rawOutput,
          latestLedger: res.latestLedger,
          latencyMs: res.latencyMs,
        };
      }
      return {
        status: "done",
        passedExpectation: false,
        isRejection: true,
        rawOutput: res.rawOutput,
        latestLedger: res.latestLedger,
        latencyMs: res.latencyMs,
        errorCode: res.errorCode,
      };
    } catch (err) {
      return {
        status: "rpc-error",
        passedExpectation: false,
        isRejection: true,
        rawOutput: err instanceof Error ? err.message : String(err),
      };
    }
  };

  const [allowed, overcap, attacker, inflated, wash] = await Promise.all([
    runAllowed(),
    runOvercap(),
    runAttacker(),
    runInflated(),
    runWash(),
  ]);

  return { allowed, overcap, attacker, inflated, wash };
}
