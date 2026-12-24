# VeilPay

**Pay remote teams privately on Stellar while idle payroll earns yield and let workers prove their income to landlords or lenders in one click without exposing their wallet.**

[![Live App](https://img.shields.io/badge/Live_App-veilpay--dusky.vercel.app-15803D?style=for-the-badge)](https://veilpay-dusky.vercel.app) [![Interactive Console](https://img.shields.io/badge/Interactive_Console-Live_Writes-111110?style=for-the-badge)](https://veilpay-dusky.vercel.app/app?mode=interactive) [![Zero-Wallet Verifier](https://img.shields.io/badge/Verifier-%2Fproof-B45309?style=for-the-badge)](https://veilpay-dusky.vercel.app/proof) [![2-Minute Demo Video](https://img.shields.io/badge/Demo_Video-YouTube-DC2626?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/-teMQWVtLTI) [![License: MIT](https://img.shields.io/badge/License-MIT-57534E?style=for-the-badge)](./LICENSE)

| Entry Point | URL | What You Can Inspect / Run Immediately |
| :--- | :--- | :--- |
| **Live App** | [`https://veilpay-dusky.vercel.app`](https://veilpay-dusky.vercel.app) | Live Stellar Testnet telemetry, 4 anchored receipts (`C0–C3`), and live Blend v2 yield |
| **Interactive Testnet Console (Live Writes)** | [`https://veilpay-dusky.vercel.app/app?mode=interactive`](https://veilpay-dusky.vercel.app/app?mode=interactive) | Live `TreasuryVault::deposit_float` & permissionless `PayrollToken::confidential_transfer` (Varial or 1-click Friendbot) |
| **Zero-Wallet Verifier & Audit** | [`https://veilpay-dusky.vercel.app/proof`](https://veilpay-dusky.vercel.app/proof) | Verify the 14,592 B UltraHonk proof + employer KYB/recency & run 5 live adversarial checks |
| **2-Minute Demo Video** | [`https://youtu.be/-teMQWVtLTI`](https://youtu.be/-teMQWVtLTI) | Full Stellar Testnet walkthrough |
| **60-Second Guide & License** | [`https://veilpay-dusky.vercel.app/tutorial`](https://veilpay-dusky.vercel.app/tutorial) · [`MIT`](./LICENSE) | Step-by-step curl/CLI verification commands & open-source MIT license |

**Who It Is For:**
- **Global employers & startups** who want fast, low-cost Stellar payroll without broadcasting every salary on a public ledger or letting payroll cash sit idle.
- **Remote contractors & employees** who need a tamper-proof way to prove their income for an apartment lease, loan, or visa without handing over their full wallet history or easily forged PDF payslips.

---

## Try It Live in 60 Seconds (https://veilpay-dusky.vercel.app)

> **2-Minute Walkthrough Video:** [Watch VeilPay Live on Stellar Testnet (YouTube)](https://youtu.be/-teMQWVtLTI) — covers live Blend v2 yield, Smart Account policies, interactive Testnet confidential transfers, and zero-wallet Noir UltraHonk income verification.

No account setup or API keys are required. Pick any of the three live paths below:

### Path 1 — Verify a Real Income Proof & Try to Break It (Zero Wallet, 20 seconds)
1. Open [`https://veilpay-dusky.vercel.app/proof`](https://veilpay-dusky.vercel.app/proof) — live Stellar Testnet data (including KYB-verified employer `"Meridian Labs Global"` and latest receipt ledger `#6332355`) and all 5 security checks load immediately.
2. Click **Verify On-Chain via Soroban RPC** to verify the contractor's income proof (`>= 6,000` across 3 pay periods) live against `IncomeVerifier v2` on Stellar Testnet.
3. Click **Run All 5 Live Checks** ("Try to Break It") to watch Stellar Testnet reject a fake inflated income claim (`8,000` → `Error(Contract, #3604)`), a self-transfer wash receipt (`wash account` → `Error(Contract, #3605)`), an over-budget payout (`50,000` → `false`), and an unauthorized wallet (`attacker` → `false`).

### Path 2 — Submit Real On-Chain Transactions Yourself (Interactive Mode, 45 seconds)
1. Open [`https://veilpay-dusky.vercel.app/app`](https://veilpay-dusky.vercel.app/app) and switch to **Interactive Testnet Console**.
2. Connect **Varial Wallet** (Testnet) **OR** click **Create & Fund Ephemeral Testnet Account** (no wallet extension needed; generates a temporary in-browser Testnet account and funds it via Stellar Friendbot in ~3 seconds).
3. **Deposit Treasury Float (`TreasuryVault::deposit_float`):** Enter an amount (e.g. `10 XLM`) and click **Deposit Float On-Chain** to execute a real Stellar Testnet transaction, see your updated on-chain balance (`0.0000 XLM → 10.0000 XLM`), and open your live Stellar Expert transaction receipt.
4. **Execute Live Confidential Transfer (`PayrollToken::confidential_transfer`):** Click **Generate Ephemeral Contractor Address** (or paste any registered Testnet G-address), keep `2400` raw payroll units, and click **Run Confidential Payday On-Chain** to run `register` → `deposit` + `merge` → `confidential_transfer` with a genuine Grumpkin Pedersen commitment (`C = v·G + r·H`), anchoring a brand-new on-chain receipt (`0 → 1`) verified live via Soroban RPC.
5. Check the inline **Live Policy Guardrail Check** to confirm Stellar blocks your new address from triggering employer payroll (`BLOCKED (not on employer allowlist)`).

### Path 3 — Generate a Fresh Private Income Proof Locally in Browser WASM (10 seconds)
1. On [`/app`](https://veilpay-dusky.vercel.app/app) (**Read-Only Explorer → Contractor Private Inbox** for **Adaeze Okonkwo**), click **Generate Real UltraHonk Proof** to synthesize a fresh 14,592-byte proof **100% locally in a browser WASM Web Worker** (`Proved Locally in Browser WASM — Zero Server Witness Exposure`, with an explicit opt-in `POST /api/prove` serverless fallback button only if browser WASM fails on constrained devices) and verify it against live Testnet RPC.

---

## How to run

- **Prerequisites:** Node.js 20+ (for the web app); Rust + `wasm32v1-none` (optional, for smart-contract tests).
- **Environment Variables:** **None required — no secrets needed.** All 9 deployed Stellar Testnet contract IDs and the public Testnet RPC (`https://soroban-testnet.stellar.org`) are pre-configured in [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts). Optional override: `NEXT_PUBLIC_STELLAR_RPC_URL`.
- **Single Command to Start the Demo:**

```bash
git clone https://github.com/JimmyOgb/VeilPay && cd VeilPay/web && npm install && npm run dev
```

Open `http://localhost:3000`.

### Optional: Run Contract Tests & Query Live Verification APIs

```bash
# Run all 28 Rust unit & adversarial smart-contract tests (28 passed, 0 failed)
cargo test --workspace

# Query live fail-closed JSON endpoints (documented in SKILL.md)
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=2400"
curl "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=6000"
```

---

## Problem, Value & Business Model

Three practical blockers keep global teams from running payroll on public blockchains:
1. **Salary exposure:** Standard transfers broadcast every contractor's exact pay on public block explorers forever.
2. **Unverifiable income:** Landlords, lenders, and visa desks reject editable PDF paystubs forcing remote workers to expose their full wallet history instead.
3. **Expensive wires or idle cash:** International wires lose 3–7% to bank and FX fees, while parked crypto treasuries sit idle at 0% between paydays.

| Dimension | Plain Public Payroll / Wires | VeilPay on Stellar |
| :--- | :--- | :--- |
| **Salary Privacy** | Exact amounts permanently visible to anyone. | Pay amounts stay encrypted on-chain; only tamper-proof receipts are stored. |
| **Idle Payroll Cash** | 0% idle balance or 3–7% wire/FX fees. | Earns live on-chain lending yield until payday. |
| **Spending Controls** | One compromised key can drain the entire balance. | Rule #1 enforces recipient allowlisting on encrypted `confidential_transfer`; Rule #2 enforces rolling 10,000-unit spend caps on plaintext flows. |
| **Proof of Income** | Editable PDFs or exposing an entire wallet history. | One-click cryptographic income proof verified on-chain with zero wallet required. |

### Sustainable Business Model
- **Employers (B2B SaaS + Yield Share):** `$8–$15` per active contractor per month plus a small share of treasury yield—saving teams 80%+ compared to 3–7% international wire and FX fees.
- **Verifiers (Landlords, Lenders, Visa Desks):** `$0.50–$2.00` per income check via pay-per-verification API (`GET /api/attestation`, x402-ready), replacing slow HR letters and forgeable PDFs.

---

## Architecture & Load-Bearing Stellar Primitives

```mermaid
flowchart LR
    Employer["Employer"] --> Vault["TreasuryVault (SEP-41)"]
    Vault <-->|"supply / withdraw"| Blend["Blend Capital v2 Pool"]
    Vault -->|"fund_payroll_account"| Token["PayrollToken (OZ v0.8.0 Confidential)"]
    SA["EmployerSmartAccount (OZ v0.8.0 + PayrollPolicy)"] -->|"__check_auth -> enforce"| Token
    SA -.->|"Rule #2 XLM SAC path"| Vault
    Token -->|"Grumpkin Receipts C0..C3"| Verifier["IncomeVerifier (BN254 UltraHonk)"]
    Contractor["Contractor (Noir + bb.js)"] -->|"14,592 B Proof"| Verifier
    Verifier --> ProofUI["Zero-Wallet Verifier (/proof)"]
    Verifier --> AgentAPI["Agent APIs (/api/*, SKILL.md)"]
```

- **Strict Layer Separation:** Smart contracts (`contracts/`, `infra/`) own funds, spending limits, encrypted balances, employer KYB registry, and BN254 proof verification; the browser WASM Web Worker (`web/src/workers/prover.worker.ts`, with explicit opt-in `web/src/app/api/prove/` serverless fallback only if browser WASM fails) synthesizes UltraHonk proofs from `circuits/` without holding employer or contractor signing keys; the Next.js frontend (`web/`) reads live Soroban Testnet RPC state on SSR and isolates interactive writes to user-controlled signers (`@stellar/varial-sdk` or in-memory Friendbot keys).
- **Load-Bearing Design:** Every core Stellar primitive below is required for the mechanism to function:

| Stellar Primitive | Load-Bearing Role | What Breaks If Removed | Repo Location |
| :--- | :--- | :--- | :--- |
| **Blend Capital v2** | Supplies idle SEP-41 treasury float into the live Blend v2 pool until payday. | Treasury cash earns 0% and the yield-share model disappears. | [`contracts/treasury-vault/src/yield_adapter.rs`](contracts/treasury-vault/src/yield_adapter.rs) |
| **OpenZeppelin v0.8.0 Smart Accounts & Policies** | Enforces explicit recipient allowlisting on encrypted `PayrollToken::confidential_transfer` (Rule #1, where amounts stay hidden in Grumpkin Pedersen commitments) and rolling cycle spend caps (`10,000 units`) on plaintext `transfer`/`deposit` calls (Rule #2) via `__check_auth` → `PayrollPolicy::enforce`. | A compromised payroll runner can drain the vault to an arbitrary address. | [`contracts/payroll-policy/src/lib.rs`](contracts/payroll-policy/src/lib.rs), [`infra/oz-smart-account/src/lib.rs`](infra/oz-smart-account/src/lib.rs) |
| **OpenZeppelin v0.8.0 Confidential Tokens** | Encrypts transfer amounts and writes immutable 64-byte Grumpkin Pedersen receipts (`C0`–`C3`) inside `PayrollHooks::on_transfer`. | Salaries leak publicly and `IncomeVerifier` has no on-chain receipts to anchor against. | [`contracts/payroll-token/src/lib.rs`](contracts/payroll-token/src/lib.rs) |
| **Noir + Protocol 30 BN254 UltraHonk** | Verifies `sum(amounts[0..3]) >= threshold` natively on-chain via `ultrahonk_soroban_verifier v0.1.1`, enforces KYB-registered employer provenance, blocks wash self-transfers (`#3605`), and anchors latest receipt recency. | Workers revert to forgeable PDFs or expose exact paycheck history. | [`contracts/income-verifier/src/lib.rs`](contracts/income-verifier/src/lib.rs), [`circuits/income_threshold/src/main.nr`](circuits/income_threshold/src/main.nr) |

---

## Deployed Contracts & On-Chain Evidence

> **Units & Scaling:** `TreasuryVault` and Blend Capital v2 use Native XLM SAC (7 decimals; `1 XLM = 10,000,000` stroops). Confidential transfers (`2,400 / 2,400 / 2,600`), `PayrollPolicy` cap (`10,000`), and `IncomeVerifier` threshold (`6,000`) operate in raw integer payroll units (`1 unit = $1 USD-eq` in this demo).

All 9 contracts are live on **Stellar Testnet** (`https://soroban-testnet.stellar.org`, committed in [`deployments/testnet.json`](deployments/testnet.json)). All 7 VeilPay and OpenZeppelin v0.8.0 contract instances **and** WASM `ContractCode` entries were TTL-extended by `+518,400` ledgers (~30 days; verified in [`evidence/phase8-wasm-ttl-verify.json`](evidence/phase8-wasm-ttl-verify.json) and [`evidence/phase9-income-verifier-v2.json`](evidence/phase9-income-verifier-v2.json)).

### 9 Deployed Stellar Testnet Contracts

| Contract | Layer | Testnet Contract ID |
| :--- | :--- | :--- |
| `TreasuryVault` | Core | [`CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD`](https://stellar.expert/explorer/testnet/contract/CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD) |
| `PayrollToken` | Core | [`CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR`](https://stellar.expert/explorer/testnet/contract/CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR) |
| `PayrollPolicy` | Core | [`CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF`](https://stellar.expert/explorer/testnet/contract/CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF) |
| `IncomeVerifier v2` | Core | [`CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB`](https://stellar.expert/explorer/testnet/contract/CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB) |
| `EmployerSmartAccount` | OZ v0.8.0 | [`CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N`](https://stellar.expert/explorer/testnet/contract/CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N) |
| `OzAuditor` | OZ v0.8.0 | [`CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX`](https://stellar.expert/explorer/testnet/contract/CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX) |
| `OzVerifier` | OZ v0.8.0 | [`CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR`](https://stellar.expert/explorer/testnet/contract/CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR) |
| Blend Capital v2 Pool | External DeFi | [`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) |
| Native XLM SAC | External Asset | [`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |

### Verifiable Testnet Transactions & QA Receipts

| Action / Verification | Observed Result / Ledger | Proof Link / Evidence Log |
| :--- | :--- | :--- |
| `TreasuryVault::deposit_float` (`500 XLM`) | `SUCCESS` | [`c93f7592...0817b94b`](https://stellar.expert/explorer/testnet/tx/c93f75926fda7300950fa90496df0d74299117dc52815e504a68ed840817b94b) ([`phase1-testnet-e2e.json`](evidence/phase1-testnet-e2e.json)) |
| `TreasuryVault::deploy_idle_to_yield` (`200 XLM` → Blend v2) | `SUCCESS` (live accrued yield) | [`ebbaa40e...8e0b84f2`](https://stellar.expert/explorer/testnet/tx/ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2) ([`phase1-testnet-e2e.json`](evidence/phase1-testnet-e2e.json)) |
| `EmployerSmartAccount` Rule #1 → `PayrollToken::confidential_transfer` | `SUCCESS` (`#6333770`, Period #4 `C3`) | [`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86) ([`phase4-audit-closure.json`](evidence/phase4-audit-closure.json)) |
| `EmployerSmartAccount` Rule #2 → `XlmSac::transfer` (`2,400`) | `SUCCESS` (`#6333473`, `spend=2,400`) | [`672bfa8e...dab6c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7) ([`phase3-audit-live-tx.json`](evidence/phase3-audit-live-tx.json)) |
| Confidential Paydays (Periods 1–3: `2,400 / 2,400 / 2,600`) | `SUCCESS` (`C0`, `C1`, `C2` anchored) | [`d1851166`](https://stellar.expert/explorer/testnet/tx/d185116604b03fa6f5ca0cf04842cf40c9ec2ce5f61de3ae284872cf9c811ed5) · [`a7ec8c80`](https://stellar.expert/explorer/testnet/tx/a7ec8c80480eb9e0dbb01c70bf9d0af2ac077c12d2f04e50112e7507a5741559) · [`46177261`](https://stellar.expert/explorer/testnet/tx/461772616b4176b5db50aa083a2bad2fbedd2c2db3862d2e61b27f4c8d494d44) |
| `IncomeVerifier v2::verify_income_proof` (`>= 6,000`, `14,592 B`) | `SUCCESS` (`#6386100`, KYB `"Meridian Labs Global"`, latest receipt `#6332355`) | [`6388b66e...bc37a`](https://stellar.expert/explorer/testnet/tx/6388b66e3ccb91e22bedbcfdad6af6c160e60deb6192dab3ec6706c05bfbc37a) ([`phase9-income-verifier-v2.json`](evidence/phase9-income-verifier-v2.json)) |
| `OzVerifier::register_verification_key` (`Withdraw = 1` locked) | `SUCCESS` (`#6426285`, blocks empty-proof `withdraw` with `#3506`) | [`d31adb75...ae5acc9`](https://stellar.expert/explorer/testnet/tx/d31adb75b2622d4d79520bc31048b609d10325c71247afc6c3422cbceae5acc9) ([`phase10-withdraw-lock.json`](evidence/phase10-withdraw-lock.json)) |
| Interactive Mode Live Deposit (`10 XLM` Friendbot sandbox) | `SUCCESS` (`#6345831`, `0→10 XLM`) | [`7ae14198...3a496`](https://stellar.expert/explorer/testnet/tx/7ae1419891096d009f5422144c04b155e4a495df9fb66131ae6917e3bf03a496) ([`phase6-interactive-write-qa.log`](evidence/phase6-interactive-write-qa.log)) |
| Interactive Mode Live Confidential Transfer (`2,400` units) | `SUCCESS` (Period `#1`, `0→1` receipt) | [`dda7363a...d8d92`](https://stellar.expert/explorer/testnet/tx/dda7363ae43a15d3c18a3fe14c675be55f2553896b733d43cad91185636d8d92) ([`phase7-prod-confidential-verify.log`](evidence/phase7-prod-confidential-verify.log)) |
| Adversarial & Production QA (Desktop `1440×900` + Mobile `390×844`) | `0` failures (`#3604` / `false` / SSR) | [`phase2-qa-check.log`](evidence/phase2-qa-check.log) · [`phase2-vercel-prod-smoke.log`](evidence/phase2-vercel-prod-smoke.log) |

---

## What Is Finished vs. Current Limitations

### What Is Finished & Live on Stellar Testnet
- **Live Testnet Contracts & Real BN254 UltraHonk Income Proofs:** **4 Core Soroban Contracts + 3 OpenZeppelin v0.8.0 Support Contracts** deployed and verified on Stellar Testnet (both instances and WASM `ContractCode` TTL-extended ~30d; `OzVerifier` `Withdraw` VK locked on-chain to prevent empty-proof drains), covered by `28/28` passing Rust unit and adversarial tests (`cargo test --workspace`), `4/4` Grumpkin curve unit tests (`npm test`), and `0` Clippy warnings.
- **Live Blend Capital v2 Yield Integration** supplying idle `TreasuryVault` float and reading real-time redeemable balance and accrued yield directly from the Testnet Blend v2 pool.
- **Live Delegated Smart Account Enforcement** (`EmployerSmartAccount::__check_auth → PayrollPolicy::enforce`) verified on-chain: recipient allowlisting on encrypted `PayrollToken::confidential_transfer` (Rule #1) and rolling cycle spend caps (`10,000 units`) + allowlisting on plaintext `XlmSac::transfer` (Rule #2).
- **Client-Side Browser WASM Noir UltraHonk Prover (`web/src/workers/prover.worker.ts`) & `IncomeVerifier v2` (`/proof`)** generating 14,592-byte proofs locally on the user's device (zero server witness exposure by default; explicit opt-in `POST /api/prove` serverless fallback button only if browser WASM fails) and verifying on-chain with KYB-verified employer provenance, anti-wash self-transfer rejection (`#3605`), latest receipt recency, 5 pre-populated SSR adversarial checks, and fail-closed JSON APIs (`/api/policy-check`, `/api/attestation`).
- **Interactive Testnet Write Console (`/app`)** supporting `@stellar/varial-sdk` and 1-click in-memory Friendbot accounts for live `TreasuryVault::deposit_float` writes, permissionless `PayrollToken::confidential_transfer` receipt anchoring, and real-time `PayrollPolicy` checks.

### Current Limitations & Testnet Boundaries
1. **Non-ZK UltraHonk Flavor & Public Addresses:** `IncomeVerifier v2` (`ultrahonk_soroban_verifier v0.1.1`) verifies the non-ZK UltraHonk flavor (`@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0`, `{ keccak: true }`). Amount confidentiality relies on Grumpkin Pedersen commitments and circuit design; sender and recipient Stellar addresses remain public on-chain.
2. **Fixed `N = 3` Proof Window:** `circuits/income_threshold/src/main.nr` proves 3 pay periods (`Periods 1–3`) out of the `4` anchored on-chain receipts (`C0`–`C3`) to keep browser WASM proof generation fast.
3. **Testnet Asset & Blend v2 Utilization:** `TreasuryVault` wraps Native XLM SAC for Friendbot reproducibility and active Blend v2 Testnet liquidity (SEP-41 asset-agnostic for USDC on Mainnet). Live accrued yield reflects Testnet borrow utilization.
4. **Verifier Boundary:** `IncomeVerifier v2` runs zero-bypass BN254 UltraHonk verification with employer KYB registry, anti-wash checks, and receipt recency. On Testnet, supporting `OzVerifier` currently bypasses `Transfer` proofs pending OpenZeppelin v0.8.0's confidential client prover SDK, while `Withdraw` is locked on-chain with a registered VK ([`d31adb75...ae5acc9`](https://stellar.expert/explorer/testnet/tx/d31adb75b2622d4d79520bc31048b609d10325c71247afc6c3422cbceae5acc9), [`evidence/phase10-withdraw-lock.json`](evidence/phase10-withdraw-lock.json)) to prevent empty-proof drains.
5. **Phase 1 vs. Phase 4 Transfer Signers & Rule Boundaries:** Periods 1–3 (`C0`–`C2`, anchored to the verified `>= 6,000` attestation) were settled from the employer G-account during Phase 1, while Period #4 (`C3`, `a1523908...`) was authorized directly by `EmployerSmartAccount` under Rule #1. On encrypted `confidential_transfer` (Rule #1), `PayrollPolicy` enforces recipient allowlisting (since amounts are hidden in Grumpkin commitments), while rolling cycle spend caps (`10,000 units`) enforce on plaintext `transfer`/`deposit` calls (Rule #2). Admin-scoped vault operations (`deploy_idle_to_yield`, `recall_from_yield`, `fund_payroll_account`) are not exposed to external signers on the shared demo vault.
6. **Mainnet v2 — Employer Treasury Exit Methods:** On Testnet, `TreasuryVault` exposes `deposit_float`, `deploy_idle_to_yield`, `recall_from_yield`, and `fund_payroll_account`, while admin `withdraw_float` / `withdraw_yield` exit methods are scoped for Mainnet v2.
7. **Interactive Sandbox Funding & Blinding Delivery:** Interactive sandbox transfers fund via a public deposit immediately beforehand and do not yet deliver encrypted blinding factors out-of-band to recipients.
8. **Permissionless `verify_income_proof` vs. Mainnet v2 Auth Split:** `IncomeVerifier v2`'s `verify_income_proof` is currently permissionless to keep `/proof` zero-wallet verifiable; Mainnet v2 splits read-only verification from an `employee.require_auth()`-gated attestation publish call.

---

## Documentation & License

- **License:** [MIT License](./LICENSE)
- **Live App:** [https://veilpay-dusky.vercel.app](https://veilpay-dusky.vercel.app) (`/`, `/app`, `/proof`, `/tutorial`)
- **Project Docs:** [Engineering Runbook (`AGENTS.md`)](AGENTS.md) · [Evidence Index (`EVIDENCE.md`)](EVIDENCE.md) · [Agent API Spec (`SKILL.md`)](SKILL.md)
