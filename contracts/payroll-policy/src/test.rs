extern crate std;

use soroban_sdk::{
    auth::{Context, ContractContext},
    symbol_short,
    testutils::{Address as _, Ledger},
    vec, Address, Bytes, Env, IntoVal, String, Symbol, Vec,
};
use stellar_accounts::smart_account::{ContextRule, ContextRuleType, Signer};

use crate::{PayrollPolicy, PayrollPolicyClient, PayrollPolicyError, PayrollPolicyParams};

fn make_rule(e: &Env, id: u32, target_contract: Address) -> ContextRule {
    ContextRule {
        id,
        context_type: ContextRuleType::CallContract(target_contract),
        name: String::from_str(e, "payroll_cycle"),
        signers: Vec::new(e),
        policies: Vec::new(e),
        signer_ids: Vec::new(e),
        policy_ids: Vec::new(e),
        valid_until: None,
    }
}

fn make_transfer_ctx(
    e: &Env,
    contract: Address,
    from: Address,
    to: Address,
    amount: i128,
) -> Context {
    Context::Contract(ContractContext {
        contract,
        fn_name: symbol_short!("transfer"),
        args: (from, to, amount).into_val(e),
    })
}

#[test]
fn happy_path_install_preflight_enforce_and_rolling_cycle_reset() {
    let e = Env::default();
    e.mock_all_auths();
    e.ledger().set_sequence_number(100);

    let policy_id = e.register(PayrollPolicy, ());
    let client = PayrollPolicyClient::new(&e, &policy_id);

    let smart_account = Address::generate(&e);
    let payroll_token = Address::generate(&e);
    let emp1 = Address::generate(&e);
    let emp2 = Address::generate(&e);
    let signer = Signer::Delegated(Address::generate(&e));
    let rule = make_rule(&e, 1, payroll_token.clone());

    let params = PayrollPolicyParams {
        max_cycle_spend: 10_000,
        cycle_ledgers: 50,
        allowed_recipients: vec![&e, emp1.clone(), emp2.clone()],
    };
    client.install(&params, &rule, &smart_account);

    // Pre-flight check for autonomous/x402 runner
    assert!(client.can_execute(&smart_account, &1, &emp1, &2_400));
    assert_eq!(client.get_remaining_cycle_budget(&smart_account, &1), 10_000);

    // Enforce 3 payroll disbursements: 2400 + 2400 + 2600 = 7400 <= 10000
    for amt in [2_400i128, 2_400, 2_600] {
        let ctx = make_transfer_ctx(&e, payroll_token.clone(), smart_account.clone(), emp1.clone(), amt);
        client.enforce(&ctx, &vec![&e, signer.clone()], &rule, &smart_account);
    }

    assert_eq!(client.get_remaining_cycle_budget(&smart_account, &1), 2_600);
    assert!(client.can_execute(&smart_account, &1, &emp2, &2_600));
    assert!(!client.can_execute(&smart_account, &1, &emp2, &2_601));

    // Confidential transfer to allowlisted recipient succeeds
    let conf_ctx = Context::Contract(ContractContext {
        contract: payroll_token.clone(),
        fn_name: Symbol::new(&e, "confidential_transfer"),
        args: (smart_account.clone(), emp2.clone(), Bytes::new(&e)).into_val(&e),
    });
    client.enforce(&conf_ctx, &vec![&e, signer.clone()], &rule, &smart_account);

    // Advance ledger past rolling cycle window (100 + 50 = 150) -> budget resets
    e.ledger().set_sequence_number(151);
    assert_eq!(client.get_remaining_cycle_budget(&smart_account, &1), 10_000);
    assert!(client.can_execute(&smart_account, &1, &emp2, &10_000));
}

