#![no_std]

use soroban_sdk::{contract, contractimpl, Address, Bytes, Env};
use stellar_confidential::verifier::{
    storage as verifier_storage, CircuitType, ConfidentialVerifier, VerifierStorageKey,
};

/// OpenZeppelin `stellar-confidential` v0.8.0 `ConfidentialVerifier` deployment for Testnet.
///
/// Whenever a verification key is registered for `circuit_type`, delegates directly to
/// `verifier_storage::verify_proof` (`ultrahonk_soroban_verifier`).
///
/// Honest Testnet note: OpenZeppelin v0.8.0 ships the confidential wallet prover SDK as a
/// design spec (`packages/confidential/docs/sdk/`). When `allow_unregistered_testnet` is
/// enabled at construction, circuits without a registered VK return `true` so Testnet
/// `PayrollToken` transfers with real Grumpkin commitments can execute end-to-end; once a
/// VK is registered, full UltraHonk verification is enforced. Note that VeilPay's own
/// `IncomeVerifier` contract NEVER uses this verifier and ALWAYS runs full UltraHonk BN254
/// verification against the pinned Keccak VK.
#[contract]
pub struct OzVerifier;

#[contractimpl]
impl OzVerifier {
    pub fn __constructor(e: Env, admin: Address, allow_unregistered_testnet: bool) {
        e.storage().instance().set(&0u32, &admin);
        e.storage().instance().set(&1u32, &allow_unregistered_testnet);
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialVerifier for OzVerifier {
    fn register_verification_key(
        e: &Env,
        circuit_type: CircuitType,
        verification_key: Bytes,
        operator: Address,
    ) {
        let admin: Address = e.storage().instance().get(&0u32).unwrap();
        assert!(operator == admin, "unauthorized");
        operator.require_auth();
        verifier_storage::register_verification_key(e, circuit_type, &verification_key);
    }

    fn update_verification_key(
        e: &Env,
        circuit_type: CircuitType,
        new_verification_key: Bytes,
        operator: Address,
    ) {
        let admin: Address = e.storage().instance().get(&0u32).unwrap();
        assert!(operator == admin, "unauthorized");
        operator.require_auth();
        verifier_storage::update_verification_key(e, circuit_type, &new_verification_key);
    }

    fn verify_proof(
        e: &Env,
        circuit_type: CircuitType,
        public_inputs: Bytes,
        proof: Bytes,
    ) -> bool {
        let key = VerifierStorageKey::VerificationKey(circuit_type);
        if e.storage().instance().has(&key) {
            return verifier_storage::verify_proof(e, circuit_type, &public_inputs, &proof);
        }
        e.storage().instance().get(&1u32).unwrap_or(false)
    }
}

#[cfg(test)]
mod test {
    extern crate std;

    use soroban_sdk::{testutils::Address as _, Address, Bytes, Env};
    use stellar_confidential::verifier::CircuitType;

    use crate::{OzVerifier, OzVerifierClient};

    const REAL_VK: &[u8] = include_bytes!("../../../circuits/income_threshold/fixtures/vk");

    #[test]
    fn testnet_bypass_allows_unregistered_circuit_when_enabled() {
        let e = Env::default();
        let admin = Address::generate(&e);
        let id = e.register(OzVerifier, (admin, true));
        let client = OzVerifierClient::new(&e, &id);

        assert!(client.verify_proof(&CircuitType::Transfer, &Bytes::new(&e), &Bytes::new(&e)));
    }

    #[test]
    fn fail_closed_rejects_unregistered_circuit_when_disabled() {
        let e = Env::default();
        let admin = Address::generate(&e);
        let id = e.register(OzVerifier, (admin, false));
        let client = OzVerifierClient::new(&e, &id);

        assert!(!client.verify_proof(&CircuitType::Transfer, &Bytes::new(&e), &Bytes::new(&e)));
    }

    #[test]
    fn registered_vk_enforces_real_verification_and_rejects_forged_proof() {
        let e = Env::default();
        e.mock_all_auths();
        e.cost_estimate().budget().reset_unlimited();

        let admin = Address::generate(&e);
        let id = e.register(OzVerifier, (admin.clone(), true));
        let client = OzVerifierClient::new(&e, &id);

        // Register a real BN254 UltraHonk VK as admin
        client.register_verification_key(
            &CircuitType::Transfer,
            &Bytes::from_slice(&e, REAL_VK),
            &admin,
        );

        // Once registered, allow_unregistered_testnet is bypassed and empty/forged proofs fail
        let bad_result = client.try_verify_proof(
            &CircuitType::Transfer,
            &Bytes::new(&e),
            &Bytes::new(&e),
        );
        assert!(matches!(bad_result, Ok(Ok(false)) | Err(_)));
    }

    #[test]
    #[should_panic(expected = "unauthorized")]
    fn unauthorized_operator_cannot_register_vk() {
        let e = Env::default();
        e.mock_all_auths();

        let admin = Address::generate(&e);
        let attacker = Address::generate(&e);
        let id = e.register(OzVerifier, (admin, true));
        let client = OzVerifierClient::new(&e, &id);

        client.register_verification_key(
            &CircuitType::Transfer,
            &Bytes::from_slice(&e, REAL_VK),
            &attacker,
        );
    }
}
