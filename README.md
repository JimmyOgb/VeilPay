# VeilPay

**Private global payroll on Stellar with live Blend Capital v2 treasury float yield, OpenZeppelin v0.8.0 Smart Account guardrails, and one-click BN254 UltraHonk ZK Proof of Income.**

| Field | Value |
| :--- | :--- |
| **Live URL** | [https://veilpay-dusky.vercel.app](https://veilpay-dusky.vercel.app) |
| **Demo Video URL** | `[TO VERIFY]` |
| **Network & RPC** | Stellar Testnet (`https://soroban-testnet.stellar.org`, Protocol 30 BN254) |
| **Verified ZK Attestation Tx** | [`3fae4833...d76b1791`](https://stellar.expert/explorer/testnet/tx/3fae483323a82019366f667ae389bb8c7f2d46629c577d12d91d8e9cd76b1791) |
| **Live Blend v2 Yield Supply Tx** | [`ebbaa40e...8e0b84f2`](https://stellar.expert/explorer/testnet/tx/ebbaa40ecda9c0b3199cbe1085a90d513bd1f5f67024870813cd038b8e0b84f2) |

---

## 1. Why VeilPay Wins & Load-Bearing Sponsor Fit

Global teams paying international contractors face three painful tradeoffs: traditional wires and EOR platforms take **3–7% in FX/wire fees**, public stablecoin payroll **leaks every employee's salary on-chain**, and remote workers are stuck with **forgeable PDF paystubs** that landlords, banks, and visa desks routinely reject.

VeilPay connects four 2026 Stellar primitives into one load-bearing system—remove any one and the core flow breaks:

| Stellar 2026 Primitive | Load-Bearing Role in VeilPay | What Breaks If Removed | Exact Repo Location |
| :--- | :--- | :--- | :--- |
| **OpenZeppelin v0.8.0 Confidential Tokens** | Hides salary amounts on-chain while `Hooks::on_transfer` atomically logs immutable 64-byte Grumpkin Pedersen commitments per pay period. | Every contractor's exact salary leaks publicly on-chain, making real-world payroll unusable. | [`contracts/payroll-token/src/lib.rs`](contracts/payroll-token/src/lib.rs) |
| **Blend Capital v2 Yield Pool** | Routes idle plain SEP-41 treasury float into the live Blend v2 Testnet pool until payday, recalling liquidity automatically when payroll runs. | Company treasury cash sits idle at 0% and VeilPay loses its 10% yield-share revenue stream. | [`contracts/treasury-vault/src/lib.rs`](contracts/treasury-vault/src/lib.rs), [`contracts/treasury-vault/src/yield_adapter.rs`](contracts/treasury-vault/src/yield_adapter.rs) |
| **OpenZeppelin v0.8.0 Smart Accounts & Policies** | Enforces rolling cycle spend caps (`max_cycle_spend`, `cycle_ledgers`) and an explicit recipient allowlist on `EmployerSmartAccount`. | A compromised payroll runner or bug could drain the treasury to an unlisted address. | [`contracts/payroll-policy/src/lib.rs`](contracts/payroll-policy/src/lib.rs), [`infra/oz-smart-account/src/lib.rs`](infra/oz-smart-account/src/lib.rs) |
| **Protocol 30 BN254 + Noir UltraHonk Verifier** | Verifies `sum(period_1..3) >= threshold` natively on-chain via `ultrahonk_soroban_verifier v0.1.1` against commitments read directly from `PayrollToken`. | Workers are forced back to forgeable PDF paystubs or must expose their exact private salaries. | [`contracts/income-verifier/src/lib.rs`](contracts/income-verifier/src/lib.rs), [`circuits/income_threshold/src/main.nr`](circuits/income_threshold/src/main.nr) |

### Sustainable Business Model & Willingness to Pay
- **Employers (B2B SaaS + Yield Share):** Flat **$10/active contractor/month** + **10% share of Blend v2 treasury float yield**—saving global teams **80%+** vs. 3–7% international wire/FX fees while keeping salaries confidential on-chain.
- **Verifiers (Landlords, Lenders, Visa Desks):** Pay-per-verification API (**$0.50–$2.00/attestation**, x402-ready) for cryptographically anchored income proofs instead of forgeable PDF paystubs.

---

## 2. How a Judge Verifies Everything in Under 3 Minutes

### A. 60-Second Zero-Wallet Web Verification
All 9 deployed Testnet contract IDs and `https://soroban-testnet.stellar.org` are baked into [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts) (synced from [`deployments/testnet.json`](deployments/testnet.json))—zero `.env` setup required:

```bash
cd web && npm install && npm run dev
```

1. **Open `/` (Plain-Language Overview & Live Telemetry):** Inspect live Testnet RPC reads from `TreasuryVault` (`500.0000 XLM` deposited, `200.0000 XLM` earning yield in Blend v2), `PayrollToken` (`3 Periods`), and `IncomeVerifier` (latest verified attestation ledger).
2. **Open `/tutorial` (60-Second Judge Walkthrough):** Step-by-step timed guide with direct links and copy-paste agent API commands.
3. **Open `/app` (Employer & Contractor Console — Read-Only Explorer Mode):**
   - **Employer Tab:** Inspect live `TreasuryVault` balances, Blend v2 float, `PayrollPolicy` guardrails (`max_cycle_spend = 10,000`, `cycle_ledgers = 17,280`), and Period 1–3 encrypted receipts. Optionally connect **Varial (Freighter)** or **MetaMask (Stellar Snap)** to sign live writes.
   - **Contractor Private Inbox Tab (`Adaeze Okonkwo — Senior Protocol Engineer`):** Inspect live on-chain Grumpkin commitments (`C0, C1, C2`), choose a threshold (e.g. `>= 6,000`), click **Generate Real UltraHonk Proof** (runs pinned `@noir-lang/noir_js@1.0.0-beta.9` + `@aztec/bb.js@0.87.0` live via `/api/prove`), and send it straight to `/proof`.
4. **Open `/proof` (Zero-Wallet ZK Verifier & "Try to Break It" Panel):**
   - Click **Verify On-Chain via Soroban RPC** to run a live `simulateTransaction` BN254 UltraHonk verification against `IncomeVerifier` (`CBGGU7...STAT5`) with zero wallet.
   - Click **Run All 4 Live Checks** to trigger real Testnet rejections:
     - `PayrollPolicy::can_execute(contractor, 2400)` → `true`
     - `PayrollPolicy::can_execute(contractor, 50000)` → `false` (blocked by `max_cycle_spend`)
     - `PayrollPolicy::can_execute(attacker, 100)` → `false` (blocked by `allowed_recipients`)
     - `IncomeVerifier::verify_income_proof(..., threshold=8000)` → **`HostError: Error(Contract, #3604)` (`InvalidProof`)**

### B. Live AI Agent JSON Endpoints (See [`SKILL.md`](SKILL.md))
```bash
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=2400"
curl "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=50000"
curl "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=6000"
```

### C. Re-Run Full Live Testnet E2E Script (Optional)
```powershell
.\scripts\run-e2e-testnet.ps1
```
```bash
./scripts/run-e2e-testnet.sh
```

---

## 3. Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend & Agent Surface (web/ - Next.js)"]
        UI["Routes: /, /app, /proof, /tutorial"]
        AgentAPI["Agent JSON APIs: /api/policy-check, /api/attestation"]
        Prover["/api/prove (Noir 1.0.0-beta.9 + bb.js 0.87.0 Keccak)"]
    end

    subgraph OnChain["Stellar Testnet (Soroban Protocol 30)"]
        Vault["TreasuryVault (SEP-41 Float)"]
        Blend["Blend Capital v2 Pool (Live Yield)"]
        SA["EmployerSmartAccount (OZ v0.8.0)"]
        Policy["PayrollPolicy (Rolling Cap + Allowlist)"]
        Token["PayrollToken (OZ v0.8.0 Confidential + Receipt Hooks)"]
        Verifier["IncomeVerifier (BN254 UltraHonk v0.1.1)"]
    end

    UI -->|"Live simulateTransaction (Zero-Wallet)"| Vault
    UI -->|"Live simulateTransaction (Zero-Wallet)"| Policy
    UI -->|"Live simulateTransaction (Zero-Wallet)"| Token
    UI -->|"Live simulateTransaction (Zero-Wallet)"| Verifier
    AgentAPI -->|"Fail-Closed Live RPC"| Policy
    AgentAPI -->|"Fail-Closed Live RPC"| Verifier
    UI -->|"Private Witness"| Prover
    Prover -->|"14,592-byte UltraHonk Proof"| UI
    Vault <-->|"supply / withdraw"| Blend
    Vault -->|"fund_payroll_account"| Token
    SA -->|"install_payroll_rule"| Policy
    Verifier -->|"get_receipt(employee, 1..3)"| Token
```

- **Trust Boundary:** Private salary witnesses (`amounts`, `blindings`) never touch on-chain storage; contracts hold only commitments, vault accounting, policy rules, and the pinned 1,760-byte UltraHonk VK.
- **Anchored Public Inputs:** `IncomeVerifier` reads `C0, C1, C2` directly from `PayrollToken` storage via cross-contract call so provers cannot supply forged commitments.
- **Fail-Closed Everywhere:** UI routes and `/api/*` endpoints surface explicit `verified`, `live`, `failed`, or `unverified` states and never fall back to mock data.

---

## 4. Rubric Alignment Matrix

| Judging Criterion (Weight) | Verified VeilPay Deliverable | Exact Repo Location |
| :--- | :--- | :--- |
| **Working Product (30 pts)** | 9 live Testnet contracts (4 core + 3 OZ v0.8.0 + Blend v2 + XLM SAC), live Blend v2 supply tx, live BN254 UltraHonk verify tx, 4-route zero-wallet web app (`/`, `/app`, `/proof`, `/tutorial`), and 3 live API routes (`/api/prove`, `/api/policy-check`, `/api/attestation`). | [`deployments/testnet.json`](deployments/testnet.json), [`web/src/lib/contracts.ts`](web/src/lib/contracts.ts), [`web/src/app/`](web/src/app/) |
| **Innovation (25 pts)** | Bridges OZ v0.8.0 `ConfidentialToken` Grumpkin commitments (`Hooks::on_transfer`) directly into a Noir BN254 UltraHonk `IncomeVerifier` on Stellar Protocol 30, backed by live Blend v2 treasury yield. | [`circuits/income_threshold/src/main.nr`](circuits/income_threshold/src/main.nr), [`contracts/payroll-token/src/lib.rs`](contracts/payroll-token/src/lib.rs), [`contracts/income-verifier/src/lib.rs`](contracts/income-verifier/src/lib.rs) |
| **Market Fit (25 pts)** | Dual-sided B2B SaaS ($10/contractor/mo + 10% Blend v2 yield share) + x402-ready Verifier API ($0.50–$2/attestation) solving 3–7% wire fees, salary leaks, and forgeable paystubs. | [`web/src/app/page.tsx`](web/src/app/page.tsx), [`SKILL.md`](SKILL.md) |
| **Code Quality (20 pts)** | 8/8 passing Rust unit + adversarial tests, strict TypeScript + ESLint, automated `390x844` mobile & live RPC QA logs in `evidence/`, MIT `LICENSE`, and transparent disclosures. | [`contracts/`](contracts/), [`EVIDENCE.md`](EVIDENCE.md), [`evidence/`](evidence/) |

---

## 5. Deployed Testnet Contracts & Live Proof Artifacts

See [`EVIDENCE.md`](EVIDENCE.md) for the complete ledger receipt table, `cargo test` output, and automated Phase 2 browser QA log (`evidence/phase2-qa-check.log`).

| Contract | Testnet Contract ID | Explorer |
| :--- | :--- | :--- |
| `TreasuryVault` | `CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CAPR24OYSJDK7GCYIYLOYJ3BCLFDOA6NRDZEQHGXK4CATFKG2RLROGUD) |
| `PayrollToken` | `CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR) |
| `PayrollPolicy` | `CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF) |
| `IncomeVerifier` | `CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBGGU7TZBYAEE6BLBWJGKU7GMNMJDNZOCCGKPQBOH7DU5A4V4FNSTAT5) |
| `EmployerSmartAccount` | `CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N) |
| `OzAuditor` | `CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDKRKFGAOPBDF2RT27CEQP5QUYMT6G2MP466PZ573VYHHQDYQXMC7BAX) |
| `OzVerifier` | `CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CBD26QM3S5UQZO42RGRYEAC42OFSAIIOCBKY43NZJUTIWU3UYICC53MR) |
| Blend Capital v2 Pool | `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF) |
| Native XLM SAC | `CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC` | [Stellar Expert](https://stellar.expert/explorer/testnet/contract/CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC) |

---

## 6. Transparent Scope & Security Disclosures (Known Limitations)

1. **Underlying Asset & Live Blend v2 Pool Choice:** On Stellar Testnet, `TreasuryVault` wraps the **Native XLM SAC** (`CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC`) because it is an active reserve on Blend Capital v2 Testnet Pool `CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF`. `TreasuryVault` and `PayrollToken` accept any plain SEP-41 asset (e.g., USDC SAC on Mainnet) via constructor without code changes.
   - **Exact 1:1 Unit Scaling:** Native XLM SAC uses 7 decimals (`1 XLM = 10,000,000 stroops`). In Phase 1 E2E, `deposit_float` deposited `5,000,000,000` stroops (`500.0000 XLM`), `deploy_idle_to_yield` supplied `2,000,000,000` stroops (`200.0000 XLM`) to Blend v2, and `fund_payroll_account` moved `10,000` raw stroops (`0.0010 XLM`) into `PayrollToken`. The confidential transfers (`2,400 / 2,400 / 2,600`), `PayrollPolicy::max_cycle_spend` (`10,000`), and `IncomeVerifier` threshold (`6,000`) use those exact raw integer units (1 payroll unit = `$1` USD-equivalent in the demo).
2. **Pinned Noir / Barretenberg WASM Toolchain:** `IncomeVerifier` uses `ultrahonk_soroban_verifier v0.1.1` (expecting a 1,760-byte Keccak VK and 14,592-byte non-ZK UltraHonk proof). Both [`scripts/zk/build_and_prove.mjs`](scripts/zk/build_and_prove.mjs) and [`web/src/app/api/prove/route.ts`](web/src/app/api/prove/route.ts) pin `@noir-lang/noir_js@1.0.0-beta.9` and `@aztec/bb.js@0.87.0` with `{ keccak: true }` for exact binary compatibility. Note that `ultrahonk_soroban_verifier v0.1.1` verifies the non-ZK UltraHonk flavor (proof soundness holds; zero-knowledge blinding upgrades cleanly once ZK-UltraHonk lands on-chain).
3. **Zero-Bypass `IncomeVerifier` vs. Testnet `OzVerifier` & Smart Account Boundary:**
   - `IncomeVerifier` (`CBGGU7...STAT5`) executes **full, zero-bypass BN254 UltraHonk verification** on-chain against commitments stored in `PayrollToken`.
   - `OzVerifier` (`CBD26Q...53MR`, backing `PayrollToken` confidential transfers) was deployed with `allow_unregistered_testnet: true` on Testnet pending OpenZeppelin's off-chain confidential client prover SDK.
   - Sender and recipient Stellar addresses are public on-chain; only transfer amounts are hidden via Grumpkin Pedersen commitments.
   - `EmployerSmartAccount` (`CCOWUD...O6N`) installed `PayrollPolicy` rule #1 live on Testnet and passes live `PayrollPolicy::can_execute` checks; Phase 1 E2E `confidential_transfer` calls were signed by the regular Employer G-account (`GBJRYB...IX6X`), while full `PayrollPolicy::enforce` state transitions (rolling cycle eviction, `RecipientNotAllowed`, `CycleSpendExceeded`) are verified in `cargo test`.

---

## 7. Zero-Config Local Run & Verified Test Suite

```bash
# 1. Rust unit & adversarial tests (observed: 8 passed, 0 failed)
cargo test --workspace

# 2. Next.js zero-config frontend
cd web
npm install
npm run lint
npm run typecheck
npm run build
npm run dev

# 3. Deploy to Vercel
cd web && vercel --prod
```

Licensed under the [MIT License](LICENSE).
