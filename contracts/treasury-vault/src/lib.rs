#![no_std]

pub mod yield_adapter;

use soroban_sdk::{
    auth::{ContractContext, InvokerContractAuthEntry, SubContractInvocation},
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, symbol_short, token, vec, Address, Env, IntoVal, Symbol,
};

use crate::yield_adapter::{BlendV2YieldAdapter, YieldAdapter};

/// Minimal cross-contract interface for funding a confidential payroll account.
#[contractclient(name = "PayrollTokenDepositClient")]
pub trait PayrollTokenDepositInterface {
    fn deposit(e: Env, from: Address, to: Address, amount: i128);
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum TreasuryVaultError {
    InvalidAmount = 1,
    InsufficientIdleFloat = 2,
    InsufficientDeployedFloat = 3,
    InsufficientTotalFloat = 4,
    YieldPoolNotConfigured = 5,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum VaultStorageKey {
    Admin,
    Asset,
    PayrollToken,
    YieldPool,
    TotalDeposited,
    DeployedPrincipal,
    RealizedYield,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct FloatDeposited {
    #[topic]
    pub from: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct YieldDeployed {
    #[topic]
    pub pool: Address,
    pub amount: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct YieldRecalled {
    #[topic]
    pub pool: Address,
    pub requested: i128,
    pub received: i128,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollAccountFunded {
    #[topic]
    pub employer_account: Address,
    pub amount: i128,
}

#[contract]
pub struct TreasuryVault;

#[contractimpl]
impl TreasuryVault {
    /// Initializes the treasury vault holding a plain (non-rebasing) SEP-41 asset.
    ///
    /// * `admin` - Treasury operator authorized to deploy/recall yield and fund payroll.
    /// * `asset` - Plain SEP-41 token (e.g., Testnet XLM SAC or USDC SAC).
    /// * `payroll_token` - `PayrollToken` (`stellar-confidential`) contract backed by `asset`.
    /// * `yield_pool` - Blend v2 Pool address (or `None` if idle float stays unrouted).
    pub fn __constructor(
        e: Env,
        admin: Address,
        asset: Address,
        payroll_token: Address,
        yield_pool: Option<Address>,
    ) {
        e.storage().instance().set(&VaultStorageKey::Admin, &admin);
        e.storage().instance().set(&VaultStorageKey::Asset, &asset);
        e.storage()
            .instance()
            .set(&VaultStorageKey::PayrollToken, &payroll_token);
        if let Some(pool) = yield_pool {
            e.storage().instance().set(&VaultStorageKey::YieldPool, &pool);
        }
        e.storage()
            .instance()
            .set(&VaultStorageKey::TotalDeposited, &0i128);
        e.storage()
            .instance()
            .set(&VaultStorageKey::DeployedPrincipal, &0i128);
        e.storage()
            .instance()
            .set(&VaultStorageKey::RealizedYield, &0i128);
    }

    /// Deposits plain SEP-41 treasury float into the vault.
    pub fn deposit_float(e: Env, from: Address, amount: i128) {
        from.require_auth();
        if amount <= 0 {
            panic_with_error!(&e, TreasuryVaultError::InvalidAmount);
        }

        let asset = Self::asset(e.clone());
        let vault = e.current_contract_address();
        token::TokenClient::new(&e, &asset).transfer(&from, &vault, &amount);

        let total = Self::total_deposited(e.clone()) + amount;
        e.storage()
            .instance()
            .set(&VaultStorageKey::TotalDeposited, &total);

        FloatDeposited { from, amount }.publish(&e);
    }

    /// Routes idle plain SEP-41 float into the configured Blend v2 yield pool.
    pub fn deploy_idle_to_yield(e: Env, amount: i128) {
        Self::require_admin(&e);
        if amount <= 0 {
            panic_with_error!(&e, TreasuryVaultError::InvalidAmount);
        }

        let pool = Self::yield_pool(e.clone())
            .unwrap_or_else(|| panic_with_error!(&e, TreasuryVaultError::YieldPoolNotConfigured));
        let idle = Self::idle_balance(e.clone());
        if amount > idle {
            panic_with_error!(&e, TreasuryVaultError::InsufficientIdleFloat);
        }

        let asset = Self::asset(e.clone());
        BlendV2YieldAdapter::supply(&e, &pool, &asset, amount);

        let deployed = Self::deployed_principal(e.clone()) + amount;
        e.storage()
            .instance()
            .set(&VaultStorageKey::DeployedPrincipal, &deployed);

        YieldDeployed { pool, amount }.publish(&e);
    }

    /// Recalls plain SEP-41 liquidity from the Blend v2 yield pool back into the vault.
    pub fn recall_from_yield(e: Env, amount: i128) -> i128 {
        Self::require_admin(&e);
        if amount <= 0 {
            panic_with_error!(&e, TreasuryVaultError::InvalidAmount);
        }

        let pool = Self::yield_pool(e.clone())
            .unwrap_or_else(|| panic_with_error!(&e, TreasuryVaultError::YieldPoolNotConfigured));
        let deployed = Self::deployed_principal(e.clone());
        if amount > deployed {
            panic_with_error!(&e, TreasuryVaultError::InsufficientDeployedFloat);
        }

        let before = Self::idle_balance(e.clone());
        let asset = Self::asset(e.clone());
        BlendV2YieldAdapter::withdraw(&e, &pool, &asset, amount);
        let after = Self::idle_balance(e.clone());
        let received = after - before;

        let new_deployed = deployed - amount;
        e.storage()
            .instance()
            .set(&VaultStorageKey::DeployedPrincipal, &new_deployed);

        if received > amount {
            let realized = Self::realized_yield(e.clone()) + (received - amount);
            e.storage()
                .instance()
                .set(&VaultStorageKey::RealizedYield, &realized);
        }

        YieldRecalled {
            pool,
            requested: amount,
            received,
        }
        .publish(&e);

        received
    }

    /// Moves plain SEP-41 float from the vault into an employer's confidential
    /// `PayrollToken` receiving balance (`PayrollToken::deposit`).
    ///
    /// Automatically recalls from Blend v2 if idle vault balance is below `amount`.
    pub fn fund_payroll_account(e: Env, employer_account: Address, amount: i128) {
        Self::require_admin(&e);
        if amount <= 0 {
            panic_with_error!(&e, TreasuryVaultError::InvalidAmount);
        }

        let idle = Self::idle_balance(e.clone());
        if idle < amount {
            let shortfall = amount - idle;
            let deployed = Self::deployed_principal(e.clone());
            if shortfall > deployed {
                panic_with_error!(&e, TreasuryVaultError::InsufficientTotalFloat);
            }
            let pool = Self::yield_pool(e.clone()).unwrap_or_else(|| {
                panic_with_error!(&e, TreasuryVaultError::YieldPoolNotConfigured)
            });
            let asset = Self::asset(e.clone());
            BlendV2YieldAdapter::withdraw(&e, &pool, &asset, shortfall);
            e.storage()
                .instance()
                .set(&VaultStorageKey::DeployedPrincipal, &(deployed - shortfall));
        }

        let asset = Self::asset(e.clone());
        let payroll_token = Self::payroll_token(e.clone());
        let vault = e.current_contract_address();

        // Authorize the SEP-41 transfer executed inside `payroll_token.deposit(vault, employer, amount)`.
        e.authorize_as_current_contract(vec![
            &e,
            InvokerContractAuthEntry::Contract(SubContractInvocation {
                context: ContractContext {
                    contract: asset,
                    fn_name: symbol_short!("transfer"),
                    args: (vault.clone(), payroll_token.clone(), amount).into_val(&e),
                },
                sub_invocations: vec![&e],
            }),
        ]);

        PayrollTokenDepositClient::new(&e, &payroll_token).deposit(
            &vault,
            &employer_account,
            &amount,
        );

        PayrollAccountFunded {
            employer_account,
            amount,
        }
        .publish(&e);
    }

    // ################## READ-ONLY VIEWS ##################

    pub fn admin(e: Env) -> Address {
        e.storage().instance().get(&VaultStorageKey::Admin).unwrap()
    }

    pub fn asset(e: Env) -> Address {
        e.storage().instance().get(&VaultStorageKey::Asset).unwrap()
    }

    pub fn payroll_token(e: Env) -> Address {
        e.storage()
            .instance()
            .get(&VaultStorageKey::PayrollToken)
            .unwrap()
    }

    pub fn yield_pool(e: Env) -> Option<Address> {
        e.storage().instance().get(&VaultStorageKey::YieldPool)
    }

    pub fn idle_balance(e: Env) -> i128 {
        let asset = Self::asset(e.clone());
        token::TokenClient::new(&e, &asset).balance(&e.current_contract_address())
    }

    pub fn deployed_principal(e: Env) -> i128 {
        e.storage()
            .instance()
            .get(&VaultStorageKey::DeployedPrincipal)
            .unwrap_or(0)
    }

    pub fn total_deposited(e: Env) -> i128 {
        e.storage()
            .instance()
            .get(&VaultStorageKey::TotalDeposited)
            .unwrap_or(0)
    }

    pub fn realized_yield(e: Env) -> i128 {
        e.storage()
            .instance()
            .get(&VaultStorageKey::RealizedYield)
            .unwrap_or(0)
    }

    pub fn yield_adapter_label(e: Env) -> Symbol {
        BlendV2YieldAdapter::label(&e)
    }

    fn require_admin(e: &Env) {
        let admin: Address = e.storage().instance().get(&VaultStorageKey::Admin).unwrap();
        admin.require_auth();
    }
}

#[cfg(test)]
mod test;
