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

#[cfg(test)]
mod test {
    extern crate std;

    use soroban_sdk::{testutils::Address as _, Address, BytesN, Env};
    use stellar_confidential::auditor::storage as auditor_storage;

    use crate::{OzAuditor, OzAuditorClient};

    /// Valid Grumpkin curve points (generators G, H, and C0).
    const GRUMPKIN_G: [u8; 64] = [
        0x08, 0x3e, 0x79, 0x11, 0xd8, 0x35, 0x09, 0x76, 0x29, 0xf0, 0x06, 0x75, 0x31, 0xfc, 0x15,
        0xca, 0xfd, 0x79, 0xa8, 0x9b, 0xee, 0xcb, 0x39, 0x90, 0x3f, 0x69, 0x57, 0x2c, 0x63, 0x6f,
        0x4a, 0x5a, 0x1a, 0x7f, 0x5e, 0xfa, 0xad, 0x7f, 0x31, 0x5c, 0x25, 0xa9, 0x18, 0xf3, 0x0c,
        0xc8, 0xd7, 0x33, 0x3f, 0xcc, 0xab, 0x7a, 0xd7, 0xc9, 0x0f, 0x14, 0xde, 0x81, 0xbc, 0xc5,
        0x28, 0xf9, 0x93, 0x5d,
    ];
    const GRUMPKIN_H: [u8; 64] = [
        0x05, 0x4a, 0xa8, 0x6a, 0x73, 0xcb, 0x8a, 0x34, 0x52, 0x5e, 0x5b, 0xbe, 0xd6, 0xe4, 0x3b,
        0xa1, 0x19, 0x8e, 0x86, 0x0f, 0x5f, 0x39, 0x50, 0x26, 0x8f, 0x71, 0xdf, 0x45, 0x91, 0xbd,
        0xe4, 0x02, 0x20, 0x9d, 0xcf, 0xbf, 0x2c, 0xfb, 0x57, 0xf9, 0xf6, 0x04, 0x6f, 0x44, 0xd7,
        0x1a, 0xc6, 0xfa, 0xf8, 0x72, 0x54, 0xaf, 0xc7, 0x40, 0x7c, 0x04, 0xeb, 0x62, 0x1a, 0x62,
        0x87, 0xca, 0xc1, 0x26,
    ];
    const GRUMPKIN_C0: [u8; 64] = [
        0x12, 0x83, 0xcd, 0x80, 0x62, 0x97, 0x45, 0xf2, 0xb1, 0xde, 0xef, 0x38, 0x58, 0xa8, 0x43,
        0x0a, 0x60, 0x1f, 0x3d, 0x37, 0x03, 0xf7, 0x03, 0x06, 0xb9, 0x4f, 0xe3, 0xce, 0x4a, 0x5f,
        0x4d, 0x39, 0x05, 0x15, 0xa8, 0xd7, 0x60, 0x53, 0xe6, 0x8a, 0x29, 0x39, 0xb8, 0x18, 0xf7,
        0x7a, 0xf3, 0x3e, 0x9e, 0xf1, 0x2f, 0x2e, 0x64, 0x09, 0x4f, 0x59, 0x1d, 0x53, 0x14, 0x2a,
        0xef, 0x38, 0x92, 0xb1,
    ];

    #[test]
    fn admin_can_register_and_rotate_auditor_keys() {
        let e = Env::default();
        e.mock_all_auths();

        let admin = Address::generate(&e);
        let key0 = BytesN::from_array(&e, &GRUMPKIN_G);
        let key1 = BytesN::from_array(&e, &GRUMPKIN_H);
        let key0_rotated = BytesN::from_array(&e, &GRUMPKIN_C0);

        let id = e.register(OzAuditor, (admin.clone(), key0));
        let client = OzAuditorClient::new(&e, &id);

        client.register_key(&1u32, &key1, &admin);
        client.rotate_key(&0u32, &key0_rotated, &admin);

        e.as_contract(&id, || {
            assert_eq!(auditor_storage::get_key(&e, 0), key0_rotated);
            assert_eq!(auditor_storage::get_key(&e, 1), key1);
        });
    }

    #[test]
    #[should_panic(expected = "unauthorized")]
    fn unauthorized_operator_cannot_register_auditor_key() {
        let e = Env::default();
        e.mock_all_auths();

        let admin = Address::generate(&e);
        let attacker = Address::generate(&e);
        let key0 = BytesN::from_array(&e, &GRUMPKIN_G);
        let key1 = BytesN::from_array(&e, &GRUMPKIN_H);

        let id = e.register(OzAuditor, (admin, key0));
        let client = OzAuditorClient::new(&e, &id);

        client.register_key(&1u32, &key1, &attacker);
    }
}