#[test]
fn adversarial_rejects_unlisted_recipient_and_over_cap_spend() {
    let e = Env::default();
    e.mock_all_auths();
    e.ledger().set_sequence_number(200);

    let policy_id = e.register(PayrollPolicy, ());
    let client = PayrollPolicyClient::new(&e, &policy_id);

    let smart_account = Address::generate(&e);
    let payroll_token = Address::generate(&e);
    let emp1 = Address::generate(&e);
    let attacker = Address::generate(&e);
    let signer = Signer::Delegated(Address::generate(&e));
    let rule = make_rule(&e, 1, payroll_token.clone());

    client.install(
        &PayrollPolicyParams {
            max_cycle_spend: 5_000,
            cycle_ledgers: 100,
            allowed_recipients: vec![&e, emp1.clone()],
        },
        &rule,
        &smart_account,
    );

    // 1. Unlisted recipient rejected in both can_execute and enforce
    assert!(!client.can_execute(&smart_account, &1, &attacker, &100));
    let bad_recip_ctx = make_transfer_ctx(&e, payroll_token.clone(), smart_account.clone(), attacker.clone(), 100);
    let res = client.try_enforce(&bad_recip_ctx, &vec![&e, signer.clone()], &rule, &smart_account);
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            PayrollPolicyError::RecipientNotAllowed as u32
        )))
    );

    // 2. Unlisted recipient rejected for confidential_transfer too
    let bad_conf_ctx = Context::Contract(ContractContext {
        contract: payroll_token.clone(),
        fn_name: Symbol::new(&e, "confidential_transfer"),
        args: (smart_account.clone(), attacker, Bytes::new(&e)).into_val(&e),
    });
    let res_conf = client.try_enforce(&bad_conf_ctx, &vec![&e, signer.clone()], &rule, &smart_account);
    assert_eq!(
        res_conf,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            PayrollPolicyError::RecipientNotAllowed as u32
        )))
    );

    // 3. Over-cap spend rejected (4,000 ok, then +1,500 = 5,500 > 5,000 rejected)
    let ok_ctx = make_transfer_ctx(&e, payroll_token.clone(), smart_account.clone(), emp1.clone(), 4_000);
    client.enforce(&ok_ctx, &vec![&e, signer.clone()], &rule, &smart_account);

    assert!(!client.can_execute(&smart_account, &1, &emp1, &1_500));
    let over_ctx = make_transfer_ctx(&e, payroll_token.clone(), smart_account.clone(), emp1, 1_500);
    let res_cap = client.try_enforce(&over_ctx, &vec![&e, signer.clone()], &rule, &smart_account);
    assert_eq!(
        res_cap,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            PayrollPolicyError::CycleSpendExceeded as u32
        )))
    );

    // 4. Disallowed function name rejected (fail-closed)
    let bad_fn_ctx = Context::Contract(ContractContext {
        contract: payroll_token,
        fn_name: symbol_short!("drain"),
        args: Vec::new(&e),
    });
    let res_fn = client.try_enforce(&bad_fn_ctx, &vec![&e, signer], &rule, &smart_account);
    assert_eq!(
        res_fn,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            PayrollPolicyError::NotAllowed as u32
        )))
    );
}

#[test]
fn adversarial_enforces_exact_boundary_spend_and_rejects_plus_one() {
    let e = Env::default();
    e.mock_all_auths();
    e.ledger().set_sequence_number(300);

    let policy_id = e.register(PayrollPolicy, ());
    let client = PayrollPolicyClient::new(&e, &policy_id);

    let smart_account = Address::generate(&e);
    let payroll_token = Address::generate(&e);
    let emp = Address::generate(&e);
    let signer = Signer::Delegated(Address::generate(&e));
    let rule = make_rule(&e, 1, payroll_token.clone());

    client.install(
        &PayrollPolicyParams {
            max_cycle_spend: 10_000,
            cycle_ledgers: 100,
            allowed_recipients: vec![&e, emp.clone()],
        },
        &rule,
        &smart_account,
    );

    // Exact cap (10,000 == max_cycle_spend) must succeed
    assert!(client.can_execute(&smart_account, &1, &emp, &10_000));
    assert!(!client.can_execute(&smart_account, &1, &emp, &10_001));

    let exact_ctx = make_transfer_ctx(&e, payroll_token.clone(), smart_account.clone(), emp.clone(), 10_000);
    client.enforce(&exact_ctx, &vec![&e, signer.clone()], &rule, &smart_account);
    assert_eq!(client.get_remaining_cycle_budget(&smart_account, &1), 0);

    // +1 stroop above cap must fail closed with CycleSpendExceeded
    let plus_one_ctx = make_transfer_ctx(&e, payroll_token, smart_account.clone(), emp, 1);
    let res = client.try_enforce(&plus_one_ctx, &vec![&e, signer], &rule, &smart_account);
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            PayrollPolicyError::CycleSpendExceeded as u32
        )))
    );
}

#[test]
#[should_panic]
fn adversarial_rejects_unauthorized_uninstall_of_another_account_rule() {
    let e = Env::default();
    e.ledger().set_sequence_number(400);

    let policy_id = e.register(PayrollPolicy, ());
    let client = PayrollPolicyClient::new(&e, &policy_id);

    let smart_account = Address::generate(&e);
    let payroll_token = Address::generate(&e);
    let emp = Address::generate(&e);
    let rule = make_rule(&e, 1, payroll_token);

    // Install with mocked auth first
    e.mock_all_auths();
    client.install(
        &PayrollPolicyParams {
            max_cycle_spend: 10_000,
            cycle_ledgers: 100,
            allowed_recipients: vec![&e, emp],
        },
        &rule,
        &smart_account,
    );

    // Clear auths so an unauthorized caller attempting to uninstall smart_account's rule panics
    e.set_auths(&[]);
    client.uninstall(&rule, &smart_account);
}
