# AGENTS.md — VeilPay Automated Judge & Engineering Runbook

This repository contains **VeilPay** (Stellar Hacks: Full Orbit). All 9 deployed Testnet contract IDs and the default `https://soroban-testnet.stellar.org` RPC URL are committed in [`deployments/testnet.json`](deployments/testnet.json) and baked into [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts) so automated agents and judges can verify every layer with zero `.env` setup.

## 1. Repository Layout
- `contracts/treasury-vault/` — Plain SEP-41 treasury float vault + live Blend Capital v2 yield adapter.
- `contracts/payroll-token/` — OpenZeppelin `stellar-confidential` v0.8.0 token with immutable receipt hooks.
- `contracts/payroll-policy/` — OpenZeppelin `stellar-accounts` v0.8.0 policy enforcing rolling cycle spend caps & recipient allowlists.
- `contracts/income-verifier/` — On-chain BN254 UltraHonk verifier (`ultrahonk_soroban_verifier v0.1.1`) anchored to `PayrollToken` receipts.
- `infra/` — Deployed OpenZeppelin v0.8.0 support contracts (`oz-auditor`, `oz-verifier`, `oz-smart-account`).
- `circuits/income_threshold/` — Noir circuit proving `sum(amounts[0..3]) >= threshold` against Grumpkin Pedersen commitments.
- `scripts/zk/` — Pinned `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` (`{ keccak: true }`) prover & XDR encoder.
- `scripts/run-e2e-testnet.ps1` / `.sh` — One-command live Stellar Testnet deployment + 5-step E2E proof harness.
- `deployments/testnet.json` & `evidence/` — Live deployed contract IDs, Phase 1 Testnet tx receipts, and Phase 2 QA logs.
- `web/` — Next.js 15 + TypeScript + Tailwind frontend (`/`, `/app`, `/proof`, `/tutorial`, `/api/prove`, `/api/policy-check`, `/api/attestation`).
- `SKILL.md` — Agent skill spec for calling VeilPay's live JSON verification endpoints.

## 2. Exact Verification Commands

### Run Rust Unit & Adversarial Tests (8 tests)
```bash
cargo test --workspace
```

### Build Soroban WASM Artifacts
```bash
stellar contract build
```

### Re-Run Full Live Stellar Testnet Deployment & E2E Proofs
```powershell
.\scripts\run-e2e-testnet.ps1
```
```bash
./scripts/run-e2e-testnet.sh
```

### Run Frontend Quality Gates & Dev Server
```bash
cd web
npm install
npm run lint
npm run typecheck
npm run build
npm run dev
```

## 3. Zero-Wallet Live Verification Endpoints
Live production URL: **https://veilpay-dusky.vercel.app** (or `http://localhost:3000` locally):
- `GET /` — Plain-language landing page + live Stellar Testnet telemetry + load-bearing sponsor matrix.
- `GET /tutorial` — 60-second step-by-step judge walkthrough.
- `GET /app` — Read-Only Live Testnet Explorer (plus Varial / Freighter and MetaMask Stellar Snap support) + Contractor Private Inbox with real Noir UltraHonk proof generation + inline Try-to-Break-It checks.
- `GET /proof` — Zero-wallet live `simulateTransaction` verification against `IncomeVerifier` (`CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5`) and 4 live adversarial checks.
- `POST /api/prove` — Executes pinned `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` (`{ keccak: true }`).
- `GET /api/policy-check?recipient=<G...>&amount=<int>` — Fail-closed live Testnet RPC check against `PayrollPolicy::can_execute`.
- `GET /api/attestation?recipient=<G...>&threshold=<u64>` — Fail-closed live Testnet RPC read of `IncomeVerifier::get_attestation` + `PayrollToken::get_receipt`.
