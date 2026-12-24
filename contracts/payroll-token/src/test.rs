extern crate std;

use oz_verifier::{OzVerifier, OzVerifierClient};
use soroban_sdk::{
    contract, contractimpl,
    testutils::Address as _,
    token::{StellarAssetClient, TokenClient},
    xdr::ToXdr,
    Address, Bytes, BytesN, Env,
};
use stellar_confidential::{
    auditor::{storage as auditor_storage, ConfidentialAuditor},
    verifier::{CircuitType, ConfidentialVerifier},
    RegisterData, RegisterPayload, TransferData, TransferPayload, WithdrawData, WithdrawPayload,
};

use crate::{PayrollToken, PayrollTokenClient};

const REAL_VK: &[u8] = include_bytes!("../../../circuits/income_threshold/fixtures/vk");

const GRUMPKIN_G_BYTES: [u8; 64] = [
    0x08, 0x3e, 0x79, 0x11, 0xd8, 0x35, 0x09, 0x76, 0x29, 0xf0, 0x06, 0x75, 0x31, 0xfc, 0x15, 0xca,
    0xfd, 0x79, 0xa8, 0x9b, 0xee, 0xcb, 0x39, 0x90, 0x3f, 0x69, 0x57, 0x2c, 0x63, 0x6f, 0x4a, 0x5a,
    0x1a, 0x7f, 0x5e, 0xfa, 0xad, 0x7f, 0x31, 0x5c, 0x25, 0xa9, 0x18, 0xf3, 0x0c, 0xc8, 0xd7, 0x33,
    0x3f, 0xcc, 0xab, 0x7a, 0xd7, 0xc9, 0x0f, 0x14, 0xde, 0x81, 0xbc, 0xc5, 0x28, 0xf9, 0x93, 0x5d,
];

/// Real Grumpkin commitments from `circuits/income_threshold` for amounts [2400, 2400, 2600]
/// and blindings [111111, 222222, 333333].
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

fn canonical_field(e: &Env, seed: u8) -> BytesN<32> {
    let mut b = [seed; 32];
    b[0] = 0;
    BytesN::from_array(e, &b)
}

#[contract]
struct TestAuditor;

