extern crate std;

use soroban_sdk::{
    contract, contractimpl,
    testutils::Address as _,
    vec, Address, Bytes, BytesN, Env, String,
};

use crate::{
    IncomeVerifier, IncomeVerifierClient, IncomeVerifierError, PayrollReceipt,
};

/// Real Barretenberg 0.87.0 Keccak VK (1,760 bytes) and UltraHonk proof (14,592 bytes)
/// generated from `circuits/income_threshold/src/main.nr` for amounts [2400, 2400, 2600]
/// (total = 7400 >= 6000) with blindings [111111, 222222, 333333].
const REAL_VK: &[u8] = include_bytes!("../../../circuits/income_threshold/fixtures/vk");
const REAL_PROOF: &[u8] = include_bytes!("../../../circuits/income_threshold/fixtures/proof.bin");

const C0_HEX: &str = "1283cd80629745f2b1deef3858a8430a601f3d3703f70306b94fe3ce4a5f4d390515a8d76053e68a2939b818f77af33e9ef12f2e64094f591d53142aef3892b1";
const C1_HEX: &str = "2053edab498ca0d2b36f670868a1474ee6d2e577df9575bb267b0ab190f14cd4016cad46edb8d5ad5943dfd097a99fe58b9e2dfabd7158b9f0041e7df9eb2f19";
const C2_HEX: &str = "00fc1188a8f7e2885777107804dbe338a600805df7efa0864d38270beb8704f8133a0af832c68bd520b553049430614e0a58e1cad9950181018b9df0dac8579a";

fn hex_to_bytes64(e: &Env, hex_str: &str) -> BytesN<64> {
    let bytes = hex_str.as_bytes();
    let mut out = [0u8; 64];
    for i in 0..64 {
        let hi = (bytes[i * 2] as char).to_digit(16).unwrap() as u8;
        let lo = (bytes[i * 2 + 1] as char).to_digit(16).unwrap() as u8;
        out[i] = (hi << 4) | lo;
    }
    BytesN::from_array(e, &out)
}

/// Test receipt store mirroring `PayrollToken::get_receipt`.
#[contract]
struct TestReceiptLog;

#[contractimpl]
impl TestReceiptLog {
    pub fn put_receipt(e: Env, receipt: PayrollReceipt) {
        e.storage()
            .persistent()
            .set(&(receipt.employee.clone(), receipt.period_id), &receipt);
    }

    pub fn get_receipt(e: Env, employee: Address, period_id: u32) -> Option<PayrollReceipt> {
        e.storage().persistent().get(&(employee, period_id))
    }
}

fn setup_verifier(
    e: &Env,
) -> (
    Address,
    Address,
    Address,
    TestReceiptLogClient<'_>,
    IncomeVerifierClient<'_>,
) {
    e.cost_estimate().budget().reset_unlimited();
    e.mock_all_auths();

    let admin = Address::generate(e);
    let employer = Address::generate(e);
    let employee = Address::generate(e);

    let receipt_log_id = e.register(TestReceiptLog, ());
    let log = TestReceiptLogClient::new(e, &receipt_log_id);

    for (pid, hex_c) in [(1u32, C0_HEX), (2u32, C1_HEX), (3u32, C2_HEX)] {
        log.put_receipt(&PayrollReceipt {
            employer: employer.clone(),
            employee: employee.clone(),
            period_id: pid,
            commitment_point: hex_to_bytes64(e, hex_c),
            ledger_sequence: 100 + pid,
        });
    }

    let verifier_id = e.register(
        IncomeVerifier,
        (admin.clone(), Bytes::from_slice(e, REAL_VK), receipt_log_id),
    );
    let verifier = IncomeVerifierClient::new(e, &verifier_id);
    verifier.register_employer(
        &admin,
        &employer,
        &String::from_str(e, "Meridian Labs Global"),
    );

    (admin, employer, employee, log, verifier)
}

#[test]
fn happy_path_real_ultrahonk_proof_verifies_against_registered_employer_receipts() {
    let e = Env::default();
    let (_admin, employer, employee, _log, verifier) = setup_verifier(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    assert_eq!(verifier.vk_len(), 1760);
    assert!(verifier.is_registered_employer(&employer));
    assert_eq!(
        verifier.get_employer_label(&employer),
        Some(String::from_str(&e, "Meridian Labs Global"))
    );

    let verified = verifier.verify_income_proof(&employee, &vec![&e, 1, 2, 3], &6000, &proof);
    assert!(verified);

    let att = verifier.get_attestation(&employee, &6000).unwrap();
    assert_eq!(att.recipient, employee);
    assert_eq!(att.employer, employer);
    assert!(att.employer_verified);
    assert_eq!(att.threshold, 6000);
    assert_eq!(att.periods, vec![&e, 1, 2, 3]);
    assert_eq!(att.latest_receipt_ledger, 103);
}

#[test]
fn adversarial_rejects_unanchored_receipts_wrong_threshold_and_duplicate_periods() {
    let e = Env::default();
    let (_admin, employer, employee, log, verifier) = setup_verifier(&e);
    let unanchored_user = Address::generate(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    // 1. Unanchored recipient (no receipts in PayrollToken) -> ReceiptNotFound
    let res_unanchored = verifier.try_verify_income_proof(
        &unanchored_user,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res_unanchored,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::ReceiptNotFound as u32
        )))
    );

    // 2. Claiming higher threshold (8,000 > proven 6,000 / 7,400) -> InvalidProof
    let res_threshold = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 1, 2, 3],
        &8000,
        &proof,
    );
    assert_eq!(
        res_threshold,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::InvalidProof as u32
        )))
    );

    // 3. Duplicate period IDs ([1, 1, 2]) -> DuplicatePeriodId
    let res_dup = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 1, 1, 2],
        &6000,
        &proof,
    );
    assert_eq!(
        res_dup,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::DuplicatePeriodId as u32
        )))
    );

    // 4. Tampered on-chain commitment (receipt period 3 replaced with C0) -> InvalidProof
    log.put_receipt(&PayrollReceipt {
        employer,
        employee: employee.clone(),
        period_id: 3,
        commitment_point: hex_to_bytes64(&e, C0_HEX),
        ledger_sequence: 103,
    });
    let res_mismatch = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res_mismatch,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::InvalidProof as u32
        )))
    );
}

