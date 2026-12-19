/**
 * Typed, ground-truth VeilPay metrics imported directly from committed repo artifacts:
 * - deployments/testnet.json
 * - evidence/phase1-testnet-e2e.json
 * - evidence/phase3-audit-live-tx.json
 * - evidence/phase4-audit-closure.json
 */
import testnetDeployment from "../../../deployments/testnet.json";
import phase1Evidence from "../../../evidence/phase1-testnet-e2e.json";
import phase3Audit from "../../../evidence/phase3-audit-live-tx.json";
import phase4Closure from "../../../evidence/phase4-audit-closure.json";

export const VEILPAY_METRICS = {
  urls: {
    liveApp: "https://veilpay-dusky.vercel.app",
    verifier: "https://veilpay-dusky.vercel.app/proof",
    console: "https://veilpay-dusky.vercel.app/app",
    tutorial: "https://veilpay-dusky.vercel.app/tutorial",
    github: "https://github.com/JimmyOgb/VeilPay",
    rpc: testnetDeployment.rpc_url,
  },
  contracts: {
    treasuryVault: testnetDeployment.contracts.treasury_vault,
    payrollToken: testnetDeployment.contracts.payroll_token,
    payrollPolicy: testnetDeployment.contracts.payroll_policy,
    incomeVerifier: testnetDeployment.contracts.income_verifier,
    employerSmartAccount: testnetDeployment.oz_v08_support.employer_smart_account,
    ozAuditor: testnetDeployment.oz_v08_support.oz_auditor,
    ozVerifier: testnetDeployment.oz_v08_support.oz_verifier,
    blendV2Pool: testnetDeployment.blend_v2_pool,
    xlmSac: testnetDeployment.underlying_asset,
  },
  transactions: {
    depositFloat: phase1Evidence.transactions.step1_deposit_float,
    deployBlendV2: phase1Evidence.transactions.step1_deploy_blend_v2,
    installPolicyRule1: phase1Evidence.transactions.step2_install_policy,
    installPolicyRule2: phase3Audit.transactions.install_xlm_payroll_rule.tx_hash,
    smartAccountRule2Enforce:
      phase3Audit.transactions.delegated_enforce_transfer_2400.tx_hash,
    smartAccountRule2Ledger:
      phase3Audit.transactions.delegated_enforce_transfer_2400.ledger,
    smartAccountRule1Confidential:
      phase4Closure.steps.confidential_transfer_rule1.hash,
    smartAccountRule1Ledger:
      phase4Closure.steps.confidential_transfer_rule1.ledger,
    payrollPeriod1: phase1Evidence.transactions.step3_payroll_period_1,
    payrollPeriod2: phase1Evidence.transactions.step3_payroll_period_2,
    payrollPeriod3: phase1Evidence.transactions.step3_payroll_period_3,
    verifyIncomeZk: phase1Evidence.transactions.step5_verify_income_zk,
  },
  telemetry: {
    depositedXlm: "500.0000 XLM",
    depositedStroops: "5,000,000,000 stroops",
    blendSuppliedXlm: "200.0000 XLM",
    blendRedeemableXlm: "200.1137619 XLM",
    blendAccruedYieldXlm: "+0.1137619 XLM",
    anchoredReceipts: 4,
    zkVerifiedLedger: 6332358,
    proofBytes: 14592,
    vkBytes: 1760,
    proverRuntimeMs: 6589,
    rustTestsPassed: 15,
    rule2CachedSpend: Number(
      phase3Audit.live_policy_state_after_enforce.cached_cycle_spend
    ),
    rule2RemainingBudget: Number(
      phase3Audit.live_policy_state_after_enforce.remaining_cycle_budget
    ),
    contractorName: "Adaeze Okonkwo",
    contractorRole: "Senior Protocol Engineer · Lagos (Remote)",
    contractorAddress: phase3Audit.allowlisted_contractor,
    privateAmounts: [2400, 2400, 2600] as const,
    privateTotal: 7400,
    provenThreshold: 6000,
    policyCap: 10000,
    adversarialErrorCode: "Error(Contract, #3604)",
  },
} as const;

export function shortHash(value: string, head = 8, tail = 6): string {
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}
