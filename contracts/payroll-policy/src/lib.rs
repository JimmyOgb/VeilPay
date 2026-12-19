#![no_std]

use soroban_sdk::{
    auth::{Context, ContractContext},
    contract, contracterror, contractevent, contractimpl, contracttype, panic_with_error,
    symbol_short, Address, Env, Symbol, TryFromVal, Vec,
};
use stellar_accounts::{
    policies::Policy,
    smart_account::{ContextRule, ContextRuleType, Signer},
};

const DAY_IN_LEDGERS: u32 = 17_280;
pub const POLICY_EXTEND_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
pub const POLICY_TTL_THRESHOLD: u32 = POLICY_EXTEND_AMOUNT - DAY_IN_LEDGERS;
pub const MAX_HISTORY_ENTRIES: u32 = 512;

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum PayrollPolicyError {
    PolicyNotInstalled = 3500,
    AlreadyInstalled = 3501,
    InvalidParams = 3502,
    OnlyCallContractAllowed = 3503,
    NotAllowed = 3504,
    RecipientNotAllowed = 3505,
    CycleSpendExceeded = 3506,
    NegativeAmount = 3507,
    HistoryCapacityExceeded = 3508,
}

/// Installation parameters for `PayrollPolicy` on a `(smart_account, context_rule_id)`.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyParams {
    /// Maximum cumulative spend permitted within any rolling `cycle_ledgers` window.
    pub max_cycle_spend: i128,
    /// Rolling cycle window length in ledgers (e.g., 17,280 ≈ 1 day; 241,920 ≈ 14 days).
    pub cycle_ledgers: u32,
    /// Explicit allowlist of authorized payroll recipients.
    pub allowed_recipients: Vec<Address>,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct SpendEntry {
    pub amount: i128,
    pub ledger_sequence: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyData {
    pub max_cycle_spend: i128,
    pub cycle_ledgers: u32,
    pub allowed_recipients: Vec<Address>,
    pub spending_history: Vec<SpendEntry>,
    pub cached_cycle_spend: i128,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum PayrollPolicyStorageKey {
    /// Multi-tenant key scoped by `(smart_account, context_rule_id)`.
    AccountContext(Address, u32),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyInstalled {
    #[topic]
    pub smart_account: Address,
    pub context_rule_id: u32,
    pub max_cycle_spend: i128,
    pub cycle_ledgers: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyUninstalled {
    #[topic]
    pub smart_account: Address,
    pub context_rule_id: u32,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyEnforced {
    #[topic]
    pub smart_account: Address,
    pub context_rule_id: u32,
    pub recipient: Address,
    pub amount: i128,
    pub total_cycle_spend: i128,
}

#[contract]
pub struct PayrollPolicy;

impl PayrollPolicy {
    fn is_recipient_allowed(allowed: &Vec<Address>, recipient: &Address) -> bool {
        for addr in allowed.iter() {
            if &addr == recipient {
                return true;
            }
        }
        false
    }

    fn live_cycle_spend_readonly(data: &PayrollPolicyData, current_ledger: u32) -> i128 {
        let cutoff = current_ledger.saturating_sub(data.cycle_ledgers);
        let mut live_total: i128 = 0;
        for entry in data.spending_history.iter() {
            if entry.ledger_sequence > cutoff {
                live_total += entry.amount;
            }
        }
        live_total
    }

    fn evict_expired_entries(
        e: &Env,
        history: &mut Vec<SpendEntry>,
        current_ledger: u32,
        cycle_ledgers: u32,
    ) -> i128 {
        let cutoff = current_ledger.saturating_sub(cycle_ledgers);
        let mut kept: Vec<SpendEntry> = Vec::new(e);
        let mut evicted_total: i128 = 0;
        for entry in history.iter() {
            if entry.ledger_sequence > cutoff {
                kept.push_back(entry);
            } else {
                evicted_total += entry.amount;
            }
        }
        *history = kept;
        evicted_total
    }
}

#[contractimpl]
impl PayrollPolicy {
    /// Pure read-only pre-flight check usable by an autonomous / x402 payroll runner.
    ///
    /// Returns `true` iff the policy is installed for `(smart_account, context_rule_id)`,
    /// `recipient` is allowlisted, `amount >= 0`, and `live_cycle_spend + amount <= max_cycle_spend`.
    pub fn can_execute(
        e: Env,
        smart_account: Address,
        context_rule_id: u32,
        recipient: Address,
        amount: i128,
    ) -> bool {
        if amount < 0 {
            return false;
        }
        let key = PayrollPolicyStorageKey::AccountContext(smart_account, context_rule_id);
        let Some(data) = e.storage().persistent().get::<_, PayrollPolicyData>(&key) else {
            return false;
        };
        if !Self::is_recipient_allowed(&data.allowed_recipients, &recipient) {
            return false;
        }
        let live_spend = Self::live_cycle_spend_readonly(&data, e.ledger().sequence());
        match live_spend.checked_add(amount) {
            Some(next_total) => next_total <= data.max_cycle_spend,
            None => false,
        }
    }

    /// Returns the stored `PayrollPolicyData` for `(smart_account, context_rule_id)`.
    pub fn get_policy(
        e: Env,
        smart_account: Address,
        context_rule_id: u32,
    ) -> PayrollPolicyData {
        let key = PayrollPolicyStorageKey::AccountContext(smart_account, context_rule_id);
        e.storage()
            .persistent()
            .get(&key)
            .inspect(|_| {
                e.storage()
                    .persistent()
                    .extend_ttl(&key, POLICY_TTL_THRESHOLD, POLICY_EXTEND_AMOUNT);
            })
            .unwrap_or_else(|| panic_with_error!(&e, PayrollPolicyError::PolicyNotInstalled))
    }

    /// Returns remaining spend capacity in the current rolling `cycle_ledgers` window.
    pub fn get_remaining_cycle_budget(
        e: Env,
        smart_account: Address,
        context_rule_id: u32,
    ) -> i128 {
        let data = Self::get_policy(e.clone(), smart_account, context_rule_id);
        let live = Self::live_cycle_spend_readonly(&data, e.ledger().sequence());
        let rem = data.max_cycle_spend - live;
        if rem < 0 { 0 } else { rem }
    }
}

#[contractimpl]
impl Policy for PayrollPolicy {
    type AccountParams = PayrollPolicyParams;

    fn install(
        e: &Env,
        install_params: PayrollPolicyParams,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();

        match context_rule.context_type {
            ContextRuleType::CallContract(_) => {}
            _ => panic_with_error!(e, PayrollPolicyError::OnlyCallContractAllowed),
        }

        if install_params.max_cycle_spend <= 0
            || install_params.cycle_ledgers == 0
            || install_params.allowed_recipients.is_empty()
        {
            panic_with_error!(e, PayrollPolicyError::InvalidParams);
        }

        let key = PayrollPolicyStorageKey::AccountContext(smart_account.clone(), context_rule.id);
        if e.storage().persistent().has(&key) {
            panic_with_error!(e, PayrollPolicyError::AlreadyInstalled);
        }

        let data = PayrollPolicyData {
            max_cycle_spend: install_params.max_cycle_spend,
            cycle_ledgers: install_params.cycle_ledgers,
            allowed_recipients: install_params.allowed_recipients,
            spending_history: Vec::new(e),
            cached_cycle_spend: 0,
        };

        e.storage().persistent().set(&key, &data);
        e.storage()
            .persistent()
            .extend_ttl(&key, POLICY_TTL_THRESHOLD, POLICY_EXTEND_AMOUNT);

        PayrollPolicyInstalled {
            smart_account,
            context_rule_id: context_rule.id,
            max_cycle_spend: data.max_cycle_spend,
            cycle_ledgers: data.cycle_ledgers,
        }
        .publish(e);
    }

    fn enforce(
        e: &Env,
        context: Context,
        authenticated_signers: Vec<Signer>,
        context_rule: ContextRule,
        smart_account: Address,
    ) {
        smart_account.require_auth();

        if authenticated_signers.is_empty() {
            panic_with_error!(e, PayrollPolicyError::NotAllowed);
        }

        let key = PayrollPolicyStorageKey::AccountContext(smart_account.clone(), context_rule.id);
        let mut data: PayrollPolicyData = e
            .storage()
            .persistent()
            .get(&key)
            .unwrap_or_else(|| panic_with_error!(e, PayrollPolicyError::PolicyNotInstalled));

        let current_ledger = e.ledger().sequence();
        let confidential_transfer_sym = Symbol::new(e, "confidential_transfer");

        match &context {
            Context::Contract(ContractContext { fn_name, args, .. }) => {
                if fn_name == &symbol_short!("transfer") || fn_name == &symbol_short!("deposit") {
                    let Some(to_val) = args.get(1) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };
                    let Some(amount_val) = args.get(2) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };
                    let Ok(recipient) = Address::try_from_val(e, &to_val) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };
                    let Ok(amount) = i128::try_from_val(e, &amount_val) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };

                    if amount < 0 {
                        panic_with_error!(e, PayrollPolicyError::NegativeAmount);
                    }
                    if !Self::is_recipient_allowed(&data.allowed_recipients, &recipient) {
                        panic_with_error!(e, PayrollPolicyError::RecipientNotAllowed);
                    }

                    let evicted = Self::evict_expired_entries(
                        e,
                        &mut data.spending_history,
                        current_ledger,
                        data.cycle_ledgers,
                    );
                    data.cached_cycle_spend -= evicted;

                    if amount > 0 {
                        let next_total = data
                            .cached_cycle_spend
                            .checked_add(amount)
                            .unwrap_or_else(|| {
                                panic_with_error!(e, PayrollPolicyError::CycleSpendExceeded)
                            });
                        if next_total > data.max_cycle_spend {
                            panic_with_error!(e, PayrollPolicyError::CycleSpendExceeded);
                        }
                        if data.spending_history.len() >= MAX_HISTORY_ENTRIES {
                            panic_with_error!(e, PayrollPolicyError::HistoryCapacityExceeded);
                        }
                        data.spending_history.push_back(SpendEntry {
                            amount,
                            ledger_sequence: current_ledger,
                        });
                        data.cached_cycle_spend = next_total;
                    }

                    e.storage().persistent().set(&key, &data);
                    e.storage()
                        .persistent()
                        .extend_ttl(&key, POLICY_TTL_THRESHOLD, POLICY_EXTEND_AMOUNT);

                    PayrollPolicyEnforced {
                        smart_account,
                        context_rule_id: context_rule.id,
                        recipient,
                        amount,
                        total_cycle_spend: data.cached_cycle_spend,
                    }
                    .publish(e);
                    return;
                }

                if fn_name == &confidential_transfer_sym {
                    let Some(to_val) = args.get(1) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };
                    let Ok(recipient) = Address::try_from_val(e, &to_val) else {
                        panic_with_error!(e, PayrollPolicyError::NotAllowed);
                    };
                    if !Self::is_recipient_allowed(&data.allowed_recipients, &recipient) {
                        panic_with_error!(e, PayrollPolicyError::RecipientNotAllowed);
                    }

                    e.storage()
                        .persistent()
                        .extend_ttl(&key, POLICY_TTL_THRESHOLD, POLICY_EXTEND_AMOUNT);

                    PayrollPolicyEnforced {
                        smart_account,
                        context_rule_id: context_rule.id,
                        recipient,
                        amount: 0,
                        total_cycle_spend: data.cached_cycle_spend,
                    }
                    .publish(e);
                    return;
                }

                panic_with_error!(e, PayrollPolicyError::NotAllowed);
            }
            _ => panic_with_error!(e, PayrollPolicyError::NotAllowed),
        }
    }

    fn uninstall(e: &Env, context_rule: ContextRule, smart_account: Address) {
        smart_account.require_auth();

        let key = PayrollPolicyStorageKey::AccountContext(smart_account.clone(), context_rule.id);
        if !e.storage().persistent().has(&key) {
            panic_with_error!(e, PayrollPolicyError::PolicyNotInstalled);
        }

        e.storage().persistent().remove(&key);

        PayrollPolicyUninstalled {
            smart_account,
            context_rule_id: context_rule.id,
        }
        .publish(e);
    }
}

#[cfg(test)]
mod test;
