import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..", "..");
const fixturePath = path.join(repoRoot, "circuits", "income_threshold", "target", "fixture.json");
const outDir = path.join(repoRoot, "circuits", "income_threshold", "target");

// Exact Barretenberg / OpenZeppelin stellar-confidential v0.8.0 Grumpkin generator G (64 bytes)
const GRUMPKIN_G_HEX =
  "083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5a" +
  "1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935d";

// Minimal canonical Soroban XDR encoder for ScVal (Bytes, Symbol, Map)
const SCV_BYTES = 13;
const SCV_SYMBOL = 15;
const SCV_MAP = 17;

function u32be(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n, 0);
  return b;
}

function pad4(buf) {
  const rem = buf.length % 4;
  return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
}

function xdrOpaque(buf) {
  return Buffer.concat([u32be(buf.length), pad4(buf)]);
}

function scValBytes(buf) {
  return Buffer.concat([u32be(SCV_BYTES), xdrOpaque(buf)]);
}

function scValSymbol(name) {
  return Buffer.concat([u32be(SCV_SYMBOL), xdrOpaque(Buffer.from(name, "ascii"))]);
}

function scValMap(entries) {
  // Soroban struct encoding sorts fields lexicographically by ASCII key name
  const sorted = [...entries].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const parts = [u32be(SCV_MAP), u32be(1), u32be(sorted.length)]; // Option::Some(len)
  for (const [k, v] of sorted) {
    parts.push(scValSymbol(k), v);
  }
  return Buffer.concat(parts);
}

function canonicalField(seed) {
  const b = Buffer.alloc(32, seed);
  b[0] = 0; // < BN254 Fr modulus
  return b;
}

function encodeRegisterData() {
  const g = Buffer.from(GRUMPKIN_G_HEX, "hex");
  const payload = scValMap([
    ["y", scValBytes(g)],
    ["pvk", scValBytes(g)],
  ]);
  return scValMap([
    ["payload", payload],
    ["proof", scValBytes(Buffer.alloc(0))],
  ]);
}

function encodeTransferData(cTransferHex, salt) {
  const g = Buffer.from(GRUMPKIN_G_HEX, "hex");
  const cTransfer = Buffer.from(cTransferHex, "hex");
  const payload = scValMap([
    ["c_spend_new", scValBytes(g)],
    ["c_transfer", scValBytes(cTransfer)],
    ["r_e_point", scValBytes(g)],
    ["v_tilde", scValBytes(canonicalField(salt))],
    ["b_tilde", scValBytes(canonicalField(salt + 1))],
    ["sigma", scValBytes(canonicalField(salt + 2))],
    ["v_tilde_aud_r", scValBytes(canonicalField(salt + 3))],
    ["r_tilde_aud_r", scValBytes(canonicalField(salt + 4))],
    ["v_tilde_aud_s", scValBytes(canonicalField(salt + 5))],
    ["b_tilde_aud_s", scValBytes(canonicalField(salt + 6))],
    ["r_tilde_aud_s", scValBytes(canonicalField(salt + 7))],
  ]);
  return scValMap([
    ["payload", payload],
    ["proof", scValBytes(Buffer.alloc(0))],
  ]);
}

const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
const regXdr = encodeRegisterData();
const txXdrs = fixture.commitments_hex64.map((cHex, i) =>
  encodeTransferData(cHex, 10 + i * 10)
);

const encoded = {
  auditor_key_hex: GRUMPKIN_G_HEX,
  register_data_hex: regXdr.toString("hex"),
  transfer_data_hex: txXdrs.map((b) => b.toString("hex")),
  amounts: fixture.amounts,
  threshold: fixture.threshold,
  commitments_hex64: fixture.commitments_hex64,
};

fs.writeFileSync(path.join(outDir, "xdr_payloads.json"), JSON.stringify(encoded, null, 2));
console.log("Wrote XDR payloads to:", path.join(outDir, "xdr_payloads.json"));
