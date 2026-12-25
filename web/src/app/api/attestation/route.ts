import { NextRequest, NextResponse } from "next/server";
import { Address, StrKey, nativeToScVal } from "@stellar/stellar-sdk";
import {
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
  RPC_URL,
  VEILPAY_CONTRACTS,
  explorerContractUrl,
  explorerTxUrl,
} from "@/lib/config";
import {
  fetchLiveSystemSnapshot,
  simulateReadOnly,
  type OnChainAttestation,
} from "@/lib/soroban";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_U64 = (1n << 64n) - 1n;
const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

function isValidStellarAddress(value: string): boolean {
  return (
    StrKey.isValidEd25519PublicKey(value) || StrKey.isValidContract(value)
  );
}

/**
 * GET /api/attestation?recipient=<G...>&threshold=<u64>
 * Fail-closed live Stellar Testnet RPC read against IncomeVerifier::get_attestation
 * and PayrollToken::get_receipt.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const recipientParam = searchParams.get("recipient");
    const thresholdParam = searchParams.get("threshold");

    const recipient = (
      recipientParam !== null ? recipientParam : DEMO_CONTRACTOR_ADDRESS
    ).trim();
    const thresholdRaw = (
      thresholdParam !== null
        ? thresholdParam
        : String(DEMO_PERSONA.defaultThreshold)
    ).trim();

    if (!isValidStellarAddress(recipient)) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          error:
            "Invalid Stellar address (StrKey checksum failed) for `recipient`.",
        },
        { status: 400 }
      );
    }

    if (!/^\d+$/.test(thresholdRaw)) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          error:
            "Invalid `threshold` parameter: must be a non-negative integer string.",
        },
        { status: 400 }
      );
    }

    const thresholdBig = BigInt(thresholdRaw);
    if (thresholdBig > MAX_U64) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          error: "Invalid `threshold` parameter: exceeds unsigned 64-bit integer maximum.",
        },
        { status: 400 }
      );
    }

    const isSafeThreshold = thresholdBig <= MAX_SAFE_BIGINT;
    const snapshot = await fetchLiveSystemSnapshot(
      recipient,
      isSafeThreshold ? Number(thresholdBig) : 0
    );

    let att: OnChainAttestation | null = snapshot.attestation;
    if (!isSafeThreshold) {
      const attRes = await simulateReadOnly<{
        recipient: string;
        employer: string;
        employer_verified: boolean;
        threshold: bigint;
        periods: number[];
        latest_receipt_ledger: number;
        verified_at_ledger: number;
      } | null>(VEILPAY_CONTRACTS.incomeVerifier, "get_attestation", [
        new Address(recipient).toScVal(),
        nativeToScVal(thresholdBig, { type: "u64" }),
      ]);
      if (!attRes.ok) {
        throw new Error(
          attRes.error || "Live RPC read failed for IncomeVerifier::get_attestation"
        );
      }
      if (attRes.value) {
        let employerLabel: string | null = null;
        if (attRes.value.employer) {
          const labelRes = await simulateReadOnly<string | null>(
            VEILPAY_CONTRACTS.incomeVerifier,
            "get_employer_label",
            [new Address(attRes.value.employer).toScVal()]
          );
          if (labelRes.ok && typeof labelRes.value === "string") {
            employerLabel = labelRes.value;
          }
        }
        att = {
          recipient: attRes.value.recipient,
          employer: attRes.value.employer,
          employerVerified: Boolean(attRes.value.employer_verified),
          employerLabel,
          threshold: attRes.value.threshold.toString(),
          periods: attRes.value.periods.map(Number),
          latestReceiptLedger: Number(attRes.value.latest_receipt_ledger),
          verifiedAtLedger: Number(attRes.value.verified_at_ledger),
        };
      } else {
        att = null;
      }
    }

    const matchesDemoAttestation =
      recipient === DEMO_CONTRACTOR_ADDRESS &&
      thresholdBig === BigInt(DEMO_PERSONA.defaultThreshold);

    return NextResponse.json({
      status: att ? "verified" : "unverified",
      live: true,
      ok: true,
      network: "testnet",
      rpc_url: RPC_URL,
      latest_ledger: snapshot.latestLedger,
      income_verifier: VEILPAY_CONTRACTS.incomeVerifier,
      income_verifier_explorer: explorerContractUrl(
        VEILPAY_CONTRACTS.incomeVerifier
      ),
      payroll_token: VEILPAY_CONTRACTS.payrollToken,
      recipient,
      threshold: isSafeThreshold ? Number(thresholdBig) : thresholdBig.toString(),
      employee_period_count: snapshot.employeePeriodCount,
      anchored_commitments: snapshot.receipts.map((r) => ({
        period_id: r.periodId,
        ledger_sequence: r.ledgerSequence,
        commitment_hex64: r.commitmentHex64,
      })),
      attestation: att
        ? {
            recipient: att.recipient,
            employer: att.employer,
            employer_verified: att.employerVerified,
            employer_label: att.employerLabel,
            threshold:
              BigInt(att.threshold) <= MAX_SAFE_BIGINT
                ? Number(att.threshold)
                : att.threshold,
            periods: att.periods,
            latest_receipt_ledger: att.latestReceiptLedger,
            verified_at_ledger: att.verifiedAtLedger,
            verify_tx_url: matchesDemoAttestation
              ? explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX)
              : null,
            phase1_tx_url: matchesDemoAttestation
              ? explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX)
              : null,
          }
        : null,
      vk_bytes_len: snapshot.vkLen,
      fetched_at_utc: snapshot.fetchedAtUtc,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "failed",
        live: false,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
