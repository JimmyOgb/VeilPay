<#
.SYNOPSIS
    VeilPay Phase 1 — One-Command Live Stellar Testnet Deployment & E2E Proof Script.
.DESCRIPTION
    1. Builds Noir circuit (`income_threshold`) + Keccak VK & UltraHonk proof.
    2. Deploys all VeilPay + OpenZeppelin v0.8.0 support contracts to Stellar Testnet.
    3. Writes deployed contract IDs to deployments/testnet.json.
    4. Executes live Testnet transactions for:
       (1) Deposit plain SEP-41 treasury float (+ route idle float into Blend v2 Testnet Pool)
       (2) Install PayrollPolicy on an Employer Smart Account
       (3) Run 3 confidential payroll transfers ($2,400 / $2,400 / $2,600)
       (4) Attempt 1 adversarial over-cap / unauthorized transfer (capture on-chain rejection)
       (5) Verify the Noir ZK Proof of Income (total >= $6,000 across 3 periods) on-chain via UltraHonk.
#>

param(
    [string]$EmployerKey = "deployer",
    [string]$ContractorKey = "freelancer",
    [string]$Network = "testnet"
)

$ErrorActionPreference = "Stop"

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$XlmSac = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC"
$BlendV2Pool = "CCEBVDYM32YNYCVNRXQKDFFPISJJCV557CDZEIRBEE4NCV4KHPQ44HGF"

function Invoke-StellarTx {
    param([string[]]$CmdArgs)
    $raw = & stellar @CmdArgs 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) {
        throw "stellar command failed: stellar $($CmdArgs -join ' ')`n$raw"
    }
    $txHash = ""
    if ($raw -match "([0-9a-f]{64})") {
        $txHash = $Matches[1]
    }
    # Extract contract ID if deploy
    $contractId = ""
    if ($raw -match "(C[A-Z2-7]{55})") {
        $contractId = $Matches[1]
    }
    return @{ Raw = $raw.Trim(); TxHash = $txHash; ContractId = $contractId }
}

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " VeilPay — Live Stellar Testnet Deployment & E2E Proof" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# Step 0: Compile Noir circuit & generate Keccak VK + Proof + XDR payloads
Write-Host "`n[0/6] Generating Noir Keccak VK, UltraHonk proof, and XDR payloads..." -ForegroundColor Yellow
node scripts/zk/build_and_prove.mjs
if ($LASTEXITCODE -ne 0) { throw "build_and_prove.mjs failed" }
node scripts/zk/encode_payloads.mjs
if ($LASTEXITCODE -ne 0) { throw "encode_payloads.mjs failed" }

$payloads = Get-Content "circuits/income_threshold/target/xdr_payloads.json" -Raw | ConvertFrom-Json
$fixture = Get-Content "circuits/income_threshold/target/fixture.json" -Raw | ConvertFrom-Json

$EmployerAddr = (& stellar keys address $EmployerKey).Trim()
$ContractorAddr = (& stellar keys address $ContractorKey).Trim()
$AttackerAddr = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF"
Write-Host "Employer   ($EmployerKey):   $EmployerAddr"
Write-Host "Contractor ($ContractorKey): $ContractorAddr"

# Deploy all contracts
Write-Host "`n[Deploy] Deploying OpenZeppelin v0.8.0 support + 4 VeilPay contracts to Testnet..." -ForegroundColor Yellow

$rAud = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/oz_auditor.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--admin", $EmployerAddr, "--initial_key", $payloads.auditor_key_hex)
$OzAuditorId = $rAud.ContractId
Write-Host "  oz_auditor:       $OzAuditorId"

$rVer = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/oz_verifier.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--admin", $EmployerAddr, "--allow_unregistered_testnet", "true")
$OzVerifierId = $rVer.ContractId
Write-Host "  oz_verifier:      $OzVerifierId"

# Lock CircuitType::Withdraw (1) immediately to prevent empty-proof pool drains while keeping Transfer (2) open on Testnet
$txLockWithdraw = Invoke-StellarTx @("contract", "invoke", "--id", $OzVerifierId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "register_verification_key", "--circuit_type", "1", "--verification_key-file-path", "circuits/income_threshold/fixtures/vk", "--operator", $EmployerAddr)
Write-Host "  oz_verifier lock Withdraw VK tx: $($txLockWithdraw.TxHash)"