#[test]
fn adversarial_rejects_cross_employee_receipt_theft() {
    let e = Env::default();
    let (_admin, employer, _employee_a, log, verifier) = setup_verifier(&e);
    let employee_b = Address::generate(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    // Employee B holds different receipts (all C0) from the same registered employer
    for pid in 1u32..=3 {
        log.put_receipt(&PayrollReceipt {
            employer: employer.clone(),
            employee: employee_b.clone(),
            period_id: pid,
            commitment_point: hex_to_bytes64(&e, C0_HEX),
            ledger_sequence: 200 + pid,
        });
    }

    // Employee B cannot replay Employee A's valid proof under Employee B's address
    let res = verifier.try_verify_income_proof(
        &employee_b,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::InvalidProof as u32
        )))
    );
}

#[test]
fn adversarial_rejects_nonexistent_period_id() {
    let e = Env::default();
    let (_admin, _employer, employee, _log, verifier) = setup_verifier(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    let res = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 1, 2, 99],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::ReceiptNotFound as u32
        )))
    );
}

#[test]
fn adversarial_rejects_mismatched_commitment_ordering() {
    let e = Env::default();
    let (_admin, _employer, employee, _log, verifier) = setup_verifier(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    let res = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 3, 2, 1],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::InvalidProof as u32
        )))
    );
}

#[test]
fn adversarial_rejects_self_transfer_wash_receipt() {
    let e = Env::default();
    let (admin, _employer, _employee, log, verifier) = setup_verifier(&e);
    let wash_actor = Address::generate(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    // Even if wash_actor somehow became a registered employer, self-transfers must fail closed
    verifier.register_employer(
        &admin,
        &wash_actor,
        &String::from_str(&e, "Self-Transfer LLC"),
    );

    for (pid, hex_c) in [(1u32, C0_HEX), (2u32, C1_HEX), (3u32, C2_HEX)] {
        log.put_receipt(&PayrollReceipt {
            employer: wash_actor.clone(),
            employee: wash_actor.clone(),
            period_id: pid,
            commitment_point: hex_to_bytes64(&e, hex_c),
            ledger_sequence: 300 + pid,
        });
    }

    let res = verifier.try_verify_income_proof(
        &wash_actor,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::SelfTransferNotAllowed as u32
        )))
    );
}

#[test]
fn adversarial_rejects_unregistered_employer_receipt() {
    let e = Env::default();
    let (_admin, _employer, _employee, log, verifier) = setup_verifier(&e);
    let rogue_sender = Address::generate(&e);
    let recipient = Address::generate(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    assert!(!verifier.is_registered_employer(&rogue_sender));

    for (pid, hex_c) in [(1u32, C0_HEX), (2u32, C1_HEX), (3u32, C2_HEX)] {
        log.put_receipt(&PayrollReceipt {
            employer: rogue_sender.clone(),
            employee: recipient.clone(),
            period_id: pid,
            commitment_point: hex_to_bytes64(&e, hex_c),
            ledger_sequence: 400 + pid,
        });
    }

    let res = verifier.try_verify_income_proof(
        &recipient,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::UnregisteredEmployer as u32
        )))
    );
}

#[test]
fn adversarial_rejects_mixed_employer_receipts() {
    let e = Env::default();
    let (admin, employer_a, employee, log, verifier) = setup_verifier(&e);
    let employer_b = Address::generate(&e);
    let proof = Bytes::from_slice(&e, REAL_PROOF);

    // Register employer_b too so rejection is strictly due to mixed issuers
    verifier.register_employer(
        &admin,
        &employer_b,
        &String::from_str(&e, "Second Registered Employer"),
    );

    // Replace period 3 with a receipt from employer_b while periods 1-2 are from employer_a
    log.put_receipt(&PayrollReceipt {
        employer: employer_b,
        employee: employee.clone(),
        period_id: 3,
        commitment_point: hex_to_bytes64(&e, C2_HEX),
        ledger_sequence: 503,
    });
    assert!(verifier.is_registered_employer(&employer_a));

    let res = verifier.try_verify_income_proof(
        &employee,
        &vec![&e, 1, 2, 3],
        &6000,
        &proof,
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::MixedEmployersNotAllowed as u32
        )))
    );
}

#[test]
fn adversarial_rejects_unauthorized_register_employer() {
    let e = Env::default();
    let (_admin, _employer, _employee, _log, verifier) = setup_verifier(&e);
    let attacker = Address::generate(&e);
    let fake_employer = Address::generate(&e);

    let res = verifier.try_register_employer(
        &attacker,
        &fake_employer,
        &String::from_str(&e, "Rogue Co"),
    );
    assert_eq!(
        res,
        Err(Ok(soroban_sdk::Error::from_contract_error(
            IncomeVerifierError::Unauthorized as u32
        )))
    );
}
