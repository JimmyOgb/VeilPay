#!/usr/bin/env bash
set -euo pipefail

EMPLOYER_KEY="${1:-deployer}"
CONTRACTOR_KEY="${2:-freelancer}"
NETWORK="${3:-testnet}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

XLM_SAC="CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"
BLEND_V2_POOL="CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF"
ATTACKER_ADDR="GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"

echo "============================================================"
echo " VeilPay — Live Stellar Testnet Deployment & E2E Proof"
echo "============================================================"

echo "[0/6] Generating Noir Keccak VK, UltraHonk proof, and XDR payloads..."
node scripts/zk/build_and_prove.mjs
node scripts/zk/encode_payloads.mjs

EMPLOYER_ADDR="$(stellar keys address "$EMPLOYER_KEY")"
CONTRACTOR_ADDR="$(stellar keys address "$CONTRACTOR_KEY")"

AUDITOR_KEY_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/xdr_payloads.json","utf8")).auditor_key_hex)')"
REG_DATA_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/xdr_payloads.json","utf8")).register_data_hex)')"
TX0_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/xdr_payloads.json","utf8")).transfer_data_hex[0])')"
TX1_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/xdr_payloads.json","utf8")).transfer_data_hex[1])')"
TX2_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/xdr_payloads.json","utf8")).transfer_data_hex[2])')"
VK_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/fixture.json","utf8")).vk_hex)')"
PROOF_HEX="$(node -e 'console.log(JSON.parse(require("fs").readFileSync("circuits/income_threshold/target/fixture.json","utf8")).proof_hex)')"

echo "[Deploy] Deploying OpenZeppelin v0.8.0 support + 4 VeilPay contracts..."
OZ_AUDITOR_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/oz_auditor.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --admin "$EMPLOYER_ADDR" --initial_key "$AUDITOR_KEY_HEX" | tail -n1)"
OZ_VERIFIER_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/oz_verifier.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --admin "$EMPLOYER_ADDR" --allow_unregistered_testnet true | tail -n1)"
# Lock CircuitType::Withdraw (1) immediately to prevent empty-proof pool drains while keeping Transfer (2) open on Testnet
stellar contract invoke --id "$OZ_VERIFIER_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- register_verification_key --circuit_type 1 --verification_key-file-path circuits/income_threshold/fixtures/vk --operator "$EMPLOYER_ADDR"
PAYROLL_TOKEN_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/payroll_token.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --underlying_asset "$XLM_SAC" --verifier "$OZ_VERIFIER_ID" --auditor "$OZ_AUDITOR_ID" | tail -n1)"
TREASURY_VAULT_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/treasury_vault.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --admin "$EMPLOYER_ADDR" --asset "$XLM_SAC" --payroll_token "$PAYROLL_TOKEN_ID" --yield_pool "\"$BLEND_V2_POOL\"" | tail -n1)"
PAYROLL_POLICY_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/payroll_policy.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" | tail -n1)"
SMART_ACCOUNT_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/oz_smart_account.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --admin "$EMPLOYER_ADDR" | tail -n1)"
INCOME_VERIFIER_ID="$(stellar contract deploy --wasm target/wasm32v1-none/release/income_verifier.wasm --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- --admin "$EMPLOYER_ADDR" --vk-file-path circuits/income_threshold/target/vk --payroll_token "$PAYROLL_TOKEN_ID" | tail -n1)"
# Register verified KYB employers on IncomeVerifier v2 before verification checks
stellar contract invoke --id "$INCOME_VERIFIER_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- register_employer --admin "$EMPLOYER_ADDR" --employer "$EMPLOYER_ADDR" --label "Meridian Labs Global"
stellar contract invoke --id "$INCOME_VERIFIER_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- register_employer --admin "$EMPLOYER_ADDR" --employer "$SMART_ACCOUNT_ID" --label "Meridian Labs Global"

