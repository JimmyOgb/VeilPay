# AGENTS.md — VeilPay Engineering Runbook

This repository contains **VeilPay**. All 9 deployed Stellar Testnet contract IDs and the default `https://soroban-testnet.stellar.org` RPC URL are committed in [`deployments/testnet.json`](deployments/testnet.json) and baked into [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts) so the project builds and runs with zero `.env` setup.

## 1. Repository Layout
- `contracts/treasury-vault/` — Plain SEP-41 treasury float vault + live Blend Capital v2 yield adapter (`deposit_float` open to any funded Testnet signer; yield/payroll funding admin-scoped).
- `contracts/payroll-token/` — OpenZeppelin `stellar-confidential` v0.8.0 token with immutable receipt hooks (`PayrollHooks::on_transfer`).
- `contracts/payroll-policy/` — OpenZeppelin `stellar-accounts` v0.8.0 policy enforcing recipient allowlisting on encrypted `confidential_transfer` (Rule #1) and rolling 10,000-unit spend caps on plaintext flows (Rule #2).
- `contracts/income-verifier/` — On-chain BN254 UltraHonk verifier v2 (`ultrahonk_soroban_verifier v0.1.1`) anchored to `PayrollToken` receipts with KYB employer registry, anti-wash rejection (`#3605`), and latest receipt recency.
- `infra/` — Deployed OpenZeppelin v0.8.0 support contracts (`oz-auditor`, `oz-verifier` with `Withdraw` VK locked on Testnet while `Transfer` stays open pending OZ v0.8.0's client prover SDK, and `oz-smart-account`).
- `circuits/income_threshold/` — Noir circuit proving `sum(amounts[0..3]) >= threshold` against Grumpkin Pedersen commitments.
- `scripts/zk/` — Pinned `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` (`{ keccak: true }`) prover & XDR encoder.
- `scripts/run-e2e-testnet.ps1` / `.sh` — Live Stellar Testnet deployment + 5-step E2E harness.
- `deployments/testnet.json` & `evidence/` — Live deployed contract IDs, Testnet tx receipts (`phase1`–`phase10`), and QA logs.
- `web/` — Next.js 15 (`next@15.5.31`) + TypeScript + Tailwind frontend (`/`, `/app`, `/proof`, `/tutorial`, `/api/prove`, `/api/policy-check`, `/api/attestation`), browser WASM Web Worker prover (`web/src/workers/prover.worker.ts`), SSR-safe numeric display (`SsrNumber`), and Interactive Testnet Console (`InteractiveConsole`, `web/src/lib/interactive.ts`, `@stellar/varial-sdk`).
- `SKILL.md` — API specification for calling VeilPay's live JSON verification endpoints.

## 2. Build, Test & Run Commands

### Single Command to Start the Demo (Zero `.env` Required)
```bash
git clone https://github.com/JimmyOgb/VeilPay && cd VeilPay/web && npm install && npm run dev
```

### Run Frontend Quality Gates & Dev Server (From Existing Clone)
```bash
cd web
npm install
npm run lint
npm run typecheck
npm run build
npm run dev
```

### Run Rust Unit & Adversarial Tests (28 tests)
```bash
cargo test --workspace
```

### Build Soroban WASM Artifacts
```bash
stellar contract build
```

### Re-Run Full Live Stellar Testnet Deployment & E2E Script (Optional)
```powershell
.\scripts\run-e2e-testnet.ps1
```
```bash
./scripts/run-e2e-testnet.sh
```

## 3. Application Routes & API Endpoints
Live deployment: **https://veilpay-dusky.vercel.app** (or `http://localhost:3000` locally):
- `GET /` — Plain-language overview, live Stellar Testnet telemetry (`4` anchored receipts `C0–C3`, live Blend v2 yield), and 9-contract registry.
- `GET /tutorial` — 60-second walkthrough with copyable `curl` and CLI verification commands.
- `GET /app` — Mode toggle between **Read-Only Explorer** (live vault, Blend v2 yield, `PayrollPolicy`, `4` receipts, Contractor Private Inbox with client-side browser WASM Noir UltraHonk proof generation + explicit opt-in `POST /api/prove` fallback only if WASM fails) and **Interactive Testnet Console** (`@stellar/varial-sdk` or 1-click in-memory Friendbot account for live `TreasuryVault::deposit_float` writes, permissionless `PayrollToken::confidential_transfer`, and live `PayrollPolicy::can_execute` check).
- `GET /proof` — Zero-wallet live `simulateTransaction` verification against `IncomeVerifier v2` (`CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB`) with employer KYB provenance, receipt recency, and 5 pre-populated SSR adversarial guardrail checks.
- `POST /api/prove` — Explicit opt-in serverless fallback prover executing pinned `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` (`{ keccak: true }`) with `/tmp/.bb-crs` and `maxDuration = 60`.
- `GET /api/policy-check?recipient=<G...>&amount=<int>` — Fail-closed live Testnet RPC check against `PayrollPolicy::can_execute`.
- `GET /api/attestation?recipient=<G...>&threshold=<u64>` — Fail-closed live Testnet RPC read of `IncomeVerifier::get_attestation` + `PayrollToken::get_receipt`.