#[contractimpl]
impl TestAuditor {
    pub fn __constructor(e: Env, key: BytesN<64>) {
        auditor_storage::register_key(&e, 0, &key);
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialAuditor for TestAuditor {
    fn register_key(e: &Env, auditor_id: u32, key: BytesN<64>, _operator: Address) {
        auditor_storage::register_key(e, auditor_id, &key);
    }

    fn rotate_key(e: &Env, auditor_id: u32, new_key: BytesN<64>, _operator: Address) {
        auditor_storage::rotate_key(e, auditor_id, &new_key);
    }
}

#[contract]
struct ToggleVerifier;

#[contractimpl]
impl ToggleVerifier {
    pub fn set_accept(e: Env, accept: bool) {
        e.storage().instance().set(&0u32, &accept);
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialVerifier for ToggleVerifier {
    fn register_verification_key(_e: &Env, _ct: CircuitType, _vk: Bytes, _op: Address) {}
    fn update_verification_key(_e: &Env, _ct: CircuitType, _vk: Bytes, _op: Address) {}
    fn verify_proof(e: &Env, _ct: CircuitType, _pi: Bytes, _proof: Bytes) -> bool {
        e.storage().instance().get(&0u32).unwrap_or(true)
    }
}

fn make_register_data(e: &Env) -> Bytes {
    let g = BytesN::from_array(e, &GRUMPKIN_G_BYTES);
    RegisterData {
        payload: RegisterPayload {
            y: g.clone(),
            pvk: g,
        },
        proof: Bytes::new(e),
    }
    .to_xdr(e)
}

fn make_transfer_data(e: &Env, c_transfer: BytesN<64>, salt: u8) -> Bytes {
    let g = BytesN::from_array(e, &GRUMPKIN_G_BYTES);
    TransferData {
        payload: TransferPayload {
            c_spend_new: g.clone(),
            c_transfer,
            r_e_point: g,
            v_tilde: canonical_field(e, salt),
            b_tilde: canonical_field(e, salt + 1),
            sigma: canonical_field(e, salt + 2),
            v_tilde_aud_r: canonical_field(e, salt + 3),
            r_tilde_aud_r: canonical_field(e, salt + 4),
            v_tilde_aud_s: canonical_field(e, salt + 5),
            b_tilde_aud_s: canonical_field(e, salt + 6),
            r_tilde_aud_s: canonical_field(e, salt + 7),
        },
        proof: Bytes::new(e),
    }
    .to_xdr(e)
}

#[test]
fn happy_path_three_confidential_payroll_transfers_record_immutable_receipts() {
    let e = Env::default();
    e.mock_all_auths();

    let token_admin = Address::generate(&e);
    let underlying = e.register_stellar_asset_contract_v2(token_admin).address();
    let auditor_key = BytesN::from_array(&e, &GRUMPKIN_G_BYTES);
    let auditor = e.register(TestAuditor, (auditor_key,));
    let verifier = e.register(ToggleVerifier, ());

    let payroll_id = e.register(PayrollToken, (underlying.clone(), verifier, auditor));
    let client = PayrollTokenClient::new(&e, &payroll_id);

    let employer = Address::generate(&e);
    let contractor = Address::generate(&e);

    client.register(&employer, &0, &make_register_data(&e));
    client.register(&contractor, &0, &make_register_data(&e));

    StellarAssetClient::new(&e, &underlying).mint(&employer, &10_000);
    client.deposit(&employer, &employer, &10_000);
    client.merge(&employer);

    let c0 = hex_to_bytes64(&e, C0_HEX);
    let c1 = hex_to_bytes64(&e, C1_HEX);
    let c2 = hex_to_bytes64(&e, C2_HEX);

    client.confidential_transfer(&employer, &contractor, &make_transfer_data(&e, c0.clone(), 10));
    client.confidential_transfer(&employer, &contractor, &make_transfer_data(&e, c1.clone(), 20));
    client.confidential_transfer(&employer, &contractor, &make_transfer_data(&e, c2.clone(), 30));

    assert_eq!(client.get_employee_period_count(&contractor), 3);

    let r1 = client.get_receipt(&contractor, &1).unwrap();
    let r2 = client.get_receipt(&contractor, &2).unwrap();
    let r3 = client.get_receipt(&contractor, &3).unwrap();

    assert_eq!(r1.employer, employer);
    assert_eq!(r1.employee, contractor);
    assert_eq!(r1.commitment_point, c0);
    assert_eq!(r2.commitment_point, c1);
    assert_eq!(r3.commitment_point, c2);

    assert!(client.verify_receipt_commitment(&contractor, &1, &c0));
    assert!(client.verify_receipt_commitment(&contractor, &2, &c1));
    assert!(client.verify_receipt_commitment(&contractor, &3, &c2));
    assert!(!client.verify_receipt_commitment(&contractor, &1, &c2));
}

#[test]
fn adversarial_failed_proof_rolls_back_receipt_recording() {
    let e = Env::default();
    e.mock_all_auths();

    let token_admin = Address::generate(&e);
    let underlying = e.register_stellar_asset_contract_v2(token_admin).address();
    let auditor_key = BytesN::from_array(&e, &GRUMPKIN_G_BYTES);
    let auditor = e.register(TestAuditor, (auditor_key,));
    let verifier_id = e.register(ToggleVerifier, ());
    let verifier_client = ToggleVerifierClient::new(&e, &verifier_id);

    let payroll_id = e.register(PayrollToken, (underlying, verifier_id, auditor));
    let client = PayrollTokenClient::new(&e, &payroll_id);

    let employer = Address::generate(&e);
    let contractor = Address::generate(&e);
    client.register(&employer, &0, &make_register_data(&e));
    client.register(&contractor, &0, &make_register_data(&e));

    // Flip verifier to reject transfer proof
    verifier_client.set_accept(&false);

    let c0 = hex_to_bytes64(&e, C0_HEX);
    let res = client.try_confidential_transfer(&employer, &contractor, &make_transfer_data(&e, c0, 10));
    assert!(res.is_err());

    // Atomic rollback: no receipt may exist after a rejected proof
    assert_eq!(client.get_employee_period_count(&contractor), 0);
    assert_eq!(client.get_receipt(&contractor, &1), None);
}

fn make_empty_withdraw_data(e: &Env, salt: u8) -> Bytes {
    let g = BytesN::from_array(e, &GRUMPKIN_G_BYTES);
    WithdrawData {
        payload: WithdrawPayload {
            c_spend_new: g.clone(),
            b_tilde: canonical_field(e, salt),
            r_e_point: g,
            sigma: canonical_field(e, salt + 1),
            b_tilde_aud_s: canonical_field(e, salt + 2),
            r_tilde_aud_s: canonical_field(e, salt + 3),
        },
        proof: Bytes::new(e),
    }
    .to_xdr(e)
}

#[test]
fn exploit_regression_registered_withdraw_vk_blocks_empty_proof_drain() {
    let e = Env::default();
    e.mock_all_auths();
    e.cost_estimate().budget().reset_unlimited();

    let token_admin = Address::generate(&e);
    let underlying = e.register_stellar_asset_contract_v2(token_admin).address();
    let auditor_key = BytesN::from_array(&e, &GRUMPKIN_G_BYTES);
    let auditor = e.register(TestAuditor, (auditor_key,));

    // Deploy real OzVerifier with allow_unregistered_testnet = true (matching live Testnet)
    let verifier_admin = Address::generate(&e);
    let oz_verifier_id = e.register(OzVerifier, (verifier_admin.clone(), true));
    let oz_verifier = OzVerifierClient::new(&e, &oz_verifier_id);

    // Lock ONLY CircuitType::Withdraw with a real UltraHonk VK
    oz_verifier.register_verification_key(
        &CircuitType::Withdraw,
        &Bytes::from_slice(&e, REAL_VK),
        &verifier_admin,
    );

    let payroll_id = e.register(PayrollToken, (underlying.clone(), oz_verifier_id, auditor));
    let payroll = PayrollTokenClient::new(&e, &payroll_id);

    let victim = Address::generate(&e);
    let attacker = Address::generate(&e);

    payroll.register(&victim, &0, &make_register_data(&e));
    payroll.register(&attacker, &0, &make_register_data(&e));

    // Victim deposits 10,000 underlying tokens into PayrollToken
    StellarAssetClient::new(&e, &underlying).mint(&victim, &10_000);
    payroll.deposit(&victim, &victim, &10_000);
    payroll.merge(&victim);

    let underlying_token = TokenClient::new(&e, &underlying);
    assert_eq!(underlying_token.balance(&payroll_id), 10_000);
    assert_eq!(underlying_token.balance(&attacker), 0);

    // Attacker attempts to drain victim's deposited pool via withdraw with an empty proof
    let drain_res = payroll.try_withdraw(
        &attacker,
        &attacker,
        &10_000,
        &make_empty_withdraw_data(&e, 40),
    );
    assert!(
        drain_res.is_err(),
        "empty-proof withdraw must be rejected once Withdraw VK is registered"
    );

    // Zero funds drained from PayrollToken
    assert_eq!(underlying_token.balance(&attacker), 0);
    assert_eq!(underlying_token.balance(&payroll_id), 10_000);

    // Meanwhile, unregistered Transfer continues working for Testnet interactive confidential_transfer
    let c0 = hex_to_bytes64(&e, C0_HEX);
    payroll.confidential_transfer(&victim, &attacker, &make_transfer_data(&e, c0, 50));
    assert_eq!(payroll.get_employee_period_count(&attacker), 1);
}