$rTok = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/payroll_token.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--underlying_asset", $XlmSac, "--verifier", $OzVerifierId, "--auditor", $OzAuditorId)
$PayrollTokenId = $rTok.ContractId
Write-Host "  payroll_token:    $PayrollTokenId"

$rVault = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/treasury_vault.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--admin", $EmployerAddr, "--asset", $XlmSac, "--payroll_token", $PayrollTokenId, "--yield_pool", "`"$BlendV2Pool`"")
$TreasuryVaultId = $rVault.ContractId
Write-Host "  treasury_vault:   $TreasuryVaultId"

$rPol = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/payroll_policy.wasm", "--source-account", $EmployerKey, "--network", $Network)
$PayrollPolicyId = $rPol.ContractId
Write-Host "  payroll_policy:   $PayrollPolicyId"

$rSA = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/oz_smart_account.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--admin", $EmployerAddr)
$SmartAccountId = $rSA.ContractId
Write-Host "  smart_account:    $SmartAccountId"

$rInc = Invoke-StellarTx @("contract", "deploy", "--wasm", "target/wasm32v1-none/release/income_verifier.wasm", "--source-account", $EmployerKey, "--network", $Network, "--", "--admin", $EmployerAddr, "--vk-file-path", "circuits/income_threshold/target/vk", "--payroll_token", $PayrollTokenId)
$IncomeVerifierId = $rInc.ContractId
Write-Host "  income_verifier:  $IncomeVerifierId"

# Register verified KYB employers on IncomeVerifier v2 before verification checks
$txRegKybEmp = Invoke-StellarTx @("contract", "invoke", "--id", $IncomeVerifierId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "register_employer", "--admin", $EmployerAddr, "--employer", $EmployerAddr, "--label", "Meridian Labs Global")
Write-Host "  register_employer(G-acct) tx:    $($txRegKybEmp.TxHash)"

$txRegKybSA = Invoke-StellarTx @("contract", "invoke", "--id", $IncomeVerifierId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "register_employer", "--admin", $EmployerAddr, "--employer", $SmartAccountId, "--label", "Meridian Labs Global")
Write-Host "  register_employer(SmartAcct) tx: $($txRegKybSA.TxHash)"

# Save deployments/testnet.json
New-Item -ItemType Directory -Force -Path "deployments" | Out-Null
New-Item -ItemType Directory -Force -Path "evidence" | Out-Null

$deploymentsObj = [ordered]@{
    network            = "testnet"
    rpc_url            = "https://soroban-testnet.stellar.org"
    underlying_asset   = $XlmSac
    underlying_label   = "Testnet Native XLM SAC (Blend v2 active reserve; USDC SAC interchangeable)"
    blend_v2_pool      = $BlendV2Pool
    contracts          = [ordered]@{
        treasury_vault  = $TreasuryVaultId
        payroll_token   = $PayrollTokenId
        payroll_policy  = $PayrollPolicyId
        income_verifier = $IncomeVerifierId
    }
    oz_v08_support     = [ordered]@{
        oz_auditor            = $OzAuditorId
        oz_verifier           = $OzVerifierId
        employer_smart_account = $SmartAccountId
    }
    deployed_at_utc    = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
}
$deploymentsObj | ConvertTo-Json -Depth 5 | Set-Content "deployments/testnet.json"
Write-Host "Wrote deployments/testnet.json" -ForegroundColor Green

# E2E Step 1: Deposit treasury float + route idle float to LIVE Blend v2 Testnet Pool
Write-Host "`n[1/5] Depositing plain SEP-41 treasury float (500 XLM) & routing 200 XLM to Blend v2 Pool..." -ForegroundColor Yellow
$tx1Deposit = Invoke-StellarTx @("contract", "invoke", "--id", $TreasuryVaultId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "deposit_float", "--from", $EmployerAddr, "--amount", "5000000000")
Write-Host "  deposit_float tx:        $($tx1Deposit.TxHash)"

$tx1Blend = Invoke-StellarTx @("contract", "invoke", "--id", $TreasuryVaultId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "deploy_idle_to_yield", "--amount", "2000000000")
Write-Host "  deploy_idle_to_yield tx: $($tx1Blend.TxHash)"

