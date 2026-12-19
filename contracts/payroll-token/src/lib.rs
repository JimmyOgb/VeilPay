#![no_std]

use soroban_sdk::{
    contract, contractevent, contractimpl, contracttype, Address, Bytes, BytesN, Env,
};
use stellar_confidential::{
    storage as token_storage, ConfidentialAccount, ConfidentialToken, Hooks, SpenderDelegation,
    SpenderTransferPayload, TransferPayload,
};

const DAY_IN_LEDGERS: u32 = 17_280;
pub const RECEIPT_EXTEND_AMOUNT: u32 = 30 * DAY_IN_LEDGERS;
pub const RECEIPT_TTL_THRESHOLD: u32 = RECEIPT_EXTEND_AMOUNT - DAY_IN_LEDGERS;

/// Immutable on-chain payroll receipt recorded atomically in `Hooks::on_transfer`
/// whenever confidential payroll settles.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollReceipt {
    pub employer: Address,
    pub employee: Address,
    pub period_id: u32,
    /// Grumpkin Pedersen commitment `Com(amount, blinding) = be(x) || be(y)` (64 bytes).
    pub commitment_point: BytesN<64>,
    pub ledger_sequence: u32,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub enum PayrollStorageKey {
    /// Per-employee monotonic pay period counter (1-indexed). Persistent storage.
    EmployeePeriodCount(Address),
    /// Immutable receipt keyed by `(employee, period_id)`. Persistent storage.
    Receipt(Address, u32),
}

#[contractevent]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct PayrollReceiptRecorded {
    #[topic]
    pub employer: Address,
    #[topic]
    pub employee: Address,
    pub period_id: u32,
    pub commitment_point: BytesN<64>,
}

/// Records an immutable payroll receipt in persistent storage with TTL extension.
///
/// Called synchronously from `Hooks::on_transfer` / `Hooks::on_spender_transfer`.
/// Because `ConfidentialToken` verifies the UltraHonk proof after the hook runs,
/// any invalid proof reverts the entire transaction and rolls back this receipt.
fn record_payroll_receipt(
    e: &Env,
    employer: &Address,
    employee: &Address,
    commitment_point: &BytesN<64>,
) {
    let count_key = PayrollStorageKey::EmployeePeriodCount(employee.clone());
    let prev_count: u32 = e.storage().persistent().get(&count_key).unwrap_or(0);
    let period_id = prev_count + 1;

    e.storage().persistent().set(&count_key, &period_id);
    e.storage().persistent().extend_ttl(
        &count_key,
        RECEIPT_TTL_THRESHOLD,
        RECEIPT_EXTEND_AMOUNT,
    );

    let receipt = PayrollReceipt {
        employer: employer.clone(),
        employee: employee.clone(),
        period_id,
        commitment_point: commitment_point.clone(),
        ledger_sequence: e.ledger().sequence(),
    };

    let receipt_key = PayrollStorageKey::Receipt(employee.clone(), period_id);
    e.storage().persistent().set(&receipt_key, &receipt);
    e.storage().persistent().extend_ttl(
        &receipt_key,
        RECEIPT_TTL_THRESHOLD,
        RECEIPT_EXTEND_AMOUNT,
    );

    PayrollReceiptRecorded {
        employer: employer.clone(),
        employee: employee.clone(),
        period_id,
        commitment_point: commitment_point.clone(),
    }
    .publish(e);
}

/// OpenZeppelin `stellar-confidential` v0.8.0 lifecycle hooks for OrbitPay payroll.
pub struct PayrollHooks;

impl Hooks for PayrollHooks {
    fn on_transfer(e: &Env, from: &Address, to: &Address, payload: &TransferPayload) {
        record_payroll_receipt(e, from, to, &payload.c_transfer);
    }

    fn on_spender_transfer(
        e: &Env,
        _spender: &Address,
        from: &Address,
        to: &Address,
        payload: &SpenderTransferPayload,
    ) {
        record_payroll_receipt(e, from, to, &payload.c_transfer);
    }
}

#[contract]
pub struct PayrollToken;

#[contractimpl]
impl PayrollToken {
    /// Initializes the confidential payroll token wrapping a plain SEP-41 asset.
    pub fn __constructor(e: Env, underlying_asset: Address, verifier: Address, auditor: Address) {
        token_storage::set_underlying_asset(&e, &underlying_asset);
        token_storage::set_verifier(&e, &verifier);
        token_storage::set_auditor(&e, &auditor);
        token_storage::set_address_as_field_element(&e);
    }

    /// Returns the immutable payroll receipt for `(employee, period_id)`, if present.
    pub fn get_receipt(e: Env, employee: Address, period_id: u32) -> Option<PayrollReceipt> {
        let key = PayrollStorageKey::Receipt(employee, period_id);
        let receipt: Option<PayrollReceipt> = e.storage().persistent().get(&key);
        if receipt.is_some() {
            e.storage().persistent().extend_ttl(
                &key,
                RECEIPT_TTL_THRESHOLD,
                RECEIPT_EXTEND_AMOUNT,
            );
        }
        receipt
    }

    /// Returns the total number of recorded payroll periods for `employee`.
    pub fn get_employee_period_count(e: Env, employee: Address) -> u32 {
        let key = PayrollStorageKey::EmployeePeriodCount(employee);
        e.storage().persistent().get(&key).unwrap_or(0)
    }

    /// Returns `true` iff `(employee, period_id)` has a stored receipt matching `commitment`.
    pub fn verify_receipt_commitment(
        e: Env,
        employee: Address,
        period_id: u32,
        commitment: BytesN<64>,
    ) -> bool {
        match Self::get_receipt(e, employee, period_id) {
            Some(r) => r.commitment_point == commitment,
            None => false,
        }
    }
}

#[contractimpl(contracttrait)]
impl ConfidentialToken for PayrollToken {
    type Hooks = PayrollHooks;
}

#[cfg(test)]
mod test;
