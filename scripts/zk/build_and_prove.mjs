import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createFileManager, compile } from "@noir-lang/noir_wasm";
import { Noir } from "@noir-lang/noir_js";
import { UltraHonkBackend } from "@aztec/bb.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");
const circuitDir = path.join(repoRoot, "circuits", "income_threshold");
const targetDir = path.join(circuitDir, "target");

// BN254 scalar field (= Grumpkin base field F_r)
const FR = 0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

// Exact OpenZeppelin stellar-confidential = "=0.8.0" Grumpkin generators (G, H)
const G = {
  x: 0x083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5an,
  y: 0x1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935dn,
};
const H = {
  x: 0x054aa86a73cb8a34525e5bbed6e43ba1198e860f5f3950268f71df4591bde402n,
  y: 0x209dcfbf2cfb57f9f6046f44d71ac6faf87254afc7407c04eb621a6287cac126n,
};

function mod(a, m = FR) {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modPow(base, exp, m = FR) {
  let result = 1n;
  let b = mod(base, m);
  let e = exp;
  while (e > 0n) {
    if (e & 1n) result = mod(result * b, m);
    b = mod(b * b, m);
    e >>= 1n;
  }
  return result;
}

function modInv(a, m = FR) {
  return modPow(a, m - 2n, m);
}

// Grumpkin curve: y^2 = x^3 - 17 over F_r
function grumpkinAdd(p1, p2) {
  if (p1 === null) return p2;
  if (p2 === null) return p1;
  if (p1.x === p2.x) {
    if (mod(p1.y + p2.y) === 0n) return null;
    const lam = mod(3n * p1.x * p1.x * modInv(2n * p1.y));
    const x3 = mod(lam * lam - 2n * p1.x);
    const y3 = mod(lam * (p1.x - x3) - p1.y);
    return { x: x3, y: y3 };
  }
  const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x));
  const x3 = mod(lam * lam - p1.x - p2.x);
  const y3 = mod(lam * (p1.x - x3) - p1.y);
  return { x: x3, y: y3 };
}

function grumpkinMul(p, scalar) {
  let acc = null;
  let cur = p;
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) acc = grumpkinAdd(acc, cur);
    cur = grumpkinAdd(cur, cur);
    k >>= 1n;
  }
  return acc;
}

function pedersenCommit(amount, blinding) {
  const p1 = grumpkinMul(G, BigInt(amount));
  const p2 = grumpkinMul(H, BigInt(blinding));
  return grumpkinAdd(p1, p2);
}

function toHex32(val) {
  return "0x" + val.toString(16).padStart(64, "0");
}

function pointToHex64(pt) {
  return pt.x.toString(16).padStart(64, "0") + pt.y.toString(16).padStart(64, "0");
}

async function main() {
  fs.mkdirSync(targetDir, { recursive: true });

  console.log("[1/5] Compiling Noir circuit:", circuitDir);
  const fm = createFileManager(circuitDir);
  const origReaddir = fm.readdir.bind(fm);
  fm.readdir = async (dir, opts) =>
    (await origReaddir(dir, opts)).map((p) => path.normalize(p));
  const compiled = await compile(fm);
  const program = compiled.program;
  fs.writeFileSync(
    path.join(targetDir, "income_threshold.json"),
    JSON.stringify(program, null, 2)
  );
  console.log("      Compiled ACIR bytecode length:", program.bytecode.length);

  console.log("[2/5] Initializing Barretenberg 0.87.0 UltraHonkBackend (Keccak)...");
  const backend = new UltraHonkBackend(program.bytecode);

  const vk = await backend.getVerificationKey({ keccak: true });
  fs.writeFileSync(path.join(targetDir, "vk"), Buffer.from(vk));
  console.log("      Generated VK:", vk.length, "bytes (expected 1760 for ultrahonk_soroban_verifier)");

  // Realistic contractor payroll amounts: $2,400 / $2,400 / $2,600 (total $7,400 >= $6,000)
  const amounts = [2400n, 2400n, 2600n];
  const blindings = [111111n, 222222n, 333333n];
  const threshold = 6000n;

  const commitments = amounts.map((amt, i) => pedersenCommit(amt, blindings[i]));
  const inputs = {
    amounts: amounts.map((a) => a.toString()),
    blindings: blindings.map((b) => b.toString()),
    commitments_x: commitments.map((c) => toHex32(c.x)),
    commitments_y: commitments.map((c) => toHex32(c.y)),
    threshold: threshold.toString(),
  };

  console.log("[3/5] Executing Noir witness for amounts [2400, 2400, 2600], threshold 6000...");
  const noir = new Noir(program);
  const { witness } = await noir.execute(inputs);

  console.log("[4/5] Generating UltraHonk proof (--oracle_hash keccak)...");
  const proofData = await backend.generateProof(witness, { keccak: true });
  fs.writeFileSync(path.join(targetDir, "proof.bin"), Buffer.from(proofData.proof));
  console.log("      Generated proof:", proofData.proof.length, "bytes (expected 14592 for ultrahonk_soroban_verifier)");
  console.log("      Public inputs count:", proofData.publicInputs.length);

  console.log("[5/5] Verifying proof locally with UltraHonkBackend (Keccak)...");
  const valid = await backend.verifyProof(proofData, { keccak: true });
  if (!valid) {
    throw new Error("Local UltraHonk verification FAILED!");
  }
  console.log("      Local verification: PASSED!");

  // Save fixture JSON for Rust tests & Testnet E2E script
  const fixture = {
    amounts: amounts.map((a) => Number(a)),
    blindings: blindings.map((b) => b.toString()),
    threshold: Number(threshold),
    commitments_hex64: commitments.map((c) => pointToHex64(c)),
    public_inputs: proofData.publicInputs,
    vk_bytes_len: vk.length,
    proof_bytes_len: proofData.proof.length,
    vk_hex: Buffer.from(vk).toString("hex"),
    proof_hex: Buffer.from(proofData.proof).toString("hex"),
  };
  fs.writeFileSync(
    path.join(targetDir, "fixture.json"),
    JSON.stringify(fixture, null, 2)
  );
  console.log("      Wrote fixture to:", path.join(targetDir, "fixture.json"));

  await backend.destroy();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
