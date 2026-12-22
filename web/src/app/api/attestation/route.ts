import { NextRequest, NextResponse } from "next/server";
import {
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  PHASE9_INCOME_VERIFIER_V2_VERIFY_TX,
  RPC_URL,
  VEILPAY_CONTRACTS,
  explorerContractUrl,
  explorerTxUrl,
} from "@/lib/config";
import { fetchLiveSystemSnapshot } from "@/lib/soroban";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/attestation?recipient=<G...>&threshold=<u64>
 * Fail-closed live Stellar Testnet RPC read against IncomeVerifier::get_attestation
 * and PayrollToken::get_receipt.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const recipient = (
    searchParams.get("recipient") || DEMO_CONTRACTOR_ADDRESS
  ).trim();
  const thresholdRaw = (
    searchParams.get("threshold") || String(DEMO_PERSONA.defaultThreshold)
  ).trim();

  if (!/^G[A-Z2-7]{55}$/.test(recipient) && !/^C[A-Z2-7]{55}$/.test(recipient)) {
    return NextResponse.json(
      {
        status: "failed",
        ok: false,
        error: "Invalid Stellar address format for `recipient`.",
      },
      { status: 400 }
    );
  }

  const thresholdNum = Number(thresholdRaw);
  if (!Number.isInteger(thresholdNum) || thresholdNum < 0) {
    return NextResponse.json(
      {
        status: "failed",
        ok: false,
        error: "Invalid non-negative integer `threshold` parameter.",
      },
      { status: 400 }
    );
  }

  try {
    const snapshot = await fetchLiveSystemSnapshot(recipient, thresholdNum);
    const att = snapshot.attestation;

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
      threshold: thresholdNum,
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
            threshold: Number(att.threshold),
            periods: att.periods,
            latest_receipt_ledger: att.latestReceiptLedger,
            verified_at_ledger: att.verifiedAtLedger,
            verify_tx_url:
              recipient === DEMO_CONTRACTOR_ADDRESS &&
              thresholdNum === DEMO_PERSONA.defaultThreshold
                ? explorerTxUrl(PHASE9_INCOME_VERIFIER_V2_VERIFY_TX)
                : null,
            phase1_tx_url:
              recipient === DEMO_CONTRACTOR_ADDRESS &&
              thresholdNum === DEMO_PERSONA.defaultThreshold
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
