import { NextRequest, NextResponse } from "next/server";
import {
  DEMO_CONTRACTOR_ADDRESS,
  DEMO_PERSONA,
  RPC_URL,
  VEILPAY_CONTRACTS,
} from "@/lib/config";
import { simulatePolicyCanExecute } from "@/lib/soroban";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/policy-check?recipient=<G...>&amount=<int>
 * Fail-closed live Stellar Testnet RPC pre-flight check against PayrollPolicy::can_execute.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const recipient = (
    searchParams.get("recipient") || DEMO_CONTRACTOR_ADDRESS
  ).trim();
  const amountRaw = (searchParams.get("amount") || "2400").trim();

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

  let amountBig: bigint;
  try {
    amountBig = BigInt(amountRaw);
  } catch {
    return NextResponse.json(
      {
        status: "failed",
        ok: false,
        error: "Invalid integer `amount` parameter.",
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
}
