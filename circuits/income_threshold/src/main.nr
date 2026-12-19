use std::embedded_curve_ops::{EmbeddedCurvePoint, EmbeddedCurveScalar, multi_scalar_mul};

/// Exact Barretenberg / OpenZeppelin `stellar-confidential = "=0.8.0"` Grumpkin generator G.
/// Equivalent to `derive_generators("DEFAULT_DOMAIN_SEPARATOR", 0)[0]`.
global G: EmbeddedCurvePoint = EmbeddedCurvePoint {
    x: 0x083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5a,
    y: 0x1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935d,
    is_infinite: false,
};

/// Exact Barretenberg / OpenZeppelin `stellar-confidential = "=0.8.0"` Grumpkin generator H.
/// Equivalent to `derive_generators("DEFAULT_DOMAIN_SEPARATOR", 0)[1]`.
global H: EmbeddedCurvePoint = EmbeddedCurvePoint {
    x: 0x054aa86a73cb8a34525e5bbed6e43ba1198e860f5f3950268f71df4591bde402,
    y: 0x209dcfbf2cfb57f9f6046f44d71ac6faf87254afc7407c04eb621a6287cac126,
    is_infinite: false,
};

fn pedersen_commit(amount: u64, blinding: Field) -> EmbeddedCurvePoint {
    let s_amount = EmbeddedCurveScalar::from_field(amount as Field);
    let s_blinding = EmbeddedCurveScalar::from_field(blinding);
    multi_scalar_mul([G, H], [s_amount, s_blinding])
}

/// Proves that 3 confidential payroll receipts (anchored on-chain as Grumpkin Pedersen
/// commitments `C_i = amounts[i] * G + blindings[i] * H`) sum to at least `threshold`,
/// without revealing any individual paycheck amount or blinding factor.
fn main(
    amounts: [u64; 3],
    blindings: [Field; 3],
    commitments_x: pub [Field; 3],
    commitments_y: pub [Field; 3],
    threshold: pub u64,
) {
    let mut total: u128 = 0;

    for i in 0..3 {
        let c = pedersen_commit(amounts[i], blindings[i]);
        assert(!c.is_infinite);
        assert(c.x == commitments_x[i]);
        assert(c.y == commitments_y[i]);
        total += amounts[i] as u128;
    }

    assert(total >= threshold as u128);
}

#[test]
fn test_valid_income_threshold() {
    let amounts: [u64; 3] = [2400, 2400, 2600];
    let blindings: [Field; 3] = [111111, 222222, 333333];
    let c0 = pedersen_commit(amounts[0], blindings[0]);
    let c1 = pedersen_commit(amounts[1], blindings[1]);
    let c2 = pedersen_commit(amounts[2], blindings[2]);

    main(
        amounts,
        blindings,
        [c0.x, c1.x, c2.x],
        [c0.y, c1.y, c2.y],
        6000,
    );
}

#[test(should_fail)]
fn test_below_threshold_fails() {
    let amounts: [u64; 3] = [1500, 1500, 2000];
    let blindings: [Field; 3] = [111111, 222222, 333333];
    let c0 = pedersen_commit(amounts[0], blindings[0]);
    let c1 = pedersen_commit(amounts[1], blindings[1]);
    let c2 = pedersen_commit(amounts[2], blindings[2]);

    main(
        amounts,
        blindings,
        [c0.x, c1.x, c2.x],
        [c0.y, c1.y, c2.y],
        6000,
    );
}
