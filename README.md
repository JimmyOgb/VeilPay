# VeilPay

**Private global payroll on Stellar: employers earn live Blend Capital v2 yield on idle treasury float, enforce OpenZeppelin v0.8.0 Smart Account spending policies, pay remote contractors confidentially, and let workers prove income on-chain in one click with BN254 UltraHonk ZK proofs.**

[![Live App](https://img.shields.io/badge/Live_App-veilpay--dusky.vercel.app-111110?style=flat-square)](https://veilpay-dusky.vercel.app)
[![Zero-Wallet Verifier](https://img.shields.io/badge/Zero--Wallet_Verifier-%2Fproof-15803D?style=flat-square)](https://veilpay-dusky.vercel.app/proof)
[![60s Walkthrough](https://img.shields.io/badge/Walkthrough-%2Ftutorial-57534E?style=flat-square)](https://veilpay-dusky.vercel.app/tutorial)
[![Network](https://img.shields.io/badge/Stellar_Testnet-Protocol_30_BN254-111110?style=flat-square)](https://stellar.expert/explorer/testnet/contract/CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5)
[![License: MIT](https://img.shields.io/badge/License-MIT-57534E?style=flat-square)](LICENSE)

### At a Glance (Live on Stellar Testnet)
- **Live Blend Capital v2 Float:** `500.0000 XLM` deposited into `TreasuryVault` and `200.0000 XLM` supplied into live Blend Capital v2 Pool (`CCEBVD...4HGF`).
- **Live Smart Account Policy Enforcement:** `EmployerSmartAccount::__check_auth` → `PayrollPolicy::enforce` executed live on Testnet for both **confidential payroll** (Rule #1 on `PayrollToken`: [`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86), ledger `#6333770`) and **plain XLM SAC transfers** (Rule #2: [`672bfa8e...c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7), ledger `#6333473`, mutating live `cached_cycle_spend = 2,400` and `remaining_cycle_budget = 7,600`).
- **4 Anchored Grumpkin Payroll Receipts:** Confidential paydays recorded immutable 64-byte commitments (`C0, C1, C2` from Phase 1 + `C3` from `EmployerSmartAccount` Rule #1) via `PayrollHooks::on_transfer`.
- **Live BN254 UltraHonk Verification & Serverless Prover:** 14,592-byte Keccak UltraHonk proof verified on-chain at ledger `#6332358` ([`3fae4833...1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791)) and reproducible live via `POST /api/prove` (`@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0`).

---

## How to run

### Option A — Verify Live in Under 60 Seconds (Zero Wallet, Zero Install)
1. **Verify On-Chain & Trigger Guardrails:** Open [`https://veilpay-dusky.vercel.app/proof`](https://veilpay-dusky.vercel.app/proof), click **Verify On-Chain via Soroban RPC** (runs live `simulateTransaction` against `IncomeVerifier`), then click **Run All 4 Live Checks** to trigger live Testnet rejections (`threshold=8000` → `Error(Contract, #3604)`, `amount=50000` → `false`, `attacker=100` → `false`).
2. **Inspect Treasury & Generate a Real ZK Proof:** Open [`https://veilpay-dusky.vercel.app/app`](https://veilpay-dusky.vercel.app/app) in Read-Only Live Testnet Explorer mode, switch to the **Contractor Private Inbox** tab, and click **Generate Real UltraHonk Proof** to execute Noir + Barretenberg `0.87.0` live via `POST /api/prove`.
3. **Follow the Timed Checklist or Call Live JSON Endpoints:** Open [`https://veilpay-dusky.vercel.app/tutorial`](https://veilpay-dusky.vercel.app/tutorial) or query the fail-closed APIs directly:

```bash
# Allowed contractor within rolling cycle cap -> allowed: true, status: "verified"
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=2400"

# Over-cap attempt (50,000 > 10,000) -> allowed: false, status: "failed"
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=50000"

# On-chain ZK income attestation + 3 anchored commitments -> status: "verified"
curl "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=6000"
```

### Option B — Run Web App Locally (Zero `.env` Required)
- **Prerequisites:** Node.js 20+ and npm.
- **Environment Variables:** **None required** for default Stellar Testnet mode. All 9 deployed Testnet contract IDs and `https://soroban-testnet.stellar.org` are baked into [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts) (synced from [`deployments/testnet.json`](deployments/testnet.json)). Optional override: `NEXT_PUBLIC_STELLAR_RPC_URL`.
- **Single command to start the demo:**

```bash
cd web && npm install && npm run dev
```

Open `http://localhost:3000`.

### Option C — Run Soroban Contract & Adversarial Tests
- **Prerequisites:** Rust toolchain + `wasm32v1-none` target (`rustup target add wasm32v1-none`).
- **Run all 15 Rust unit & adversarial tests (observed: 15 passed, 0 failed):**

```bash
cargo test --workspace
```

- **Optional — Re-deploy & re-run the full live Stellar Testnet E2E harness:**

```bash
./scripts/run-e2e-testnet.sh
```
```powershell
.\scripts\run-e2e-testnet.ps1
```

---

## Problem, Real-World Utility & Sustainable Business Model

Three structural blockers keep real-world global payroll off public blockchains:
1. **Salary Exposure:** Plain on-chain transfers expose every contractor's exact compensation permanently to coworkers, competitors, and block explorers.
2. **Unverifiable Contractor Income:** Remote workers paid via crypto or cross-border rails rely on editable PDF paystubs that landlords, banks, and visa desks routinely reject—unless the worker exposes their entire wallet history.
3. **Idle Treasury Float & High Wire Fees:** Traditional international wires and EOR middlemen charge 3–7% in FX/wire fees, while standard crypto payroll leaves pre-funded treasury cash sitting idle at 0% until payday.

### Plain Public Payroll vs. VeilPay

| Dimension | Plain Public Payroll / International Wires | VeilPay on Stellar |
| :--- | :--- | :--- |
| **Salary Privacy** | Every payout amount is permanently public on block explorers. | Hidden via OpenZeppelin v0.8.0 Confidential Tokens; only 64-byte Grumpkin Pedersen commitments anchor on-chain. |
| **Idle Payroll Cash** | Sits idle at 0% APY or loses 3–7% to wire and FX fees. | Routed to live Blend Capital v2 pool to earn yield until the payday ledger. |
| **Treasury Guardrails** | Single hot key can drain the full treasury to any address. | OpenZeppelin v0.8.0 `EmployerSmartAccount` + `PayrollPolicy` enforce rolling cycle spend caps and explicit recipient allowlists. |
| **Proof of Income** | Forgeable PDF paystubs or exposing an entire wallet history. | One-click 14,592-byte Noir UltraHonk proof verified natively on-chain via Protocol 30 BN254—zero wallet needed. |

### Business Model & Willingness to Pay
- **Employers (B2B SaaS + Yield Share):** Flat **$8–$15/active contractor/month** plus a small share of live Blend Capital v2 treasury float yield—materially cheaper than 3–7% international wire/FX fees while keeping salaries confidential on-chain.
- **Verifiers (Landlords, Lenders, Visa Desks):** Pay-per-attestation API (**$0.50–$2.00/check**, x402-ready) replacing slow HR verification letters and forgeable PDF paystubs with cryptographically anchored on-chain proofs.

---

## Architecture & Load-Bearing Stellar Primitives

```mermaid
flowchart LR
    Employer["Employer (Treasury Admin)"] --> Vault["TreasuryVault (SEP-41 Float)"]
    Vault <-->|"supply / withdraw"| Blend["Blend Capital v2 Pool (Live Yield)"]
    Vault -->|"fund_payroll_account"| Token["PayrollToken (OZ v0.8.0 Confidential + Hooks::on_transfer)"]
    SA["EmployerSmartAccount (OZ v0.8.0 + PayrollPolicy)"] -->|"__check_auth -> enforce"| Vault
    SA -->|"__check_auth -> enforce"| Token
    Token -->|"C0, C1, C2 Grumpkin Receipts"| Verifier["IncomeVerifier (Protocol 30 BN254 UltraHonk)"]
    Contractor["Contractor (Private Opening + Noir/bb.js)"] -->|"14,592 B UltraHonk Proof"| Verifier
    Verifier -->|"Zero-Wallet RPC Simulation"| ProofUI["Zero-Wallet Verifier (/proof)"]
    Verifier -->|"Fail-Closed JSON"| AgentAPI["Agent APIs (/api/*, SKILL.md)"]
    SA -->|"can_execute pre-flight"| AgentAPI
```

- **Custody & Privacy Boundary:** Private salary witnesses (`amounts`, `blindings`) never touch on-chain storage. Contracts hold only Grumpkin Pedersen commitments, vault accounting, Smart Account policy rules, and the pinned 1,760-byte UltraHonk VK.
- **Anchored Public Inputs:** `IncomeVerifier` reads `C0, C1, C2` directly from `PayrollToken::get_receipt` via cross-contract call so provers cannot substitute forged commitments.

### Load-Bearing 2026 Stellar Primitives

| Primitive | Load-Bearing Role | What Breaks If Removed | Repo Location |
| :--- | :--- | :--- | :--- |
| **Blend Capital v2** | Supplies idle plain SEP-41 payroll float into the live Blend v2 Testnet pool until payday and recalls it when needed. | Treasury float sits idle at 0% and VeilPay loses its treasury yield-share model. | [`contracts/treasury-vault/src/lib.rs`](contracts/treasury-vault/src/lib.rs), [`contracts/treasury-vault/src/yield_adapter.rs`](contracts/treasury-vault/src/yield_adapter.rs) |
| **OpenZeppelin v0.8.0 Smart Accounts** | Enforces rolling cycle spend caps (`max_cycle_spend`, `cycle_ledgers`) and recipient allowlists via `EmployerSmartAccount::__check_auth` → `PayrollPolicy::enforce`. | A compromised payroll runner or bug can drain the entire treasury to an arbitrary address. | [`contracts/payroll-policy/src/lib.rs`](contracts/payroll-policy/src/lib.rs), [`infra/oz-smart-account/src/lib.rs`](infra/oz-smart-account/src/lib.rs) |
| **OpenZeppelin v0.8.0 Confidential Tokens** | Hides salary amounts on-chain while `PayrollHooks::on_transfer` atomically anchors immutable 64-byte Grumpkin Pedersen commitments per pay period. | Every contractor's exact salary leaks publicly on-chain, and `IncomeVerifier` has no anchored receipts to verify against. | [`contracts/payroll-token/src/lib.rs`](contracts/payroll-token/src/lib.rs) |
| **Noir / Protocol 30 BN254 UltraHonk** | Verifies `sum(amounts[0..3]) >= threshold` natively on-chain via `ultrahonk_soroban_verifier v0.1.1` against `PayrollToken` commitments. | Contractors cannot prove income thresholds without revealing exact paychecks or reverting to forgeable PDFs. | [`contracts/income-verifier/src/lib.rs`](contracts/income-verifier/src/lib.rs), [`circuits/income_threshold/src/main.nr`](circuits/income_threshold/src/main.nr) |

---

## Deployed Testnet Contracts & Verifiable On-Chain Receipts

All 9 contracts are deployed on **Stellar Testnet** (`https://soroban-testnet.stellar.org`). All 7 VeilPay & OpenZeppelin v0.8.0 contract instances were TTL-extended by **+518,400 ledgers (~30 days)** on `2026-12-19`.

### 9 Deployed Stellar Testnet Contracts

| Contract | Layer | Testnet Contract ID | Explorer |
| :--- | :--- | :--- | :--- |
| `TreasuryVault` | Core | `CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD) |
| `PayrollToken` | Core | `CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR) |
| `PayrollPolicy` | Core | `CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF) |
| `IncomeVerifier` | Core | `CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5) |
| `EmployerSmartAccount` | OZ v0.8.0 | `CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N) |
| `OzAuditor` | OZ v0.8.0 | `CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX) |
| `OzVerifier` | OZ v0.8.0 | `CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR) |
| Blend Capital v2 Pool | External DeFi | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) |
| Native XLM SAC | External Asset | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |

### Live E2E & Audit Transaction Hashes

| Action | Detail | Transaction Hash (Stellar Expert) |
| :--- | :--- | :--- |
| `TreasuryVault::deposit_float` | `5,000,000,000` stroops (`500.0000 XLM`) | [`c93f7592...0817b94b`](https://stellar.expert/explorer/testnet/tx/c93f75926fda7300950fa90496df0d74299117dc52815e504a68ed840817b94b) |
| `TreasuryVault::deploy_idle_to_yield` | `2,000,000,000` stroops (`200.0000 XLM`) → Blend v2 Pool | [`ebbaa40e...8e0b84f2`](https://stellar.expert/explorer/testnet/tx/ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2) |
| `EmployerSmartAccount::install_payroll_rule` (Rule #1) | `PayrollPolicy` on `PayrollToken` (`cap = 10,000`, `17,280` ledgers) | [`4521acf1...a6ad04caa`](https://stellar.expert/explorer/testnet/tx/4521acf13693c2dcc9c1761c1da630987785cf9ce62ca6f6a856022a6ad04caa) |
| `EmployerSmartAccount::install_payroll_rule` (Rule #2) | `PayrollPolicy` on `XlmSac` (ledger `#6333457`) | [`a1a25838...93c2a2517`](https://stellar.expert/explorer/testnet/tx/a1a258386a5a0b3c493778a963b71b5ac91f26367315472680f387b93c2a2517) |
| **Delegated `PayrollToken::confidential_transfer` via `__check_auth` → `PayrollPolicy::enforce` (Rule #1)** | Period #4 from `EmployerSmartAccount` (ledger `#6333770`, `SUCCESS`) | [`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86) |
| **Delegated `XlmSac::transfer` via `__check_auth` → `PayrollPolicy::enforce` (Rule #2)** | `2,400` stroops (ledger `#6333473`, `cached_cycle_spend = 2,400`, `remaining = 7,600`) | [`672bfa8e...dab6c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7) |
| `PayrollToken::confidential_transfer` (Period 1) | `2,400` units · anchors commitment `C0` | [`d1851166...9c811ed5`](https://stellar.expert/explorer/testnet/tx/d185116604b03fa6f5ca0cf04842cf40c9ec2ce5f61de3ae284872cf9c811ed5) |
| `PayrollToken::confidential_transfer` (Period 2) | `2,400` units · anchors commitment `C1` | [`a7ec8c80...5741559`](https://stellar.expert/explorer/testnet/tx/a7ec8c80480eb9e0dbb01c70bf9d0af2ac077c12d2f04e50112e7507a5741559) |
| `PayrollToken::confidential_transfer` (Period 3) | `2,600` units · anchors commitment `C2` | [`46177261...d494d44`](https://stellar.expert/explorer/testnet/tx/461772616b4176b5db50aa083a2bad2fbedd2c2db3862d2e61b27f4c8d494d44) |
| `IncomeVerifier::verify_income_proof` | BN254 UltraHonk `>= 6,000` (ledger `#6332358`, 14,592 B proof) | [`3fae4833...d76b1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791) |

### Live Adversarial Rejections (Fail-Closed Proof)

| Adversarial Test | On-Chain Contract Call | Observed Testnet Result | Evidence Log |
| :--- | :--- | :--- | :--- |
| Inflated income threshold (`8,000 > 7,400`) | `IncomeVerifier::verify_income_proof(..., threshold=8000)` | **`HostError: Error(Contract, #3604)`** (`InvalidProof`) | [`evidence/phase1-testnet-e2e.json`](evidence/phase1-testnet-e2e.json), [`evidence/phase2-qa-check.log`](evidence/phase2-qa-check.log) |
| Over-cap payroll pre-flight (`50,000 > 10,000`) | `PayrollPolicy::can_execute(contractor, 50000)` | **`false`** (HTTP 200 `status: "failed"`) | [`evidence/phase2-vercel-prod-smoke.log`](evidence/phase2-vercel-prod-smoke.log) |
| Unlisted attacker recipient | `PayrollPolicy::can_execute(attacker, 100)` | **`false`** (HTTP 200 `status: "failed"`) | [`evidence/phase2-qa-check.log`](evidence/phase2-qa-check.log) |
| Delegated SmartAccount over-cap & attacker | `XlmSac::transfer` via `EmployerSmartAccount::__check_auth` | **`HostError: Error(Auth, InvalidAction)`** (wraps `#3506` / `#3505`) | [`evidence/phase3-audit-live-tx.json`](evidence/phase3-audit-live-tx.json) |

---

## Codebase Architecture, Testing & Agent Interface

```text
.
├── contracts/
│   ├── treasury-vault/      # Plain SEP-41 float vault + live Blend Capital v2 yield adapter
│   ├── payroll-token/       # OZ v0.8.0 confidential token + PayrollHooks::on_transfer receipts
│   ├── payroll-policy/      # OZ v0.8.0 rolling cycle spend cap & recipient allowlist policy
│   └── income-verifier/     # Protocol 30 BN254 UltraHonk verifier anchored to PayrollToken
├── infra/                   # Deployed OZ v0.8.0 support contracts (oz-auditor, oz-verifier, oz-smart-account)
├── circuits/income_threshold/ # Noir circuit proving sum(amounts[0..3]) >= threshold on Grumpkin
├── scripts/                 # Live Testnet deploy/E2E scripts (.sh / .ps1) + pinned Noir/bb.js prover
├── deployments/testnet.json # Committed registry of all 9 live Stellar Testnet contract IDs
├── evidence/                # Live E2E receipts, Playwright QA logs, Vercel smoke & audit logs
├── web/                     # Next.js 15.5.31 + TypeScript + Tailwind + shadcn/ui + NumberFlow + Sonner
├── SKILL.md                 # Machine-readable API spec for read-only verification agents
├── EVIDENCE.md              # Consolidated receipt index across Phases 1–3
└── AGENTS.md                # Neutral clone, build, test, and run reference
```

### Verification Artifacts
- **Rust Contract & Adversarial Tests:** `cargo test --workspace` — **15 passed, 0 failed** (`income-verifier`: 5, `payroll-policy`: 4, `payroll-token`: 2, `treasury-vault`: 4), including cross-employee receipt theft, non-existent period 99, permuted commitment ordering, exact cap +1 boundary, unauthorized rule uninstall, and non-admin yield access rejections.
- **Automated Browser QA (`1440x900` & `390x844`):** [`evidence/phase2-qa-check.log`](evidence/phase2-qa-check.log) — 0 console/page errors, 0 stuck loading states, 0 horizontal overflow on desktop and mobile, and live interactive `#3604` verification on `/proof`.
- **Live Vercel Production Smoke Test:** [`evidence/phase2-vercel-prod-smoke.log`](evidence/phase2-vercel-prod-smoke.log) (`dpl_G14JzGFG8M8PDZVoEXzx3y2ZSkpA`) — HTTP `200` on all 4 routes, live `/api/policy-check` & `/api/attestation`, and serverless `POST /api/prove` generating a 14,592-byte UltraHonk proof verified `ok=true` against live `IncomeVerifier` RPC at ledger `#6333561`.

### Read-Only Agent Interface (`SKILL.md`)
Automated agents and third-party verifiers can query VeilPay's fail-closed JSON endpoints directly with zero wallet or API keys (full specification in [`SKILL.md`](SKILL.md)):
- `GET /api/policy-check?recipient=<G...>&amount=<int>` — live `PayrollPolicy::can_execute` check against Stellar Testnet RPC.
- `GET /api/attestation?recipient=<G...>&threshold=<u64>` — live `IncomeVerifier::get_attestation` + `PayrollToken::get_receipt` commitments.

---

## Scope, Unit Scaling & Security Disclosures

1. **Testnet Asset & 1:1 Unit Scaling:** `TreasuryVault` wraps Testnet **Native XLM SAC** (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`, 7 decimals) for Friendbot reproducibility and because XLM is an active reserve on Blend Capital v2 Testnet Pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`. `TreasuryVault` and `PayrollToken` are SEP-41 asset-agnostic and accept USDC SAC on Mainnet via constructor without code changes.
   - `deposit_float` deposited `5,000,000,000` stroops (`500.0000 XLM`), `deploy_idle_to_yield` supplied `2,000,000,000` stroops (`200.0000 XLM`) to Blend v2, and `fund_payroll_account` moved `10,000` raw stroops (`0.0010 XLM`) into `PayrollToken`. The demo confidential transfers (`2,400` / `2,400` / `2,600`), `PayrollPolicy::max_cycle_spend` (`10,000`), and `IncomeVerifier` threshold (`6,000`) operate on those exact raw integer units (1 payroll unit = `$1` USD-equivalent in the demo).
2. **Verifier Boundary:** `IncomeVerifier` (`CBGGU7...STAT5`) executes **full, zero-bypass BN254 UltraHonk verification** on-chain against the pinned 1,760-byte Keccak VK and commitments read directly from `PayrollToken`. The supporting Testnet `OzVerifier` (`CBD26Q...53MR`) was deployed with `allow_unregistered_testnet: true` pending OpenZeppelin v0.8.0's confidential client prover SDK so real Grumpkin commitments settle end-to-end on Testnet.
3. **Smart Account Execution Boundary:** `EmployerSmartAccount` (`CCOWUD...O6N`) is verified live on Testnet via `__check_auth` → `PayrollPolicy::enforce` on **both** Rule #1 `PayrollToken::confidential_transfer` ([`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86), ledger `#6333770`, recorded in [`evidence/phase4-audit-closure.json`](evidence/phase4-audit-closure.json)) and Rule #2 `XlmSac::transfer` ([`672bfa8e...c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7), ledger `#6333473`, mutating live `cached_cycle_spend = 2,400` / `remaining_cycle_budget = 7,600`). Phase 1's initial three `PayrollToken::confidential_transfer` periods (`1..3`) were signed directly by the Employer G-account (`GBJRYB...IX6X`).

### Honest Limitations
1. **Non-ZK UltraHonk Flavor & Public Addresses:** On-chain BN254 UltraHonk (`ultrahonk_soroban_verifier v0.1.1`) uses the non-ZK flavor (proof soundness holds; amount confidentiality relies on Grumpkin Pedersen commitments + circuit design, while sender and recipient Stellar addresses remain public on-chain). Both [`scripts/zk/build_and_prove.mjs`](scripts/zk/build_and_prove.mjs) and [`web/src/app/api/prove/route.ts`](web/src/app/api/prove/route.ts) pin `@noir-lang/noir_js@1.0.0-beta.9` and `@aztec/bb.js@0.87.0` (`{ keccak: true }`).
2. **Fixed `N = 3` Pay-Period Circuit:** The Noir circuit (`circuits/income_threshold/src/main.nr`) is intentionally scoped to a fixed `N = 3` pay-period window for fast browser and serverless proving (~6–9s).
3. **Testnet Blend Capital v2 Utilization:** Blend Capital v2 is live on Testnet, where low borrow utilization produces minimal accrued yield compared to mainnet lending pools while keeping the live supply/withdraw integration active.

Licensed under the [MIT License](LICENSE).
