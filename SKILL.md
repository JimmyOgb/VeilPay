---
name: veilpay-verify
description: >-
  Verify VeilPay payroll policy limits (`PayrollPolicy::can_execute`) and on-chain
  BN254 UltraHonk ZK income attestations (`IncomeVerifier::get_attestation`) live
  against Stellar Testnet RPC with zero wallet or API keys.
---

# VeilPay Agent Verification Skill (`veilpay-verify`)

Use VeilPay's fail-closed JSON endpoints to verify whether a contractor payout satisfies on-chain Smart Account policy guardrails, or whether a remote contractor holds a verified on-chain ZK Proof of Income attestation on Stellar Testnet.

## Deployed Testnet Anchors (`deployments/testnet.json`)
- **Live Production URL:** `https://veilpay-dusky.vercel.app`
- **Network:** Stellar Testnet (`https://soroban-testnet.stellar.org`)
- **PayrollPolicy:** `CBPPPF5H74TPYH67562DYMHWFMNYIE7PDWT2X74VGOORCC3CXQV2F2SF`
- **EmployerSmartAccount:** `CCOWUDXJVLNLCGEBDJVKTFH44XJ62SP5LOHOH36LJDY67TNK4QTU7O6N` (Rule ID `1`)
- **IncomeVerifier v2:** `CA5JCBBV5V2FQ2LMUWXARH7BB5BAVAC7AERFHQ3KSRQFKC2XGMBGOKKB`
- **PayrollToken:** `CBWXBEQTH3ZJXVU3F4NVZJKUJKSKYUDNMQ2OIE23KLCJ4ZCXVHPA3LBR`
- **Demo Contractor:** `GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S`

## 1. Check Payroll Policy Guardrail (`GET /api/policy-check`)

Simulates `PayrollPolicy::can_execute(smart_account, 1, recipient, amount)` live against Stellar Testnet RPC. Note: in live enforcement, Rule #1 enforces recipient allowlisting on encrypted `PayrollToken::confidential_transfer`, while Rule #2 enforces rolling 10,000-unit spend caps on plaintext flows.

```bash
# Allowed contractor within rolling cycle cap (returns allowed: true, status: "verified")
curl -s "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=2400"

# Over-cap attempt (returns allowed: false, status: "failed")
curl -s "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&amount=50000"

# Unlisted attacker (returns allowed: false, status: "failed")
curl -s "https://veilpay-dusky.vercel.app/api/policy-check?recipient=GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF&amount=100"
```

## 2. Check On-Chain ZK Income Attestation (`GET /api/attestation`)

Reads `IncomeVerifier::get_attestation(recipient, threshold)` and the anchored `PayrollToken` Grumpkin commitments live from Stellar Testnet RPC.

```bash
# Verified attestation (returns status: "verified", employer, employer_verified, employer_label, latest_receipt_ledger, verified_at_ledger, anchored_commitments[])
curl -s "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=6000"

# Unverified threshold (returns status: "unverified", attestation: null)
curl -s "https://veilpay-dusky.vercel.app/api/attestation?recipient=GDUVERX6GQQBYEOKXQK2ZKWX36AJ3FXVRYY35INZIREZUJWGCTLWIA6S&threshold=8000"
```

## Fail-Closed Guarantees
- Invalid Stellar addresses or non-integer amounts/thresholds return HTTP `400` with `status: "failed"`.
- Upstream Stellar Testnet RPC errors return HTTP `502` with `status: "failed"`—never cached or fabricated responses.