mkdir -p deployments evidence
cat > deployments/testnet.json <<EOF
{
  "network": "testnet",
  "rpc_url": "https://soroban-testnet.stellar.org",
  "underlying_asset": "$XLM_SAC",
  "blend_v2_pool": "$BLEND_V2_POOL",
  "contracts": {
    "treasury_vault": "$TREASURY_VAULT_ID",
    "payroll_token": "$PAYROLL_TOKEN_ID",
    "payroll_policy": "$PAYROLL_POLICY_ID",
    "income_verifier": "$INCOME_VERIFIER_ID"
  },
  "oz_v08_support": {
    "oz_auditor": "$OZ_AUDITOR_ID",
    "oz_verifier": "$OZ_VERIFIER_ID",
    "employer_smart_account": "$SMART_ACCOUNT_ID"
  }
}
EOF

echo "[1/5] Deposit float & deploy idle float to Blend v2 Pool..."
stellar contract invoke --id "$TREASURY_VAULT_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- deposit_float --from "$EMPLOYER_ADDR" --amount 5000000000
stellar contract invoke --id "$TREASURY_VAULT_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- deploy_idle_to_yield --amount 2000000000

echo "[2/5] Install PayrollPolicy on Employer Smart Account..."
stellar contract invoke --id "$SMART_ACCOUNT_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- install_payroll_rule --target_contract "$PAYROLL_TOKEN_ID" --rule_name "contractor_payroll" --signers "[{\"Delegated\":\"$EMPLOYER_ADDR\"}]" --policy_contract "$PAYROLL_POLICY_ID" --max_cycle_spend 10000 --cycle_ledgers 17280 --allowed_recipients "[\"$CONTRACTOR_ADDR\"]"

echo "[3/5] Register accounts, fund payroll, run 3 confidential payroll transfers..."
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- register --account "$EMPLOYER_ADDR" --auditor_id 0 --data "$REG_DATA_HEX"
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$CONTRACTOR_KEY" --network "$NETWORK" --send=yes -- register --account "$CONTRACTOR_ADDR" --auditor_id 0 --data "$REG_DATA_HEX"
stellar contract invoke --id "$TREASURY_VAULT_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- fund_payroll_account --employer_account "$EMPLOYER_ADDR" --amount 10000
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- merge --account "$EMPLOYER_ADDR"
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- confidential_transfer --from "$EMPLOYER_ADDR" --to "$CONTRACTOR_ADDR" --data "$TX0_HEX"
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- confidential_transfer --from "$EMPLOYER_ADDR" --to "$CONTRACTOR_ADDR" --data "$TX1_HEX"
stellar contract invoke --id "$PAYROLL_TOKEN_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" --send=yes -- confidential_transfer --from "$EMPLOYER_ADDR" --to "$CONTRACTOR_ADDR" --data "$TX2_HEX"

echo "[4/5] Adversarial checks (over-cap, unlisted recipient, inflated ZK threshold)..."
stellar contract invoke --id "$PAYROLL_POLICY_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- can_execute --smart_account "$SMART_ACCOUNT_ID" --context_rule_id 1 --recipient "$CONTRACTOR_ADDR" --amount 50000
stellar contract invoke --id "$PAYROLL_POLICY_ID" --source-account "$EMPLOYER_KEY" --network "$NETWORK" -- can_execute --smart_account "$SMART_ACCOUNT_ID" --context_rule_id 1 --recipient "$ATTACKER_ADDR" --amount 100
if stellar contract invoke --id "$INCOME_VERIFIER_ID" --source-account "$CONTRACTOR_KEY" --network "$NETWORK" -- verify_income_proof --recipient "$CONTRACTOR_ADDR" --period_ids "[1,2,3]" --threshold 8000 --proof-file-path circuits/income_threshold/target/proof.bin; then
  echo "ERROR: Inflated threshold proof unexpectedly succeeded!" >&2
  exit 1
else
  echo "Inflated threshold ($8,000) rejected on-chain as expected."
fi

echo "[5/5] Verifying Noir/UltraHonk Proof of Income (total >= \$6,000) ON-CHAIN..."
stellar contract invoke --id "$INCOME_VERIFIER_ID" --source-account "$CONTRACTOR_KEY" --network "$NETWORK" --send=yes -- verify_income_proof --recipient "$CONTRACTOR_ADDR" --period_ids "[1,2,3]" --threshold 6000 --proof-file-path circuits/income_threshold/target/proof.bin
echo "Done! See deployments/testnet.json"
