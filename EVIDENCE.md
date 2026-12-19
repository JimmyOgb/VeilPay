# VeilPay — Verifiable Proof & QA Evidence (`EVIDENCE.md`)

All contract IDs, transaction hashes, test outputs, and browser QA checks below were observed directly against Stellar Testnet (`https://soroban-testnet.stellar.org`) and the local build.

## 1. Live Stellar Testnet Transactions (`evidence/phase1-testnet-e2e.json`)

| Step | Contract & Method | Live Testnet Transaction Hash |
| :--- | :--- | :--- |
| 1a | `TreasuryVault::deposit_float` (`5,000,000,000` stroops = 500 XLM) | [`c93f75926fda7300950fa90496df0d74299117dc52815e504a68ed840817b94b`](https://stellar.expert/explorer/testnet/tx/c93f75926fda7300950fa90496df0d74299117dc52815e504a68ed840817b94b) |
| 1b | `TreasuryVault::deploy_idle_to_yield` (`2,000,000,000` stroops → Blend v2 Pool) | [`ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2`](https://stellar.expert/explorer/testnet/tx/ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2) |
| 2 | `EmployerSmartAccount::install_payroll_rule` (`PayrollPolicy` rule #1) | [`4521acf13693c2dcc9c1761c1da630987785cf9ce62ca6f6a856022a6ad04caa`](https://stellar.expert/explorer/testnet/tx/4521acf13693c2dcc9c1761c1da630987785cf9ce62ca6f6a856022a6ad04caa) |
| 3a | `PayrollToken::register` (Employer `GBJRYB...IX6X`) | [`31505315b2a07fb8aef46c03c8d638bfd21fd0596acd83bdfbe34e7a3afb2c29`](https://stellar.expert/explorer/testnet/tx/31505315b2a07fb8aef46c03c8d638bfd21fd0596acd83bdfbe34e7a3afb2c29) |
| 3b | `PayrollToken::register` (Contractor `GDUVER...IA6S`) | [`225800a7daf1ad1adbc64043c4e8df873b4c3353c4b2e9ccfba15dc44171f645`](https://stellar.expert/explorer/testnet/tx/225800a7daf1ad1adbc64043c4e8df873b4c3353c4b2e9ccfba15dc44171f645) |
| 3c | `TreasuryVault::fund_payroll_account` (`10,000` raw units) | [`22961b581bb13e48d73faf0044b765d70705b6fc7508a0c49421b582a990c0a7`](https://stellar.expert/explorer/testnet/tx/22961b581bb13e48d73faf0044b765d70705b6fc7508a0c49421b582a990c0a7) |
| 3d | `PayrollToken::merge` (Employer) | [`0ecf44a8e21bd8e23f471e202622bd1c86dd89c453da5929d2424f098b1821b1`](https://stellar.expert/explorer/testnet/tx/0ecf44a8e21bd8e23f471e202622bd1c86dd89c453da5929d2424f098b1821b1) |
| 3e | `PayrollToken::confidential_transfer` Period 1 (`2,400` units) | [`d185116604b03fa6f5ca0cf04842cf40c9ec2ce5f61de3ae284872cf9c811ed5`](https://stellar.expert/explorer/testnet/tx/d185116604b03fa6f5ca0cf04842cf40c9ec2ce5f61de3ae284872cf9c811ed5) |
| 3f | `PayrollToken::confidential_transfer` Period 2 (`2,400` units) | [`a7ec8c80480eb9e0dbb01c70bf9d0af2ac077c12d2f04e50112e7507a5741559`](https://stellar.expert/explorer/testnet/tx/a7ec8c80480eb9e0dbb01c70bf9d0af2ac077c12d2f04e50112e7507a5741559) |
| 3g | `PayrollToken::confidential_transfer` Period 3 (`2,600` units) | [`461772616b4176b5db50aa083a2bad2fbedd2c2db3862d2e61b27f4c8d494d44`](https://stellar.expert/explorer/testnet/tx/461772616b4176b5db50aa083a2bad2fbedd2c2db3862d2e61b27f4c8d494d44) |
| 5 | `IncomeVerifier::verify_income_proof` (BN254 UltraHonk `>= 6,000`) | [`3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791) |

## 2. Live Adversarial Rejections Verified On-Chain
- `PayrollPolicy::can_execute(contractor, 2400)` → `true`
- `PayrollPolicy::can_execute(contractor, 50000)` → `false` (exceeds `max_cycle_spend = 10,000`)
- `PayrollPolicy::can_execute(attacker, 100)` → `false` (unlisted recipient)
- `IncomeVerifier::verify_income_proof(..., threshold=8000)` → `HostError: Error(Contract, #3604)` (`InvalidProof`)

## 3. Rust Workspace Test Suite (`cargo test --workspace`)
- `income-verifier`: **2 passed, 0 failed**
- `payroll-policy`: **2 passed, 0 failed**
- `payroll-token`: **2 passed, 0 failed**
- `treasury-vault`: **2 passed, 0 failed**
- **Total:** **8 passed, 0 failed**

## 4. Phase 2 Frontend & API Chaos QA Gate (`evidence/phase2-qa-check.log`)
Automated verification covering:
- `npm run lint`, `npm run typecheck`, `npm run build` in `web/`
- Live HTTP & headless browser checks across `/`, `/app`, `/proof`, and `/tutorial` at desktop (`1440x900`) and mobile (`390x844`) viewports confirming:
  - Zero console errors and zero uncaught page errors
  - Zero stuck loading states
  - Zero horizontal overflow (`scrollWidth <= innerWidth` at `390x844`)
  - Live fail-closed responses from `/api/policy-check` and `/api/attestation`
  - Live Testnet RPC rejections in the "Try to Break It" panel (`Error(Contract, #3604)`, `false`, `false`)

See [`evidence/phase2-qa-check.log`](evidence/phase2-qa-check.log) for raw observed output.

## 5. Live Vercel Production Verification (`evidence/phase2-vercel-prod-smoke.log`)
- **Production URL:** [`https://veilpay-dusky.vercel.app`](https://veilpay-dusky.vercel.app) (`dpl_7nuZbc1sXimxbJT3XhfeAkMjpjrU`, `next@15.5.31`)
- All 4 public HTML routes (`/`, `/app`, `/proof`, `/tutorial`) returned HTTP `200`.
- `GET /api/policy-check` returned live `allowed: true` (`2400`, 102ms) and `allowed: false` (`50000`, 31ms) from Stellar Testnet RPC.
- `GET /api/attestation` returned live `status: "verified"`, `threshold: 6000`, `periods: [1,2,3]`, `verified_at_ledger: 6332358`, and 3 anchored Grumpkin commitments.
- `POST /api/prove` generated a real **14,592-byte UltraHonk Keccak proof** in **6,579 ms** on Vercel serverless (using writable `/tmp/.bb-crs`), verified `ok=true` against live `IncomeVerifier` on Stellar Testnet RPC (ledger `6332909`).
