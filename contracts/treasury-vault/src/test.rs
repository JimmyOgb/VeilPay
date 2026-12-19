extern crate std;

use soroban_sdk::{
    contract, contractimpl,
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    Address, Env, Val, Vec,
};

use crate::{
    yield_adapter::BlendRequest, TreasuryVault, TreasuryVaultClient, TreasuryVaultError,
};

/// Test-only Blend v2 Pool harness implementing `submit(from, spender, to, requests)`
/// with 5% deterministic yield on withdraw so we can test real vault-to-pool token flows.
#[contract]
struct TestBlendPool;

#[contractimpl]
impl TestBlendPool {
    pub fn submit(
        e: Env,
        from: Address,
        _spender: Address,
        to: Address,
        requests: Vec<BlendRequest>,
    ) -> Val {
        for req in requests.iter() {
            let token = TokenClient::new(&e, &req.address);
            if req.request_type == 0 {
                // Supply: pull plain SEP-41 tokens from vault into pool
                token.transfer(&from, &e.current_contract_address(), &req.amount);
            } else if req.request_type == 1 {
                // Withdraw: return principal + 5% yield (pool is pre-funded with yield reserve)
                let payout = req.amount + (req.amount / 20);
                token.transfer(&e.current_contract_address(), &to, &payout);
            }
        }
        Val::VOID.into()
    }
}

/// Test-only PayrollToken deposit receiver harness.
#[contract]
struct TestPayrollDepositReceiver;

#[contractimpl]
impl TestPayrollDepositReceiver {
    pub fn deposit(e: Env, from: Address, _to: Address, amount: i128) {
        from.require_auth();
        let asset: Address = e.storage().instance().get(&0u32).unwrap();
        TokenClient::new(&e, &asset).transfer(&from, &e.current_contract_address(), &amount);
    }

    pub fn set_asset(e: Env, asset: Address) {
        e.storage().instance().set(&0u32, &asset);
    }
}

fn setup_vault(
    e: &Env,
) -> (
    Address,
    Address,
    Address,
    Address,
    Address,
    TreasuryVaultClient<'_>,
) {
    let admin = Address::generate(e);
    let token_admin = Address::generate(e);
    let asset = e.register_stellar_asset_contract_v2(token_admin).address();

    let pool = e.register(TestBlendPool, ());
    let payroll = e.register(TestPayrollDepositReceiver, ());
    TestPayrollDepositReceiverClient::new(e, &payroll).set_asset(&asset);

    let vault_id = e.register(
        TreasuryVault,
        (admin.clone(), asset.clone(), payroll.clone(), Some(pool.clone())),
    );
    let client = TreasuryVaultClient::new(e, &vault_id);

    // Pre-fund pool with yield reserve so 5% yield payout succeeds
    StellarAssetClient::new(e, &asset).mint(&pool, &10_000);

    (admin, asset, pool, payroll, vault_id, client)
}

#[test]
fn happy_path_deposit_yield_recall_and_fund_payroll() {
    let e = Env::default();
    e.mock_all_auths();

    let (admin, asset, _pool, payroll, _vault_id, vault) = setup_vault(&e);
    let employer = Address::generate(&e);

    StellarAssetClient::new(&e, &asset).mint(&admin, &20_000);

    // 1. Deposit plain SEP-41 float into vault
    vault.deposit_float(&admin, &20_000);
    assert_eq!(vault.idle_balance(), 20_000);
    assert_eq!(vault.total_deposited(), 20_000);

    // 2. Route 15,000 idle float to Blend v2 yield pool
    vault.deploy_idle_to_yield(&15_000);
    assert_eq!(vault.idle_balance(), 5_000);
    assert_eq!(vault.deployed_principal(), 15_000);

    // 3. Recall 10,000 from yield pool (receives 10,500 = 10,000 principal + 500 yield)
    let received = vault.recall_from_yield(&10_000);
    assert_eq!(received, 10_500);
    assert_eq!(vault.idle_balance(), 15_500);
    assert_eq!(vault.deployed_principal(), 5_000);
    assert_eq!(vault.realized_yield(), 500);

    // 4. Fund employer confidential payroll account with 18,000 (auto-recalls 2,500 from yield)
    vault.fund_payroll_account(&employer, &18_000);
    assert_eq!(TokenClient::new(&e, &asset).balance(&payroll), 18_000);
    assert_eq!(vault.deployed_principal(), 2_500);
}

#[test]
fn adversarial_rejects_over_idle_deploy_and_over_total_fund() {
    let e = Env::default();
    e.mock_all_auths();

    let (admin, asset, _pool, _payroll, _vault_id, vault) = setup_vault(&e);
    let employer = Address::generate(&e);

    StellarAssetClient::new(&e, &asset).mint(&admin, &5_000);
    vault.deposit_float(&admin, &5_000);

    // Reject deploying more than idle float
    let res = vault.try_deploy_idle_to_yield(&6_000);
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            TreasuryVaultError::InsufficientIdleFloat as u32
        )))
    );

    // Reject zero/negative deposit
    let res_zero = vault.try_deposit_float(&admin, &0);
    assert_eq!(
        res_zero,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            TreasuryVaultError::InvalidAmount as u32
        )))
    );

    // Reject funding more than total float (idle + deployed)
    let res_fund = vault.try_fund_payroll_account(&employer, &9_000);
    assert_eq!(
        res_fund,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            TreasuryVaultError::InsufficientTotalFloat as u32
        )))
    );
}

#[test]
#[should_panic]
fn adversarial_rejects_unauthorized_non_admin_deploy_idle_to_yield() {
    let e = Env::default();
    e.mock_all_auths();

    let (admin, asset, _pool, _payroll, _vault_id, vault) = setup_vault(&e);
    StellarAssetClient::new(&e, &asset).mint(&admin, &5_000);
    vault.deposit_float(&admin, &5_000);

    // Strip admin authorization: non-admin invoking deploy_idle_to_yield must fail auth
    e.set_auths(&[]);
    vault.deploy_idle_to_yield(&1_000);
}

#[test]
#[should_panic]
fn adversarial_rejects_unauthorized_non_admin_recall_from_yield() {
    let e = Env::default();
    e.mock_all_auths();

    let (admin, asset, _pool, _payroll, _vault_id, vault) = setup_vault(&e);
    StellarAssetClient::new(&e, &asset).mint(&admin, &5_000);
    vault.deposit_float(&admin, &5_000);
    vault.deploy_idle_to_yield(&2_000);

    // Strip admin authorization: non-admin invoking recall_from_yield must fail auth
    e.set_auths(&[]);
    vault.recall_from_yield(&1_000);
}
