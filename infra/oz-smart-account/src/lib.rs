#![no_std]
#![allow(clippy::too_many_arguments)]

use soroban_sdk::{
    auth::{Context, CustomAccountInterface},
    contract, contractimpl, contracttype,
    crypto::Hash,
    Address, BytesN, Env, IntoVal, Map, String, Val, Vec,
};
use stellar_accounts::smart_account::{
    add_context_rule, do_check_auth, AuthDigestPreimage, AuthPayload, ContextRule, ContextRuleType,
    Signer, SmartAccount, SmartAccountError,
};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollPolicyParams {
    pub max_cycle_spend: i128,
    pub cycle_ledgers: u32,
    pub allowed_recipients: Vec<Address>,
}

/// Minimal OpenZeppelin `stellar-accounts` v0.8.0 Employer Smart Account for Testnet.
#[contract]
pub struct EmployerSmartAccount;

#[contractimpl]
impl EmployerSmartAccount {
    /// Initializes the employer smart account with a Default admin context rule
    /// backed by the delegated owner `admin`.
    pub fn __constructor(e: Env, admin: Address) {
        e.storage().instance().set(&0u32, &admin);
        let signers = Vec::from_array(&e, [Signer::Delegated(admin)]);
        let policies: Map<Address, Val> = Map::new(&e);
        add_context_rule(
            &e,
            &ContextRuleType::Default,
            &String::from_str(&e, "employer_admin"),
            None,
            &signers,
            &policies,
        );
    }

    /// Convenience helper allowing the employer admin to add a `CallContract`
    /// context rule with `PayrollPolicy` installed atomically on this Smart Account.
    pub fn install_payroll_rule(
        e: Env,
        target_contract: Address,
        rule_name: String,
        signers: Vec<Signer>,
        policy_contract: Address,
        max_cycle_spend: i128,
        cycle_ledgers: u32,
        allowed_recipients: Vec<Address>,
    ) -> ContextRule {
        let admin: Address = e.storage().instance().get(&0u32).unwrap();
        admin.require_auth();
        let params = PayrollPolicyParams {
            max_cycle_spend,
            cycle_ledgers,
            allowed_recipients,
        };
        let mut policies: Map<Address, Val> = Map::new(&e);
        policies.set(policy_contract, params.into_val(&e));
        add_context_rule(
            &e,
            &ContextRuleType::CallContract(target_contract),
            &rule_name,
            None,
            &signers,
            &policies,
        )
    }
}

#[contractimpl]
impl CustomAccountInterface for EmployerSmartAccount {
    type Signature = AuthPayload;
    type Error = SmartAccountError;

    fn __check_auth(
        e: Env,
        signature_payload: Hash<32>,
        signatures: AuthPayload,
        auth_contexts: Vec<Context>,
    ) -> Result<(), SmartAccountError> {
        do_check_auth(&e, &signature_payload, &signatures, &auth_contexts)
    }
}

#[contractimpl(contracttrait)]
impl SmartAccount for EmployerSmartAccount {}
