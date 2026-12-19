#![no_std]

use soroban_sdk::{contract, contractimpl, Address, BytesN, Env};
use stellar_confidential::auditor::{storage as auditor_storage, ConfidentialAuditor};

#[contract]
pub struct OzAuditor;

#[contractimpl]
impl OzAuditor {
    pub fn __constructor(e: Env, admin: Address, initial_key: BytesN<64>) {
        e.storage().instance().set(&0u32, &admin);
        auditor_storage::register_key(&e, 0, &initial_key);
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialAuditor for OzAuditor {
    fn register_key(e: &Env, auditor_id: u32, key: BytesN<64>, operator: Address) {
        let admin: Address = e.storage().instance().get(&0u32).unwrap();
        assert!(operator == admin, "unauthorized");
        operator.require_auth();
        auditor_storage::register_key(e, auditor_id, &key);
    }

    fn rotate_key(e: &Env, auditor_id: u32, new_key: BytesN<64>, operator: Address) {
        let admin: Address = e.storage().instance().get(&0u32).unwrap();
        assert!(operator == admin, "unauthorized");
        operator.require_auth();
        auditor_storage::rotate_key(e, auditor_id, &new_key);
    }
}