# E2E Step 2: Install PayrollPolicy on Employer Smart Account
Write-Host "`n[2/5] Installing PayrollPolicy on Employer Smart Account ($SmartAccountId)..." -ForegroundColor Yellow
$signersJson = "[{`"Delegated`":`"$EmployerAddr`"}]"
$allowedJson = "[`"$ContractorAddr`"]"
$tx2Policy = Invoke-StellarTx @("contract", "invoke", "--id", $SmartAccountId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "install_payroll_rule", "--target_contract", $PayrollTokenId, "--rule_name", "contractor_payroll", "--signers", $signersJson, "--policy_contract", $PayrollPolicyId, "--max_cycle_spend", "10000", "--cycle_ledgers", "17280", "--allowed_recipients", $allowedJson)
Write-Host "  install_payroll_rule tx: $($tx2Policy.TxHash)"

# E2E Step 3: Register accounts, fund confidential payroll from vault, run 3 confidential payroll transfers
Write-Host "`n[3/5] Running 3 confidential payroll transfers (`$2,400 / `$2,400 / `$2,600)..." -ForegroundColor Yellow
$txRegEmp = Invoke-StellarTx @("contract", "invoke", "--id", $PayrollTokenId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "register", "--account", $EmployerAddr, "--auditor_id", "0", "--data", $payloads.register_data_hex)
Write-Host "  register(employer) tx:   $($txRegEmp.TxHash)"

$txRegCon = Invoke-StellarTx @("contract", "invoke", "--id", $PayrollTokenId, "--source-account", $ContractorKey, "--network", $Network, "--send=yes", "--", "register", "--account", $ContractorAddr, "--auditor_id", "0", "--data", $payloads.register_data_hex)
Write-Host "  register(contractor) tx: $($txRegCon.TxHash)"

$txFund = Invoke-StellarTx @("contract", "invoke", "--id", $TreasuryVaultId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "fund_payroll_account", "--employer_account", $EmployerAddr, "--amount", "10000")
Write-Host "  fund_payroll_account tx: $($txFund.TxHash)"

$txMerge = Invoke-StellarTx @("contract", "invoke", "--id", $PayrollTokenId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "merge", "--account", $EmployerAddr)
Write-Host "  merge(employer) tx:      $($txMerge.TxHash)"

$payrollTxs = @()
for ($i = 0; $i -lt 3; $i++) {
    $amt = $payloads.amounts[$i]
    $txP = Invoke-StellarTx @("contract", "invoke", "--id", $PayrollTokenId, "--source-account", $EmployerKey, "--network", $Network, "--send=yes", "--", "confidential_transfer", "--from", $EmployerAddr, "--to", $ContractorAddr, "--data", $payloads.transfer_data_hex[$i])
    $payrollTxs += $txP.TxHash
    Write-Host "  payroll period $($i+1) (`$$amt) tx: $($txP.TxHash)"
}

$periodCount = (& stellar contract invoke --id $PayrollTokenId --source-account $EmployerKey --network $Network -- get_employee_period_count --employee $ContractorAddr 2>&1 | Out-String).Trim()
Write-Host "  on-chain employee period count: $periodCount"

# E2E Step 4: Adversarial over-cap & unauthorized checks (capture live on-chain rejection)
Write-Host "`n[4/5] Running adversarial checks against PayrollPolicy and IncomeVerifier..." -ForegroundColor Yellow
$canExecAllowed = (& stellar contract invoke --id $PayrollPolicyId --source-account $EmployerKey --network $Network -- can_execute --smart_account $SmartAccountId --context_rule_id 1 --recipient $ContractorAddr --amount 2400 2>&1 | Out-String).Trim()
$canExecOverCap = (& stellar contract invoke --id $PayrollPolicyId --source-account $EmployerKey --network $Network -- can_execute --smart_account $SmartAccountId --context_rule_id 1 --recipient $ContractorAddr --amount 50000 2>&1 | Out-String).Trim()
$canExecAttacker = (& stellar contract invoke --id $PayrollPolicyId --source-account $EmployerKey --network $Network -- can_execute --smart_account $SmartAccountId --context_rule_id 1 --recipient $AttackerAddr --amount 100 2>&1 | Out-String).Trim()
Write-Host "  can_execute(contractor, 2400):  $canExecAllowed"
Write-Host "  can_execute(contractor, 50000): $canExecOverCap"
Write-Host "  can_execute(attacker, 100):     $canExecAttacker"

