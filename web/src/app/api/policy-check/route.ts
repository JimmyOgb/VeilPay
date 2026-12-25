import { NextRequest, NextResponse } from "next/server";
import { StrKey } from "@stellar/stellar-sdk";
import {
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  RPC_URL,
  VEILPAY_CONTRACTS,
} from "@/lib/config";
import { simulatePolicyCanExecute } from "@/lib/soroban";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_I128 = (1n << 127n) - 1n;

function isValidStellarAddress(value: string): boolean {
  return (
    StrKey.isValidEd25519PublicKey(value) || StrKey.isValidContract(value)
  );
}

/**
 * GET /api/policy-check?recipient=<G...>&amount=<int>
 * Fail-closed live Stellar Testnet RPC pre-flight check against PayrollPolicy::can_execute.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const recipientParam = searchParams.get("recipient");
    const amountParam = searchParams.get("amount");

    const recipient = (
      recipientParam !== null ? recipientParam : DEMO_CONTRACTOR_ADDRESS
    ).trim();
    const amountRaw = (amountParam !== null ? amountParam : "2400").trim();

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

    if (!/^\d+$/.test(amountRaw)) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          error:
            "Invalid `amount` parameter: must be a non-negative integer string.",
        },
        { status: 400 }
      );
    }

    const amountBig = BigInt(amountRaw);
    if (amountBig > MAX_I128) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          error: "Invalid `amount` parameter: exceeds signed 128-bit integer maximum.",
        },
        { status: 400 }
      );
    }

    const sim = await simulatePolicyCanExecute(recipient, amountBig);

    if (!sim.ok) {
      return NextResponse.json(
        {
          status: "failed",
          ok: false,
          network: "testnet",
          rpc_url: RPC_URL,
          contract_id: VEILPAY_CONTRACTS.payrollPolicy,
          smart_account: VEILPAY_CONTRACTS.employerSmartAccount,
          context_rule_id: DEMO_PERSONA.policyRuleId,
          recipient,
          amount: amountBig.toString(),
          error: sim.rawOutput,
          latency_ms: sim.latencyMs,
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: sim.allowed ? "verified" : "failed",
      live: true,
      ok: true,
      allowed: sim.allowed,
      network: "testnet",
      rpc_url: RPC_URL,
      contract_id: VEILPAY_CONTRACTS.payrollPolicy,
      smart_account: VEILPAY_CONTRACTS.employerSmartAccount,
      context_rule_id: DEMO_PERSONA.policyRuleId,
      recipient,
      amount: amountBig.toString(),
      latest_ledger: sim.latestLedger ?? null,
      raw_output: sim.rawOutput,
      latency_ms: sim.latencyMs,
    });
  } catch (err) {
    return NextResponse.json(
      {
        status: "failed",
        ok: false,
        network: "testnet",
        rpc_url: RPC_URL,
        error: err instanceof Error ? err.message : String(err),
      },
      { status: 502 }
    );
  }
}
