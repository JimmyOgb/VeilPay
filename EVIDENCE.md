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
- **Current Total (Phase 10, all 7 crates):** **28 passed, 0 failed** (`0` Clippy warnings via `cargo clippy --workspace --all-targets -- -D warnings`) + **4/4** Grumpkin curve TypeScript tests (`cd web && npm test`).
  - `income-verifier` (v2): **9 passed, 0 failed** (includes `#3605` wash self-transfer, `#3606` mixed employers, `#3607` unregistered employer, `#3608` unauthorized admin)
  - `payroll-policy`: **4 passed, 0 failed**
  - `treasury-vault`: **4 passed, 0 failed**
  - `oz-verifier`: **4 passed, 0 failed**
  - `payroll-token`: **3 passed, 0 failed** (includes `exploit_regression_registered_withdraw_vk_blocks_empty_proof_drain`)
  - `oz-auditor`: **2 passed, 0 failed**
  - `oz-smart-account`: **2 passed, 0 failed**
- *(Phase 1 baseline: 15 passed across the 4 core contracts prior to adding `infra/` and `IncomeVerifier v2` suites.)*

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
- **Production URL:** [`https://veilpay-dusky.vercel.app`](https://veilpay-dusky.vercel.app) (`dpl_4ziLv1NABy1vojZ6jVJpbuYt2nrQ`, `next@15.5.31`)
- All 4 public HTML routes (`/`, `/app`, `/proof`, `/tutorial`) returned HTTP `200` unauthenticated.
- `GET /api/policy-check` returned live `allowed: true` (`2400`, 114ms) and `allowed: false` (`50000`, 32ms) from Stellar Testnet RPC.
- `GET /api/attestation` returned live `status: "verified"`, `threshold: 6000`, `periods: [1,2,3]`, `verified_at_ledger: 6332358`, and 3 anchored Grumpkin commitments.
- `POST /api/prove` generated a real **14,592-byte UltraHonk Keccak proof** in **6,609 ms** on Vercel serverless (using writable `/tmp/.bb-crs`), verified `ok=true` against live `IncomeVerifier` on Stellar Testnet RPC (ledger `6333300`).

## 6. Live Smart Account Delegated `PayrollPolicy::enforce` & TTL Extensions (`evidence/phase3-audit-live-tx.json`)
- **Install Rule #2 (`CallContract(XlmSac)` on `EmployerSmartAccount`):** [`a1a258386a5a0b3c493778a963b71b5ac91f26367315472680f387b93c2a2517`](https://stellar.expert/explorer/testnet/tx/a1a258386a5a0b3c493778a963b71b5ac91f26367315472680f387b93c2a2517) (ledger `#6333457`)
- **Fund `EmployerSmartAccount` (`50,000` stroops):** [`7fccfcc24b55c2a2c6d0b37a925f923a6d6cde56c00a45a5a30d24bb16e7b376`](https://stellar.expert/explorer/testnet/tx/7fccfcc24b55c2a2c6d0b37a925f923a6d6cde56c00a45a5a30d24bb16e7b376) (ledger `#6333462`)
- **Live Delegated `XlmSac::transfer(EmployerSmartAccount -> Contractor, 2400)` via `__check_auth` → `PayrollPolicy::enforce`:** [`672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7`](https://stellar.expert/explorer/testnet/tx/672bfa8ea1c2eaa1f811f97ffa1af42e1a03d9729be3e127b6060bd9dab6c5a7) (ledger `#6333473`, `SUCCESS`)
  - Mutated live on-chain `PayrollPolicy` state: `cached_cycle_spend = 2,400`, `remaining_cycle_budget = 7,600`, `spending_history_len = 1`.
- **Live Delegated Adversarial Rejections via `__check_auth` → `PayrollPolicy::enforce`:**
  - Over-cap transfer (`amount = 50,000 > 10,000`): rejected on-chain (`HostError: Error(Auth, InvalidAction)` wrapping `CycleSpendExceeded #3506`).
  - Unlisted attacker (`to = GAAAA...WHF, amount = 100`): rejected on-chain (`HostError: Error(Auth, InvalidAction)` wrapping `RecipientNotAllowed #3505`).
- **Contract TTL Extensions:** Extended all 7 VeilPay & OpenZeppelin v0.8.0 Testnet contract instances by `518,400` ledgers (~30 days).

## 7. Phase 4 Live Smart Account → `PayrollToken::confidential_transfer` (`evidence/phase4-audit-closure.json`)
- **Register `EmployerSmartAccount` on `PayrollToken` (Rule #0):** [`647d4cc3ba6f6136dde476ebc4faaaa415b7741d40f809edd0f3955b545d77bc`](https://stellar.expert/explorer/testnet/tx/647d4cc3ba6f6136dde476ebc4faaaa415b7741d40f809edd0f3955b545d77bc) (ledger `#6333767`, `SUCCESS`)
- **Fund `EmployerSmartAccount` on `PayrollToken` (`5,000` raw units):** [`28d3a08d06efc27226993c158998e615a74a996a0a544aed019e9b6cc7dcec94`](https://stellar.expert/explorer/testnet/tx/28d3a08d06efc27226993c158998e615a74a996a0a544aed019e9b6cc7dcec94) (ledger `#6333768`, `SUCCESS`)
- **Merge `EmployerSmartAccount` Pending Balance (Rule #0):** [`d83f72ceace2143e1ce1ecd005d4ac905e768b84ae0672b86d05d01e70122dcb`](https://stellar.expert/explorer/testnet/tx/d83f72ceace2143e1ce1ecd005d4ac905e768b84ae0672b86d05d01e70122dcb) (ledger `#6333769`, `SUCCESS`)
- **Live Delegated `PayrollToken::confidential_transfer(EmployerSmartAccount -> Contractor)` via `__check_auth` → `PayrollPolicy::enforce` (Rule #1) → `PayrollHooks::on_transfer` (Period #4):** [`a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86`](https://stellar.expert/explorer/testnet/tx/a152390874e268cbf09fac7f621e2e74dad54a029c816b3dc0c04411fd507a86) (ledger `#6333770`, `SUCCESS`)

## 8. Phase 6 & 7 Interactive Testnet Write Paths (`evidence/phase6-interactive-write-qa.log`, `evidence/phase7-prod-confidential-verify.log`)
- **Live Interactive `TreasuryVault::deposit_float` (`10 XLM` via ephemeral Friendbot sandbox):** [`7ae1419891096d009f5422144c04b155e4a495df9fb66131ae6917e3bf03a496`](https://stellar.expert/explorer/testnet/tx/7ae1419891096d009f5422144c04b155e4a495df9fb66131ae6917e3bf03a496) (ledger `#6345831`, `0.0000 XLM → 10.0000 XLM`).
- **Live Production Interactive `PayrollToken::confidential_transfer` (`2,400` units, genuine Grumpkin Pedersen commitment `C = v·G + r·H`, Period `#1` receipt `0 → 1`):** [`dda7363ae43a15d3c18a3fe14c675be55f2553896b733d43cad91185636d8d92`](https://stellar.expert/explorer/testnet/tx/dda7363ae43a15d3c18a3fe14c675be55f2553896b733d43cad91185636d8d92) (ledger `#6369707`, `SUCCESS`).

## 9. Phase 8 WASM `ContractCode` TTL Rescue & Code Hygiene (`evidence/phase8-wasm-ttl-verify.json`)
- Extended **all 7** deployed VeilPay & OpenZeppelin v0.8.0 WASM `ContractCode` entries by `+518,400` ledgers (~30 days, clearing Dec 29, 2026 by 20+ days), verified live via Soroban RPC `getLedgerEntries`.
- Deduplicated Grumpkin Pedersen curve arithmetic into [`web/src/lib/grumpkin.ts`](web/src/lib/grumpkin.ts) with `4/4` unit tests (`cd web && npm test`), eliminated Shadow DOM SSR blanks (`SsrNumber`), and tracked real ZK test fixtures under `circuits/income_threshold/fixtures/{vk,proof.bin}` for zero-`.env` fresh-clone `cargo test --workspace`.

## 10. Phase 9B `IncomeVerifier v2` & Client-Side Browser WASM Prover (`evidence/phase9-income-verifier-v2.json`)
- **Deployed `IncomeVerifier v2`:** [`CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB`](https://stellar.expert/explorer/testnet/contract/CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB) (WASM hash `4c4f4ae15e3681e3d3c2146c4b8cd3079ed150e04cb12134486926c8e5ad990c`, deploy tx [`f50bd516...7acfba`](https://stellar.expert/explorer/testnet/tx/f50bd51695ed392513d806ee303a3e08efbb40ba1d43a9085ac6cd97c17acfba)).
- **Registered KYB Employers (`"Meridian Labs Global"`):**
  - Employer G-Account (`GBJRYB...IX6X`): [`a50d9e99...83cf5`](https://stellar.expert/explorer/testnet/tx/a50d9e9941562ff2adae00857397933cfbf834fa1b4e48b604b38d3955283cf5)
  - `EmployerSmartAccount` (`CCOWUD...O6N`): [`7be64f4f...fb78f`](https://stellar.expert/explorer/testnet/tx/7be64f4ff0de7683d7c807a71e73f89aa9f816166779faeb157a8e76f10fb78f)
- **Live `IncomeVerifier v2::verify_income_proof` (`>= 6,000`, `14,592 B`):** [`6388b66e3ccb91e22bedbcfdad6af6c160e60deb6192dab3ec6706c05bfbc37a`](https://stellar.expert/explorer/testnet/tx/6388b66e3ccb91e22bedbcfdad6af6c160e60deb6192dab3ec6706c05bfbc37a) (ledger `#6386100`, `employer_verified: true`, `latest_receipt_ledger: #6332355`).
- **TTL Extensions (+518,400 ledgers / 30d):** Instance `liveUntilLedgerSeq = 6904505` ([`15b77fda...77fe`](https://stellar.expert/explorer/testnet/tx/15b77fda77cb322717011d9cda5a98a1dfff9d849aa4cb997e899294c57377fe)), WASM `ContractCode` `liveUntilLedgerSeq = 6904508` ([`d561c391...31fc`](https://stellar.expert/explorer/testnet/tx/d561c3910c923cffb4050831d73dd366d1360abf13801539b8f10b1785ed31fc)).
- **Live 5th Adversarial Check (Wash Self-Transfer `#3605`):** Seeded ephemeral wash account `GCTYVOQJZYNBLIKWDZO444Y6QAR7R6RIMXMZGCJK3TMEGVULUMMCFIPH` with 3 self-transfers on `PayrollToken`; live `simulateTransaction` on `IncomeVerifier v2` returned `HostError: Error(Contract, #3605)` (`SelfTransferNotAllowed`).
- **Client-Side Browser WASM Prover (`web/src/workers/prover.worker.ts`) & Latest Production Deploy:**
  - Verified live on [`https://veilpay-dusky.vercel.app`](https://veilpay-dusky.vercel.app) (`next@15.5.31`): desktop (`1440×900`) and mobile (`390×844`) across all 5 routes returned HTTP `200`, `0px` horizontal overflow, `0` console errors, and `0` orphaned units.
  - `/app` synthesized the `14,592 B` UltraHonk proof **100% locally in Browser WASM** (`Proved Locally in Browser WASM — Zero Server Witness Exposure`, `0` `POST /api/prove` requests) and rejected `threshold = 8000` locally (`0` `POST /api/prove` requests).

## 11. Phase 10 Security & Honesty Patch (`evidence/phase10-withdraw-lock.json`)
- **Locked Live Testnet `OzVerifier` (`CBD26Q...53MR`) for `CircuitType::Withdraw` (`1`) ONLY:** Registered `circuits/income_threshold/fixtures/vk` (`1,760 B`) via [`d31adb75b2622d4d79520bc31048b609d10325c71247afc6c3422cbceae5acc9`](https://stellar.expert/explorer/testnet/tx/d31adb75b2622d4d79520bc31048b609d10325c71247afc6c3422cbceae5acc9) (ledger `#6426285`, `SUCCESS`), leaving `CircuitType::Transfer` (`2`) unregistered so Testnet Interactive Mode `confidential_transfer` stays functional.
- **Extended `OzVerifier` Instance TTL (+518,400 ledgers / ~30d):** [`01110a5953531c5b6c6e6327ab5426bb6f41561fd5bb30a114d300c8c75e6c75`](https://stellar.expert/explorer/testnet/tx/01110a5953531c5b6c6e6327ab5426bb6f41561fd5bb30a114d300c8c75e6c75) (new `liveUntilLedgerSeq = 6944707`).
- **Live On-Chain Verification (`simulateTransaction`, ledger `#6426302`–`#6426303`):**
  - `OzVerifier::get_verification_key(Withdraw = 1)` → `1,760 B`
  - `OzVerifier::get_verification_key(Transfer = 2)` → `HostError: Error(Contract, #3401)` (unregistered)
  - `OzVerifier::verify_proof(Withdraw = 1, "", "")` → `false`
  - `OzVerifier::verify_proof(Transfer = 2, "", "")` → `true`
  - `PayrollToken::withdraw(deployer, deployer, 100, WithdrawData { proof: "" })` → `HostError: Error(Contract, #3506)` (`ConfidentialTokenError::InvalidProof`, empty-proof drain blocked on-chain).
- **Exploit-Regression Test & UI Hardening:** Added `exploit_regression_registered_withdraw_vk_blocks_empty_proof_drain` in `contracts/payroll-token/src/test.rs` (`28/28` workspace tests passing), replaced hardcoded `"near-zero"` Blend utilization copy with live utilization %, removed automatic silent fallback to `POST /api/prove` in favor of explicit user opt-in, and aligned landing page / Interactive Mode / `HonestLimitationsCard` disclosures.
