/**
 * Zero-config Stellar Testnet contract registry for VeilPay.
 * All 9 deployed Testnet contract IDs and the default Soroban Testnet RPC URL
 * are baked in directly from deployments/testnet.json so `npm install && npm run dev`
 * works on a fresh clone with zero `.env` setup.
 */
export const STELLAR_TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
export const STELLAR_TESTNET_PASSPHRASE = "Test SDF Network ; September 2015";

export const VEILPAY_CONTRACTS = {
  // Core VeilPay Soroban contracts (4)
  treasuryVault: "CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD",
  payrollToken: "CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR",
  payrollPolicy: "CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF",
  incomeVerifier: "CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB",

  // OpenZeppelin stellar-contracts v0.8.0 support contracts (3)
  employerSmartAccount:
    "CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N",
  ozAuditor: "CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX",
  ozVerifier: "CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR",

  // External Stellar Testnet DeFi & Asset contracts (2)
  blendV2Pool: "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF",
  underlyingAssetXlmSac:
    "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC",
} as const;

export type VeilPayContractKey = keyof typeof VEILPAY_CONTRACTS;

export const DEPLOYED_CONTRACT_LIST = [
  {
    key: "treasuryVault" as const,
    name: "TreasuryVault",
    category: "Core",
    role: "SEP-41 treasury float + live Blend v2 yield adapter",
    id: VEILPAY_CONTRACTS.treasuryVault,
  },
  {
    key: "payrollToken" as const,
    name: "PayrollToken",
    category: "Core",
    role: "OZ v0.8.0 confidential token + immutable receipt hooks",
    id: VEILPAY_CONTRACTS.payrollToken,
  },
  {
    key: "payrollPolicy" as const,
    name: "PayrollPolicy",
    category: "Core",
    role: "OZ v0.8.0 allowlist (Rule #1 encrypted) & rolling 10k spend cap (Rule #2 plaintext)",
    id: VEILPAY_CONTRACTS.payrollPolicy,
  },
  {
    key: "incomeVerifier" as const,
    name: "IncomeVerifier v2",
    category: "Core",
    role: "BN254 UltraHonk Noir verifier + employer KYB registry & recency",
    id: VEILPAY_CONTRACTS.incomeVerifier,
  },
  {
    key: "employerSmartAccount" as const,
    name: "EmployerSmartAccount",
    category: "OZ v0.8.0",
    role: "Delegated employer smart account with Policy rules",
    id: VEILPAY_CONTRACTS.employerSmartAccount,
  },
  {
    key: "ozAuditor" as const,
    name: "OzAuditor",
    category: "OZ v0.8.0",
    role: "Confidential token compliance auditor key registry",
    id: VEILPAY_CONTRACTS.ozAuditor,
  },
  {
    key: "ozVerifier" as const,
    name: "OzVerifier",
    category: "OZ v0.8.0",
    role: "Confidential verifier (Withdraw VK locked on-chain; Transfer open on Testnet)",
    id: VEILPAY_CONTRACTS.ozVerifier,
  },
  {
    key: "blendV2Pool" as const,
    name: "Blend v2 Pool",
    category: "External DeFi",
    role: "Live Stellar Testnet Blend Capital v2 yield pool",
    id: VEILPAY_CONTRACTS.blendV2Pool,
  },
  {
    key: "underlyingAssetXlmSac" as const,
    name: "Native XLM SAC",
    category: "External Asset",
    role: "Plain SEP-41 asset (Blend v2 reserve; USDC interchangeable)",
    id: VEILPAY_CONTRACTS.underlyingAssetXlmSac,
  },
] as const;
