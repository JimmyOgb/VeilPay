import deploymentsData from "@/data/testnet.json";
import evidenceData from "@/data/phase1-testnet-e2e.json";
import fixtureData from "@/data/phase1-proof-fixture.json";
import {
  STELLAR_TESTNET_PASSPHRASE,
  STELLAR_TESTNET_RPC_URL,
  VEILPAY_CONTRACTS,
} from "./contracts";

export const TESTNET_CONFIG = deploymentsData;
export const PHASE1_EVIDENCE = evidenceData;
export const PHASE1_PROOF_FIXTURE = fixtureData;
export { VEILPAY_CONTRACTS };

export const NETWORK_PASSPHRASE = STELLAR_TESTNET_PASSPHRASE;
export const RPC_URL =
  process.env.NEXT_PUBLIC_STELLAR_RPC_URL ||
  TESTNET_CONFIG.rpc_url ||
  STELLAR_TESTNET_RPC_URL;

// Testnet participant accounts from Phase 1 live E2E run
export const DEMO_EMPLOYER_ADDRESS =
  "GBJRYBM6AV7CQCCWJTU5T3ZUYDUS5ZSQTPLUHMD5M3BM45ENR7C3IX6X";
export const DEMO_CONTRACTOR_ADDRESS =
  "GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S";
export const DEMO_ATTACKER_ADDRESS =
  "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";
// Ephemeral wash-test account holding 3 self-transfer receipts on PayrollToken (triggers #3605)
export const DEMO_WASH_ADDRESS =
  "GCTYVOQJZYNBLIKWDZO444Y6QAR7R6RIMXMZGCJK3TMEGVULUMMCFIPH";
// Live IncomeVerifier v2 verification tx for Adaeze Okonkwo (threshold >= 6,000, employer_verified: true)
export const PHASE9_INCOME_VERIFIER_V2_VERIFY_TX =
  "6388b66e3ccb91e22bedbcfdad6af6c160e60deb6192dab3ec6706c05bfbc37a";

export const DEMO_PERSONA = {
  contractorName: "Adaeze Okonkwo",
  contractorRole: "Senior Protocol Engineer",
  contractorLocation: "Lagos, Nigeria (Remote)",
  employerName: "Meridian Labs Global",
  policyRuleId: 1,
  amounts: PHASE1_PROOF_FIXTURE.amounts as number[],
  blindings: PHASE1_PROOF_FIXTURE.blindings as string[],
  defaultThreshold: PHASE1_PROOF_FIXTURE.threshold as number,
};

// Exact unit scaling constants so Stellar Expert and UI labels match 1:1
export const STROOPS_PER_XLM = 10_000_000;

export function formatStroopsToXlm(stroops: string | number | bigint): string {
  const val = BigInt(stroops);
  const whole = val / BigInt(STROOPS_PER_XLM);
  const frac = val % BigInt(STROOPS_PER_XLM);
  const fracStr = frac.toString().padStart(7, "0").slice(0, 4);
  return `${whole.toLocaleString("en-US")}.${fracStr} XLM`;
}

export function formatRawStroops(stroops: string | number | bigint): string {
  return `${BigInt(stroops).toLocaleString("en-US")} stroops`;
}

export function shortAddress(addr: string, head = 6, tail = 6): string {
  if (!addr || addr.length <= head + tail + 3) return addr;
  return `${addr.slice(0, head)}…${addr.slice(-tail)}`;
}

export function explorerContractUrl(contractId: string): string {
  return `https://stellar.expert/explorer/testnet/contract/${contractId}`;
}

export function explorerTxUrl(txHash: string): string {
  return `https://stellar.expert/explorer/testnet/tx/${txHash}`;
}

export function explorerAccountUrl(accountId: string): string {
  return `https://stellar.expert/explorer/testnet/account/${accountId}`;
}

export function formatUtcTime(isoString: string): string {
  const m = isoString.match(/T(\d{2}:\d{2}:\d{2})/);
  return m ? `${m[1]} UTC` : isoString;
}