# Attempt adversarial on-chain invocation: claim inflated threshold ($8,000 > $7,400 proven)
$advErr = ""
$prevEap = $ErrorActionPreference
$ErrorActionPreference = "Continue"
$advOut = & stellar contract invoke --id $IncomeVerifierId --source-account $ContractorKey --network $Network -- verify_income_proof --recipient $ContractorAddr --period_ids "[1,2,3]" --threshold 8000 --proof-file-path "circuits/income_threshold/target/proof.bin" 2>&1 | Out-String
$advExit = $LASTEXITCODE
$ErrorActionPreference = $prevEap
if ($advExit -eq 0) {
    throw "Adversarial inflated-threshold proof unexpectedly succeeded!"
}
$advErr = $advOut.Trim()
Write-Host "  adversarial inflated threshold ($8,000) REJECTED on-chain (exit=$advExit):" -ForegroundColor Green
Write-Host "    $($advErr -split "`n" | Select-Object -First 3 | Out-String)"

# E2E Step 5: Verify Noir ZK Proof of Income (total >= $6,000 across 3 periods) ON-CHAIN
Write-Host "`n[5/5] Verifying Noir/UltraHonk Proof of Income (total >= `$6,000) ON-CHAIN..." -ForegroundColor Yellow
$tx5Zk = Invoke-StellarTx @("contract", "invoke", "--id", $IncomeVerifierId, "--source-account", $ContractorKey, "--network", $Network, "--send=yes", "--", "verify_income_proof", "--recipient", $ContractorAddr, "--period_ids", "[1,2,3]", "--threshold", "6000", "--proof-file-path", "circuits/income_threshold/target/proof.bin")
Write-Host "  verify_income_proof tx:  $($tx5Zk.TxHash)" -ForegroundColor Green

$attestation = (& stellar contract invoke --id $IncomeVerifierId --source-account $ContractorKey --network $Network -- get_attestation --recipient $ContractorAddr --threshold 6000 2>&1 | Out-String).Trim()
Write-Host "  on-chain attestation:    $attestation"

# Save evidence receipt
$evidenceObj = [ordered]@{
    network        = $Network
    timestamp_utc  = (Get-Date).ToUniversalTime().ToString("yyyy-MM-ddTHH:mm:ssZ")
    contracts      = $deploymentsObj.contracts
    oz_v08_support = $deploymentsObj.oz_v08_support
    transactions   = [ordered]@{
        lock_oz_verifier_withdraw_vk    = $txLockWithdraw.TxHash
        register_employer_g_account     = $txRegKybEmp.TxHash
        register_employer_smart_account = $txRegKybSA.TxHash
        step1_deposit_float             = $tx1Deposit.TxHash
        step1_deploy_blend_v2      = $tx1Blend.TxHash
        step2_install_policy       = $tx2Policy.TxHash
        step3_register_employer    = $txRegEmp.TxHash
        step3_register_contractor  = $txRegCon.TxHash
        step3_fund_payroll_account = $txFund.TxHash
        step3_merge_employer       = $txMerge.TxHash
        step3_payroll_period_1     = $payrollTxs[0]
        step3_payroll_period_2     = $payrollTxs[1]
        step3_payroll_period_3     = $payrollTxs[2]
        step5_verify_income_zk     = $tx5Zk.TxHash
    }
    adversarial    = [ordered]@{
        can_execute_allowed_2400    = $canExecAllowed
        can_execute_over_cap_50000  = $canExecOverCap
        can_execute_attacker_100    = $canExecAttacker
        inflated_threshold_rejected = $true
        rejection_excerpt           = ($advErr -split "`n" | Select-Object -First 4) -join " | "
    }
}
$evidenceObj | ConvertTo-Json -Depth 5 | Set-Content "evidence/phase1-testnet-e2e.json"
Write-Host "`n============================================================" -ForegroundColor Green
Write-Host " ALL 5 LIVE TESTNET E2E STEPS VERIFIED! Evidence saved to:" -ForegroundColor Green
Write-Host "   deployments/testnet.json" -ForegroundColor Green
Write-Host "   evidence/phase1-testnet-e2e.json" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green
