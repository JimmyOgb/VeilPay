#![no_std]

use soroban_sdk::{
    contract, contractclient, contracterror, contractevent, contractimpl, contracttype,
    panic_with_error, Address, Bytes, BytesN, Env, Vec,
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
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct IncomeAttestation {
    pub recipient: Address,
    pub threshold: u64,
    pub periods: Vec<u32>,
    pub verified_at_ledger: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum IncomeVerifierStorageKey {
    /// Pinned immutable UltraHonk verification key for `income_threshold` circuit.
    VerificationKey,
    /// Bound `PayrollToken` contract anchoring all confidential payroll receipts.
    PayrollToken,
    /// Persistent attestation record keyed by `(recipient, threshold)`.
    Attestation(Address, u64),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct VerifiedIncomeProof {
    #[topic]
    pub recipient: Address,
    pub threshold: u64,
    pub periods: Vec<u32>,
}

#[contract]
pub struct IncomeVerifier;

#[contractimpl]
impl IncomeVerifier {
    /// Initializes the verifier with the pinned UltraHonk VK and the `PayrollToken` contract.
    ///
    /// Fails closed if `vk` cannot be parsed by `UltraHonkVerifier::new`.
    pub fn __constructor(e: Env, vk: Bytes, payroll_token: Address) {
        if UltraHonkVerifier::new(&e, &vk).is_err() {
            panic_with_error!(&e, IncomeVerifierError::InvalidVerificationKey);
        }
        e.storage()
            .instance()
            .set(&IncomeVerifierStorageKey::VerificationKey, &vk);
        e.storage()
            .instance()
            .set(&IncomeVerifierStorageKey::PayrollToken, &payroll_token);
    }

    /// Verifies a Noir/UltraHonk Proof of Income across 3 distinct pay periods anchored in
    /// `PayrollToken`'s immutable on-chain receipt log.
    ///
    /// Public inputs are assembled exclusively from on-chain receipts (never caller-supplied
    /// commitment points), preventing unanchored or forged commitments from ever verifying.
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

        let attestation = IncomeAttestation {
            recipient: recipient.clone(),
            threshold,
            periods: period_ids.clone(),
            verified_at_ledger: e.ledger().sequence(),
        };
        let att_key = IncomeVerifierStorageKey::Attestation(recipient.clone(), threshold);
        e.storage().persistent().set(&att_key, &attestation);
        e.storage().persistent().extend_ttl(
            &att_key,
            ATTESTATION_TTL_THRESHOLD,
            ATTESTATION_EXTEND_AMOUNT,
        );

        VerifiedIncomeProof {
            recipient,
            threshold,
            periods: period_ids,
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
        e.storage().persistent().get(&key)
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
