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

#[cfg(test)]
mod test {
    extern crate std;

    use soroban_sdk::{
        auth::Context,
        contract, contractimpl,
        testutils::Address as _,
        vec, Address, Env, String, Vec,
    };
    use stellar_accounts::{
        policies::Policy,
        smart_account::{ContextRule, ContextRuleType, Signer},
    };

    use crate::{EmployerSmartAccount, EmployerSmartAccountClient, PayrollPolicyParams};

    #[contract]
    struct TestPayrollPolicy;

    #[contractimpl]
    impl Policy for TestPayrollPolicy {
        type AccountParams = PayrollPolicyParams;

        fn install(
            e: &Env,
            install_params: PayrollPolicyParams,
            context_rule: ContextRule,
            smart_account: Address,
        ) {
            smart_account.require_auth();
            e.storage()
                .instance()
                .set(&context_rule.id, &install_params.max_cycle_spend);
        }

        fn enforce(
            _e: &Env,
            _context: Context,
            _authenticated_signers: Vec<Signer>,
            _context_rule: ContextRule,
            _smart_account: Address,
        ) {
        }

        fn uninstall(_e: &Env, _context_rule: ContextRule, _smart_account: Address) {}
    }

    #[test]
    fn admin_can_install_payroll_rule_and_trigger_policy_install() {
        let e = Env::default();
        e.mock_all_auths();

        let admin = Address::generate(&e);
        let contractor = Address::generate(&e);
        let target_token = Address::generate(&e);
        let policy_id = e.register(TestPayrollPolicy, ());

        let account_id = e.register(EmployerSmartAccount, (admin.clone(),));
        let client = EmployerSmartAccountClient::new(&e, &account_id);

        let rule = client.install_payroll_rule(
            &target_token,
            &String::from_str(&e, "payroll_rule_1"),
            &vec![&e, Signer::Delegated(admin)],
            &policy_id,
            &10_000,
            &17_280,
            &vec![&e, contractor],
        );

        assert_eq!(rule.id, 1);
        assert_eq!(rule.context_type, ContextRuleType::CallContract(target_token));
        assert_eq!(rule.policies.len(), 1);
        assert_eq!(rule.policies.get(0), Some(policy_id.clone()));

        e.as_contract(&policy_id, || {
            let stored_cap: Option<i128> = e.storage().instance().get(&rule.id);
            assert_eq!(stored_cap, Some(10_000));
        });
    }

    #[test]
    #[should_panic]
    fn unauthorized_caller_cannot_install_payroll_rule() {
        let e = Env::default();
        let admin = Address::generate(&e);
        let contractor = Address::generate(&e);
        let target_token = Address::generate(&e);
        let policy_id = e.register(TestPayrollPolicy, ());

        e.mock_all_auths();
        let account_id = e.register(EmployerSmartAccount, (admin.clone(),));
        let client = EmployerSmartAccountClient::new(&e, &account_id);

        // Strip all auths: installing a payroll rule without admin auth must panic
        e.set_auths(&[]);
        client.install_payroll_rule(
            &target_token,
            &String::from_str(&e, "unauthorized_rule"),
            &vec![&e, Signer::Delegated(admin)],
            &policy_id,
            &10_000,
            &17_280,
            &vec![&e, contractor],
        );
    }
}
