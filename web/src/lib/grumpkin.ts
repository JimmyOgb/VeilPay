// BN254 scalar field (= Grumpkin base field F_r)
export const GRUMPKIN_FR =
  0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

// Exact OpenZeppelin stellar-confidential = "=0.8.0" / Barretenberg Grumpkin generators (G, H)
export const GRUMPKIN_G: GrumpkinPoint = {
  x: 0x083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5an,
  y: 0x1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935dn,
};

export const GRUMPKIN_H: GrumpkinPoint = {
  x: 0x054aa86a73cb8a34525e5bbed6e43ba1198e860f5f3950268f71df4591bde402n,
  y: 0x209dcfbf2cfb57f9f6046f44d71ac6faf87254afc7407c04eb621a6287cac126n,
};

export const GRUMPKIN_G_HEX =
  "083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5a" +
  "1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935d";

export interface GrumpkinPoint {
  x: bigint;
  y: bigint;
}

export function modFr(a: bigint): bigint {
  const r = a % GRUMPKIN_FR;
  return r >= 0n ? r : r + GRUMPKIN_FR;
}

export function modPowFr(base: bigint, exp: bigint): bigint {
  let result = 1n;
  let b = modFr(base);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = modFr(result * b);
    b = modFr(b * b);
    e >>= 1n;
  }
  return result;
}

export function modInvFr(a: bigint): bigint {
  return modPowFr(a, GRUMPKIN_FR - 2n);
}

/** Verifies Grumpkin curve equation: y^2 == x^3 - 17 (mod F_r). */
export function isOnGrumpkinCurve(point: GrumpkinPoint): boolean {
  const lhs = modFr(point.y * point.y);
  const rhs = modFr(point.x * point.x * point.x - 17n);
  return lhs === rhs;
}

// Grumpkin curve: y^2 = x^3 - 17 over F_r
export function grumpkinAdd(
  p1: GrumpkinPoint | null,
  p2: GrumpkinPoint | null
): GrumpkinPoint | null {
  if (p1 === null) return p2;
  if (p2 === null) return p1;
  if (p1.x === p2.x) {
    if (modFr(p1.y + p2.y) === 0n) return null;
    const lam = modFr(3n * p1.x * p1.x * modInvFr(2n * p1.y));
    const x3 = modFr(lam * lam - 2n * p1.x);
    const y3 = modFr(lam * (p1.x - x3) - p1.y);
    return { x: x3, y: y3 };
  }
  const lam = modFr((p2.y - p1.y) * modInvFr(p2.x - p1.x));
  const x3 = modFr(lam * lam - p1.x - p2.x);
  const y3 = modFr(lam * (p1.x - x3) - p1.y);
  return { x: x3, y: y3 };
}

export function grumpkinMul(
  p: GrumpkinPoint,
  scalar: bigint
): GrumpkinPoint | null {
  let acc: GrumpkinPoint | null = null;
  let cur: GrumpkinPoint | null = p;
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) acc = grumpkinAdd(acc, cur);
    cur = grumpkinAdd(cur, cur);
    k >>= 1n;
  }
  return acc;
}

export function randomCanonicalFieldBytes(): Uint8Array {
  const buf = new Uint8Array(32);
  globalThis.crypto.getRandomValues(buf);
  buf[0] = 0; // Guaranteed < BN254 Fr modulus
  if (buf.every((b) => b === 0)) buf[31] = 1;
  return buf;
}

export function bytesToBigInt(bytes: Uint8Array): bigint {
  let acc = 0n;
  for (const b of bytes) {
    acc = (acc << 8n) | BigInt(b);
  }
  return acc;
}

export function hexToUint8Array(hex: string): Uint8Array {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function uint8ArrayToHex(input: unknown): string {
  if (input instanceof Uint8Array) {
    return Array.from(input)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  if (typeof Buffer !== "undefined" && Buffer.isBuffer(input)) {
    return input.toString("hex");
  }
  if (typeof input === "string") return input;
  return "";
}

export function toHex32(val: bigint): string {
  return "0x" + val.toString(16).padStart(64, "0");
}

export function pointToHex64(pt: GrumpkinPoint): string {
  return (
    pt.x.toString(16).padStart(64, "0") +
    pt.y.toString(16).padStart(64, "0")
  );
}

/**
 * Deterministic Grumpkin Pedersen commitment `C = amount*G + blinding*H`
 * with fail-closed curve invariant verification.
 */
export function pedersenCommit(amount: bigint, blinding: bigint): GrumpkinPoint {
  const pt = grumpkinAdd(grumpkinMul(GRUMPKIN_G, amount), grumpkinMul(GRUMPKIN_H, blinding));
  if (!pt) {
    throw new Error("Grumpkin Pedersen commitment evaluated to point at infinity.");
  }
  if (!isOnGrumpkinCurve(pt)) {
    throw new Error("Grumpkin curve invariant check failed.");
  }
  return pt;
}

/**
 * Computes a genuine Grumpkin Pedersen commitment `C = amount*G + blinding*H`
 * with a fresh random canonical blinding factor, encoded as 64-byte big-endian `x || y`.
 */
export function computeGrumpkinPedersenCommitment(amount: bigint): {
  commitmentHex64: string;
  commitmentBytes64: Uint8Array;
  blinding: bigint;
} {
  if (amount <= 0n) {
    throw new Error("Commitment amount must be positive.");
  }
  const blinding = bytesToBigInt(randomCanonicalFieldBytes());
  const point = pedersenCommit(amount, blinding);
  const commitmentHex64 = pointToHex64(point);
  return {
    commitmentHex64,
    commitmentBytes64: hexToUint8Array(commitmentHex64),
    blinding,
  };
}
