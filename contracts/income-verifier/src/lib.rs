#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, Address, Bytes, BytesN, Env, String, Vec,
};
use ultrahonk_soroban_verifier::UltraHonkVerifier;

const DAY_IN_LEDGERS: u32 = 17_280;
pub const ATTESTATION_EXTEND_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
pub const ATTESTATION_TTL_THRESHOLD: u32 = ATTESTATION_EXTEND_AMOUNT - DAY_IN_LEDGERS;
pub const REQUIRED_PERIODS: u32 = 3;

/// Mirror of `payroll_token::PayrollReceipt` for cross-contract receipt verification.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollReceipt {
    pub employer: Address,
    pub employee: Address,
    pub period_id: u32,
    pub commitment_point: BytesN<64>,
    pub ledger_sequence: u32,
}

#[contractclient(name = "PayrollReceiptReaderClient")]
pub trait PayrollReceiptReader {
    fn get_receipt(e: Env, employee: Address, period_id: u32) -> Option<PayrollReceipt>;
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum IncomeVerifierError {
    InvalidVerificationKey = 3600,
    InvalidPeriodCount = 3601,
    DuplicatePeriodId = 3602,
    ReceiptNotFound = 3603,
    InvalidProof = 3604,
    SelfTransferNotAllowed = 3605,
    MixedEmployersNotAllowed = 3606,
    UnregisteredEmployer = 3607,
    Unauthorized = 3608,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IncomeAttestation {
    pub recipient: Address,
    pub employer: Address,
    pub employer_verified: bool,
    pub threshold: u64,
    pub periods: Vec<u32>,
    pub latest_receipt_ledger: u32,
    pub verified_at_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum IncomeVerifierStorageKey {
    /// Admin authorized to register verified employers.
    Admin,
    /// Pinned immutable UltraHonk verification key for `income_threshold` circuit.
    VerificationKey,
    /// Bound `PayrollToken` contract anchoring all confidential payroll receipts.
    PayrollToken,
    /// Persistent KYB-verified employer registry entry keyed by employer address.
    RegisteredEmployer(Address),
    /// Persistent attestation record keyed by `(recipient, threshold)`.
    Attestation(Address, u64),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct EmployerRegistered {
    #[topic]
    pub employer: Address,
    pub label: String,
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerifiedIncomeProof {
    #[topic]
    pub recipient: Address,
    #[topic]
    pub employer: Address,
    pub threshold: u64,
    pub periods: Vec<u32>,
    pub latest_receipt_ledger: u32,
}

#[contract]
pub struct IncomeVerifier;

impl IncomeVerifier {
    fn extend_instance_ttl(e: &Env) {
        e.storage()
            .instance()
            .extend_ttl(ATTESTATION_TTL_THRESHOLD, ATTESTATION_EXTEND_AMOUNT);
    }
}

#[contractimpl]
impl IncomeVerifier {
    /// Initializes `IncomeVerifier v2` with the registry admin, pinned UltraHonk VK,
    /// and bound `PayrollToken` contract.
    ///
    /// Fails closed if `vk` cannot be parsed by `UltraHonkVerifier::new`.
    pub fn __constructor(e: Env, admin: Address, vk: Bytes, payroll_token: Address) {
        if UltraHonkVerifier::new(&e, &vk).is_err() {
            panic_with_error!(&e, IncomeVerifierError::InvalidVerificationKey);
        }
        e.storage()
            .instance()
            .set(&IncomeVerifierStorageKey::Admin, &admin);
        e.storage()
            .instance()
            .set(&IncomeVerifierStorageKey::VerificationKey, &vk);
        e.storage()
            .instance()
            .set(&IncomeVerifierStorageKey::PayrollToken, &payroll_token);
        Self::extend_instance_ttl(&e);
    }

    /// Registers an authorized employer issuer in the on-chain KYB registry.
    pub fn register_employer(e: Env, admin: Address, employer: Address, label: String) {
        let stored_admin: Address = e
            .storage()
            .instance()
            .get(&IncomeVerifierStorageKey::Admin)
            .unwrap();
        if admin != stored_admin {
            panic_with_error!(&e, IncomeVerifierError::Unauthorized);
        }
        admin.require_auth();

        let key = IncomeVerifierStorageKey::RegisteredEmployer(employer.clone());
        e.storage().persistent().set(&key, &label);
        e.storage().persistent().extend_ttl(
            &key,
            ATTESTATION_TTL_THRESHOLD,
            ATTESTATION_EXTEND_AMOUNT,
        );
        Self::extend_instance_ttl(&e);

        EmployerRegistered { employer, label }.publish(&e);
    }

    /// Returns `true` iff `employer` is registered in the verified employer registry.
    pub fn is_registered_employer(e: Env, employer: Address) -> bool {
        let key = IncomeVerifierStorageKey::RegisteredEmployer(employer);
        let exists = e.storage().persistent().has(&key);
        if exists {
            e.storage().persistent().extend_ttl(
                &key,
                ATTESTATION_TTL_THRESHOLD,
                ATTESTATION_EXTEND_AMOUNT,
            );
        }
        exists
    }

    /// Returns the human-readable employer label if `employer` is registered.
    pub fn get_employer_label(e: Env, employer: Address) -> Option<String> {
        let key = IncomeVerifierStorageKey::RegisteredEmployer(employer);
        let label: Option<String> = e.storage().persistent().get(&key);
        if label.is_some() {
            e.storage().persistent().extend_ttl(
                &key,
                ATTESTATION_TTL_THRESHOLD,
                ATTESTATION_EXTEND_AMOUNT,
            );
        }
        label
    }

    /// Verifies a Noir/UltraHonk Proof of Income across 3 distinct pay periods anchored in
    /// `PayrollToken`'s immutable on-chain receipt log, enforcing:
    /// 1. Anti-wash check: `r.employer != recipient` for all 3 receipts.
    /// 2. Single-issuer check: all 3 receipts share the same `employer`.
    /// 3. Employer KYB registry check: `is_registered_employer(employer) == true`.
    /// 4. Zero-bypass Protocol 30 BN254 UltraHonk verification against on-chain commitments.
    pub fn verify_income_proof(
        e: Env,
        recipient: Address,
        period_ids: Vec<u32>,
        threshold: u64,
        proof: Bytes,
    ) -> bool {
        if period_ids.len() != REQUIRED_PERIODS {
            panic_with_error!(&e, IncomeVerifierError::InvalidPeriodCount);
        }

        let p0 = period_ids.get(0).unwrap();
        let p1 = period_ids.get(1).unwrap();
        let p2 = period_ids.get(2).unwrap();
        if p0 == p1 || p0 == p2 || p1 == p2 {
            panic_with_error!(&e, IncomeVerifierError::DuplicatePeriodId);
        }

        let payroll_token: Address = e
            .storage()
            .instance()
            .get(&IncomeVerifierStorageKey::PayrollToken)
            .unwrap();
        let receipt_client = PayrollReceiptReaderClient::new(&e, &payroll_token);

        let r0 = receipt_client
            .get_receipt(&recipient, &p0)
            .unwrap_or_else(|| panic_with_error!(&e, IncomeVerifierError::ReceiptNotFound));
        let r1 = receipt_client
            .get_receipt(&recipient, &p1)
            .unwrap_or_else(|| panic_with_error!(&e, IncomeVerifierError::ReceiptNotFound));
        let r2 = receipt_client
            .get_receipt(&recipient, &p2)
            .unwrap_or_else(|| panic_with_error!(&e, IncomeVerifierError::ReceiptNotFound));

        // 1. Anti-wash check: block self-transfer receipts
        if r0.employer == recipient || r1.employer == recipient || r2.employer == recipient {
            panic_with_error!(&e, IncomeVerifierError::SelfTransferNotAllowed);
        }

        // 2. Single-issuer check: all 3 receipts must share the same employer
        if r0.employer != r1.employer || r0.employer != r2.employer {
            panic_with_error!(&e, IncomeVerifierError::MixedEmployersNotAllowed);
        }

        // 3. Registered employer check: issuer must be in the KYB employer registry
        let employer = r0.employer.clone();
        if !Self::is_registered_employer(e.clone(), employer.clone()) {
            panic_with_error!(&e, IncomeVerifierError::UnregisteredEmployer);
        }

        // Assemble public inputs in exact Noir circuit order:
        // commitments_x[0..3] || commitments_y[0..3] || threshold (32-byte BE each = 224 bytes)
        let c0 = r0.commitment_point.to_array();
        let c1 = r1.commitment_point.to_array();
        let c2 = r2.commitment_point.to_array();

        let mut public_inputs = Bytes::new(&e);
        public_inputs.extend_from_slice(&c0[0..32]);
        public_inputs.extend_from_slice(&c1[0..32]);
        public_inputs.extend_from_slice(&c2[0..32]);
        public_inputs.extend_from_slice(&c0[32..64]);
        public_inputs.extend_from_slice(&c1[32..64]);
        public_inputs.extend_from_slice(&c2[32..64]);

        let mut threshold_be = [0u8; 32];
        threshold_be[24..32].copy_from_slice(&threshold.to_be_bytes());
        public_inputs.extend_from_slice(&threshold_be);

        let vk: Bytes = e
            .storage()
            .instance()
            .get(&IncomeVerifierStorageKey::VerificationKey)
            .unwrap();
        let verifier = UltraHonkVerifier::new(&e, &vk)
            .unwrap_or_else(|_| panic_with_error!(&e, IncomeVerifierError::InvalidVerificationKey));

        if verifier.verify(&proof, &public_inputs).is_err() {
            panic_with_error!(&e, IncomeVerifierError::InvalidProof);
        }

        let latest_receipt_ledger = r0
            .ledger_sequence
            .max(r1.ledger_sequence)
            .max(r2.ledger_sequence);

        let attestation = IncomeAttestation {
            recipient: recipient.clone(),
            employer: employer.clone(),
            employer_verified: true,
            threshold,
            periods: period_ids.clone(),
            latest_receipt_ledger,
            verified_at_ledger: e.ledger().sequence(),
        };
        let att_key = IncomeVerifierStorageKey::Attestation(recipient.clone(), threshold);
        e.storage().persistent().set(&att_key, &attestation);
        e.storage().persistent().extend_ttl(
            &att_key,
            ATTESTATION_TTL_THRESHOLD,
            ATTESTATION_EXTEND_AMOUNT,
        );
        Self::extend_instance_ttl(&e);

        VerifiedIncomeProof {
            recipient,
            employer,
            threshold,
            periods: period_ids,
            latest_receipt_ledger,
        }
        .publish(&e);

        true
    }

    pub fn get_attestation(
        e: Env,
        recipient: Address,
        threshold: u64,
    ) -> Option<IncomeAttestation> {
        let key = IncomeVerifierStorageKey::Attestation(recipient, threshold);
        let att: Option<IncomeAttestation> = e.storage().persistent().get(&key);
        if att.is_some() {
            e.storage().persistent().extend_ttl(
                &key,
                ATTESTATION_TTL_THRESHOLD,
                ATTESTATION_EXTEND_AMOUNT,
            );
            Self::extend_instance_ttl(&e);
        }
        att
    }

    pub fn admin(e: Env) -> Address {
        e.storage()
            .instance()
            .get(&IncomeVerifierStorageKey::Admin)
            .unwrap()
    }

    pub fn payroll_token(e: Env) -> Address {
        e.storage()
            .instance()
            .get(&IncomeVerifierStorageKey::PayrollToken)
            .unwrap()
    }

    pub fn vk_len(e: Env) -> u32 {
        let vk: Bytes = e
            .storage()
            .instance()
            .get(&IncomeVerifierStorageKey::VerificationKey)
            .unwrap();
        vk.len()
    }
}

#[cfg(test)]
mod test;
