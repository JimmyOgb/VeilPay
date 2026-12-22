import test from "node:test";
import assert from "node:assert/strict";
import {
  GRUMPKIN_G,
  GRUMPKIN_H,
  computeGrumpkinPedersenCommitment,
  grumpkinAdd,
  isOnGrumpkinCurve,
  pedersenCommit,
  pointToHex64,
} from "../src/lib/grumpkin.ts";

test("Grumpkin generators G and H lie on y^2 = x^3 - 17 (mod F_r)", () => {
  assert.equal(isOnGrumpkinCurve(GRUMPKIN_G), true);
  assert.equal(isOnGrumpkinCurve(GRUMPKIN_H), true);
});

test("Pedersen commitments match anchored Phase 1 Noir circuit commitments C0..C2", () => {
  const c0 = pointToHex64(pedersenCommit(2400n, 111111n));
  const c1 = pointToHex64(pedersenCommit(2400n, 222222n));
  const c2 = pointToHex64(pedersenCommit(2600n, 333333n));

  assert.equal(
    c0,
    "1283cd80629745f2b1deef3858a8430a601f3d3703f70306b94fe3ce4a5f4d390515a8d76053e68a2939b818f77af33e9ef12f2e64094f591d53142aef3892b1"
  );
  assert.equal(
    c1,
    "2053edab498ca0d2b36f670868a1474ee6d2e577df9575bb267b0ab190f14cd4016cad46edb8d5ad5943dfd097a99fe58b9e2dfabd7158b9f0041e7df9eb2f19"
  );
  assert.equal(
    c2,
    "00fc1188a8f7e2885777107804dbe338a600805df7efa0864d38270beb8704f8133a0af832c68bd520b553049430614e0a58e1cad9950181018b9df0dac8579a"
  );
});

test("Pedersen commitments are additively homomorphic: C(a, r1) + C(b, r2) == C(a+b, r1+r2)", () => {
  const ca = pedersenCommit(2400n, 111111n);
  const cb = pedersenCommit(2600n, 333333n);
  const sumPts = grumpkinAdd(ca, cb);
  const direct = pedersenCommit(5000n, 444444n);

  assert.ok(sumPts !== null);
  assert.equal(isOnGrumpkinCurve(sumPts), true);
  assert.equal(pointToHex64(sumPts), pointToHex64(direct));
});

test("computeGrumpkinPedersenCommitment fails closed on non-positive amount", () => {
  assert.throws(() => computeGrumpkinPedersenCommitment(0n), /positive/i);
  assert.throws(() => computeGrumpkinPedersenCommitment(-10n), /positive/i);
  const ok = computeGrumpkinPedersenCommitment(2400n);
  assert.equal(ok.commitmentHex64.length, 128);
  assert.equal(ok.commitmentBytes64.length, 64);
});
