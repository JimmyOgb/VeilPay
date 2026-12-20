# VeilPay

**Private global payroll on Stellar: employers earn live Blend Capital v2 yield on idle treasury float, enforce OpenZeppelin v0.8.0 Smart Account spending policies, pay remote contractors confidentially, and let workers prove income on-chain in one click with BN254 UltraHonk ZK proofs.**

[Live App](https://veilpay-dusky.vercel.app) · [Zero-Wallet Verifier (`/proof`)](https://veilpay-dusky.vercel.app/proof) · [60s Walkthrough (`/tutorial`)](https://veilpay-dusky.vercel.app/tutorial) · [MIT License](LICENSE)

---

## Quick Start (60 Seconds)

1. **Verify On-Chain & Trigger Guardrails (Zero Wallet):** Open [`/proof`](https://veilpay-dusky.vercel.app/proof), click **Verify On-Chain via Soroban RPC** (live BN254 UltraHonk simulation), then click **Run All 4 Live Checks** to trigger live Testnet rejections (`threshold=8000` → `Error(Contract, #3604)`, `amount=50000` → `false`, `attacker=100` → `false`).
2. **Generate a Real ZK Proof (Zero Wallet):** Open [`/app`](https://veilpay-dusky.vercel.app/app) in Read-Only Explorer mode, switch to **Contractor Private Inbox**, and click **Generate Real UltraHonk Proof** (`POST /api/prove` running Noir + Barretenberg `0.87.0` live).
3. **Interactive Testnet Write Path (Live Deposit):** Toggle **Interactive Testnet Console** on [`/app`](https://veilpay-dusky.vercel.app/app) to connect Varial (`@stellar/varial-sdk`) or spin up a 1-click in-memory Friendbot sandbox account, execute a real on-chain `TreasuryVault::deposit_float` transaction with a live Stellar Expert receipt, and watch `PayrollPolicy::can_execute` block your unlisted address in real time.
4. **Run Locally (Zero `.env` Required) or Run Contract Tests:**
   ```bash
   cd web && npm install && npm run dev   # All 9 Testnet IDs & RPC baked in
   cargo test --workspace                 # 15/15 Rust unit & adversarial tests
   ```

---

## At a Glance

> **Units & Scaling:** `TreasuryVault` and Blend v2 use Native XLM SAC (7 decimals; `500.0000 XLM = 5,000,000,000` stroops). Confidential transfers (`2,400` / `2,400` / `2,600`), `PayrollPolicy` cap (`10,000`), and `IncomeVerifier` threshold (`6,000`) operate in raw integer payroll units (`1 unit = $1 USD-eq` in this demo).

**Primary End-to-End Flow (Live on Stellar Testnet):**
1. **Treasury & Live Yield:** `TreasuryVault` holds `500.0000 XLM` deposited float with `200.0000 XLM` supplied to live Blend Capital v2 (`200.1137619 XLM` redeemable, **`+0.1137619 XLM` accrued yield**).
2. **Policy-Enforced Confidential Payroll (`4` Anchored Receipts `C0–C3`):** Primary flow: `EmployerSmartAccount::__check_auth` → `PayrollPolicy::enforce` → `PayrollToken::confidential_transfer` (Rule #1, Period #4 `C3`, tx [`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86), ledger `#6333770`). Every confidential payday anchors an immutable 64-byte Grumpkin receipt (`C0`–`C3`, `4` total on `PayrollToken`) via `PayrollHooks::on_transfer`. *(Historical & secondary context: Periods 1–3 (`2,400` / `2,400` / `2,600`) were settled from the employer G-account during Phase 1; Rule #2 plain `XlmSac::transfer` via `__check_auth` → `PayrollPolicy::enforce`, tx [`672bfa8e...c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7), ledger `#6333473`, additionally demonstrates live `cached_cycle_spend = 2,400` / `remaining = 7,600` mutation.)*
3. **One-Click ZK Proof of Income (`3`-Period Window `Periods 1–3`, `N = 3`):** Contractors generate a 14,592-byte Noir UltraHonk proof (`POST /api/prove`) proving `2,400 + 2,400 + 2,600 >= 6,000` over `Periods 1–3`, verified natively on-chain by `IncomeVerifier` via Protocol 30 BN254 (tx [`3fae4833...1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791), ledger `#6332358`).

---

## Problem, Utility & Business Model

Three blockers keep global payroll off public ledgers: **(1) salary exposure** on block explorers, **(2) forgeable PDF paystubs** that landlords/lenders distrust unless workers expose their full wallet history, and **(3) 3–7% wire/FX fees** or idle 0% treasury float.

| Dimension | Plain Public Payroll / Wires | VeilPay on Stellar |
| :--- | :--- | :--- |
| **Salary Privacy** | Exact amounts permanently public on-chain. | Hidden via OZ v0.8.0 Confidential Tokens; 64-byte Grumpkin receipts only. |
| **Treasury Float** | 0% idle cash or 3–7% wire/FX fees. | Earns live Blend Capital v2 yield until payday. |
| **Spend Guardrails** | Single hot key can drain full balance. | OZ v0.8.0 Smart Account + `PayrollPolicy` cap & allowlist. |
| **Income Proof** | Editable PDFs or full wallet exposure. | 14,592 B BN254 UltraHonk proof verified on-chain, zero wallet. |

- **Employers (B2B SaaS + Yield Share):** `$8–$15`/active contractor/month + small share of Blend v2 treasury yield (saving 80%+ vs. 3–7% wire/FX fees).
- **Verifiers (Landlords, Lenders, Visa Desks):** `$0.50–$2.00`/attestation pay-per-check API (x402-ready) replacing slow HR letters and forgeable PDFs.

---

## Architecture & Load-Bearing Primitives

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

| Primitive | Load-Bearing Role | What Breaks If Removed | Repo Location |
| :--- | :--- | :--- | :--- |
| **Blend Capital v2** | Supplies idle SEP-41 float into live Blend v2 pool until payday. | Cash sits at 0% and treasury yield-share disappears. | [`contracts/treasury-vault/`](contracts/treasury-vault/src/yield_adapter.rs) |
| **OZ v0.8.0 Smart Accounts** | Enforces rolling cycle spend caps & allowlists via `__check_auth` → `PayrollPolicy::enforce`. | Compromised runner can drain treasury to arbitrary address. | [`contracts/payroll-policy/`](contracts/payroll-policy/src/lib.rs), [`infra/oz-smart-account/`](infra/oz-smart-account/src/lib.rs) |
| **OZ v0.8.0 Confidential Tokens** | Hides transfer amounts and anchors immutable Grumpkin receipts in `PayrollHooks::on_transfer`. | Salaries leak publicly and `IncomeVerifier` has no receipts. | [`contracts/payroll-token/`](contracts/payroll-token/src/lib.rs) |
| **Noir / Protocol 30 BN254** | Verifies `sum(amounts[0..3]) >= threshold` natively via `ultrahonk_soroban_verifier v0.1.1`. | Workers revert to forgeable PDFs or expose exact paychecks. | [`contracts/income-verifier/`](contracts/income-verifier/src/lib.rs), [`circuits/income_threshold/`](circuits/income_threshold/src/main.nr) |

---

## Deployed Contracts & On-Chain Evidence

All 9 contracts are live on **Stellar Testnet** (`https://soroban-testnet.stellar.org`). All 7 VeilPay & OZ v0.8.0 instances were TTL-extended by **+518,400 ledgers (~30 days)**.

### 9 Deployed Stellar Testnet Contracts ([`deployments/testnet.json`](deployments/testnet.json))

| Contract | Layer | Testnet Contract ID |
| :--- | :--- | :--- |
| `TreasuryVault` | Core | [`CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD`](https://stellar.expert/explorer/testnet/contract/CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD) |
| `PayrollToken` | Core | [`CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR`](https://stellar.expert/explorer/testnet/contract/CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR) |
| `PayrollPolicy` | Core | [`CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF`](https://stellar.expert/explorer/testnet/contract/CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF) |
| `IncomeVerifier` | Core | [`CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5`](https://stellar.expert/explorer/testnet/contract/CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5) |
| `EmployerSmartAccount` | OZ v0.8.0 | [`CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N`](https://stellar.expert/explorer/testnet/contract/CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N) |
| `OzAuditor` | OZ v0.8.0 | [`CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX`](https://stellar.expert/explorer/testnet/contract/CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX) |
| `OzVerifier` | OZ v0.8.0 | [`CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR`](https://stellar.expert/explorer/testnet/contract/CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR) |
| Blend Capital v2 Pool | External DeFi | [`CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) |
| Native XLM SAC | External Asset | [`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |

### E2E, Smart Account & Adversarial Receipts ([`EVIDENCE.md`](EVIDENCE.md))

| Step / Check | Result / Ledger | Proof Link / Artifact |
| :--- | :--- | :--- |
| `TreasuryVault::deposit_float` (`500 XLM`) | `SUCCESS` | [`c93f7592...0817b94b`](https://stellar.expert/explorer/testnet/tx/c93f75926fda7300950fa90496df0d74299117dc52815e504a68ed840817b94b) |
| `TreasuryVault::deploy_idle_to_yield` (`200 XLM` → Blend v2) | `SUCCESS` | [`ebbaa40e...8e0b84f2`](https://stellar.expert/explorer/testnet/tx/ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2) |
| `EmployerSmartAccount::install_payroll_rule` (Rules #1 & #2) | `SUCCESS` (Rule #2 `#6333457`) | [`4521acf1...04caa`](https://stellar.expert/explorer/testnet/tx/4521acf13693c2dcc9c1761c1da630987785cf9ce62ca6f6a856022a6ad04caa) · [`a1a25838...2517`](https://stellar.expert/explorer/testnet/tx/a1a258386a5a0b3c493778a963b71b5ac91f26367315472680f387b93c2a2517) |
| **Rule #1 `SmartAccount` → `PayrollToken::confidential_transfer`** | `SUCCESS` (`#6333770`, Period #4) | [`a1523908...507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86) ([`phase4-audit-closure.json`](evidence/phase4-audit-closure.json)) |
| Rule #2 `SmartAccount` → `XlmSac::transfer` (`2,400`) | `SUCCESS` (`#6333473`, `spend=2400`) | [`672bfa8e...dab6c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7) ([`phase3-audit-live-tx.json`](evidence/phase3-audit-live-tx.json)) |
| Phase 1 Confidential Paydays (Periods 1–3: `2,400`/`2,400`/`2,600`) | `SUCCESS` (`C0`, `C1`, `C2`) | [`d1851166`](https://stellar.expert/explorer/testnet/tx/d185116604b03fa6f5ca0cf04842cf40c9ec2ce5f61de3ae284872cf9c811ed5) · [`a7ec8c80`](https://stellar.expert/explorer/testnet/tx/a7ec8c80480eb9e0dbb01c70bf9d0af2ac077c12d2f04e50112e7507a5741559) · [`46177261`](https://stellar.expert/explorer/testnet/tx/461772616b4176b5db50aa083a2bad2fbedd2c2db3862d2e61b27f4c8d494d44) |
| `IncomeVerifier::verify_income_proof` (`>= 6,000`, 14,592 B) | `SUCCESS` (`#6332358`) | [`3fae4833...d76b1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791) |
| Adversarial: `threshold=8000`, `amount=50000`, `attacker=100` | `#3604` · `false` · `false` · `InvalidAction` | [`phase2-qa-check.log`](evidence/phase2-qa-check.log) · [`phase2-vercel-prod-smoke.log`](evidence/phase2-vercel-prod-smoke.log) |

---

## How to run

- **Prerequisites:** Node.js 20+ (web app & prover); optional Rust + `wasm32v1-none` (contract tests) and Stellar CLI (re-deploy).
- **Environment Variables:** **None required** for default Stellar Testnet mode (`web/src/lib/contracts.ts` bakes in all 9 IDs and `https://soroban-testnet.stellar.org`). Optional override: `NEXT_PUBLIC_STELLAR_RPC_URL`.

```bash
# 1. Start zero-config Next.js app (SSR live Testnet telemetry)
cd web && npm install && npm run dev

# 2. Run 15 Rust unit & adversarial contract tests (15 passed, 0 failed)
cargo test --workspace

# 3. Optional: re-run full live Testnet deployment & E2E harness
./scripts/run-e2e-testnet.sh   # or .\scripts\run-e2e-testnet.ps1
```

**Read-Only Agent APIs (documented in [`SKILL.md`](SKILL.md)):**
```bash
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=2400"
curl "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=6000"
```

---

## Honest Limitations

1. **Non-ZK UltraHonk Flavor & Public Addresses:** `IncomeVerifier` (`ultrahonk_soroban_verifier v0.1.1`) verifies the non-ZK UltraHonk flavor (proof soundness holds; amount confidentiality relies on Grumpkin Pedersen commitments + circuit design while Stellar addresses remain public). Prover pins `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` (`{ keccak: true }`).
2. **Fixed `N = 3` Pay-Period Circuit:** `circuits/income_threshold/src/main.nr` is scoped to a fixed 3-period window for fast browser/serverless proving (~6–9s).
3. **Testnet Asset & Blend v2 Utilization:** `TreasuryVault` wraps Native XLM SAC for Friendbot reproducibility and active Blend v2 Testnet liquidity (SEP-41 asset-agnostic for USDC on Mainnet); Testnet borrow utilization yields smaller deltas than mainnet pools.
4. **Verifier Boundary:** `IncomeVerifier` executes full zero-bypass BN254 verification; supporting Testnet `OzVerifier` sets `allow_unregistered_testnet: true` pending OpenZeppelin v0.8.0's confidential client prover SDK so real Grumpkin commitments settle end-to-end.
5. **Phase 1 vs. Phase 4 Transfer Signers:** Phase 1's initial Periods 1–3 (`C0`–`C2`) were signed by the Employer G-account (`GBJRYB...IX6X`), while Phase 4's Period #4 (`a1523908...507a86`) was authorized directly by `EmployerSmartAccount` under Rule #1 (`__check_auth` → `PayrollPolicy::enforce`).

---

## License & Links

- **License:** [MIT License](LICENSE)
- **Live Web App:** [https://veilpay-dusky.vercel.app](https://veilpay-dusky.vercel.app) (`/`, `/app`, `/proof`, `/tutorial`)
- **Repository:** [https://github.com/JimmyOgb/VeilPay](https://github.com/JimmyOgb/VeilPay) · [Engineering Runbook (`AGENTS.md`)](AGENTS.md) · [Evidence Index (`EVIDENCE.md`)](EVIDENCE.md) · [Agent Spec (`SKILL.md`)](SKILL.md)
