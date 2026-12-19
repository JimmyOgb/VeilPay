import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { Noir } from "@noir-lang/noir_js";
import { UltraHonkBackend } from "@aztec/bb.js";
import circuitJson from "@/data/income_threshold.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

// BN254 scalar field (= Grumpkin base field F_r)
const FR =
  0x30644e72e131a029b85045b68181585d2833e84879b9709143e1f593f0000001n;

// Exact OpenZeppelin stellar-confidential = "=0.8.0" Grumpkin generators (G, H)
const G = {
  x: 0x083e7911d835097629f0067531fc15cafd79a89beecb39903f69572c636f4a5an,
  y: 0x1a7f5efaad7f315c25a918f30cc8d7333fccab7ad7c90f14de81bcc528f9935dn,
};
const H = {
  x: 0x054aa86a73cb8a34525e5bbed6e43ba1198e860f5f3950268f71df4591bde402n,
  y: 0x209dcfbf2cfb57f9f6046f44d71ac6faf87254afc7407c04eb621a6287cac126n,
};

type Point = { x: bigint; y: bigint } | null;

function mod(a: bigint, m = FR): bigint {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modPow(base: bigint, exp: bigint, m = FR): bigint {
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

function modInv(a: bigint, m = FR): bigint {
  return modPow(a, m - 2n, m);
}

function grumpkinAdd(p1: Point, p2: Point): Point {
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

function grumpkinMul(p: Point, scalar: bigint): Point {
  let acc: Point = null;
  let cur: Point = p;
  let k = scalar;
  while (k > 0n) {
    if (k & 1n) acc = grumpkinAdd(acc, cur);
    cur = grumpkinAdd(cur, cur);
    k >>= 1n;
  }
  return acc;
}

function pedersenCommit(amount: bigint, blinding: bigint): { x: bigint; y: bigint } {
  const pt = grumpkinAdd(grumpkinMul(G, amount), grumpkinMul(H, blinding));
  if (!pt) throw new Error("Pedersen commitment evaluated to point at infinity");
  return pt;
}

function toHex32(val: bigint): string {
  return "0x" + val.toString(16).padStart(64, "0");
}

function pointToHex64(pt: { x: bigint; y: bigint }): string {
  return pt.x.toString(16).padStart(64, "0") + pt.y.toString(16).padStart(64, "0");
}

export async function POST(req: NextRequest) {
  const started = Date.now();
  let backend: UltraHonkBackend | null = null;
  try {
    const body = (await req.json()) as {
      amounts?: number[];
      blindings?: string[];
      threshold?: number;
    };

    const amountsRaw = body.amounts ?? [2400, 2400, 2600];
    const blindingsRaw = body.blindings ?? ["111111", "222222", "333333"];
    const thresholdNum = Number(body.threshold ?? 6000);

    if (
      !Array.isArray(amountsRaw) ||
      amountsRaw.length !== 3 ||
      !Array.isArray(blindingsRaw) ||
      blindingsRaw.length !== 3
    ) {
      return NextResponse.json(
        { error: "Exactly 3 pay periods (amounts & blindings) are required." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(thresholdNum) || thresholdNum < 0) {
      return NextResponse.json(
        { error: "Threshold must be a non-negative integer." },
        { status: 400 }
      );
    }

    const amounts = amountsRaw.map((a) => BigInt(a));
    const blindings = blindingsRaw.map((b) => BigInt(b));
    const threshold = BigInt(thresholdNum);

    const commitments = amounts.map((amt, i) => pedersenCommit(amt, blindings[i]));
    const inputs = {
      amounts: amounts.map((a) => a.toString()),
      blindings: blindings.map((b) => b.toString()),
      commitments_x: commitments.map((c) => toHex32(c.x)),
      commitments_y: commitments.map((c) => toHex32(c.y)),
      threshold: threshold.toString(),
    };

    const program = circuitJson as unknown as {
      bytecode: string;
      abi: {
        parameters: unknown[];
        return_type: unknown;
        error_types: Record<string, unknown>;
      };
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const noir = new Noir(program as any);
    const { witness } = await noir.execute(inputs);

    const crsPath = process.env.BB_CRS_PATH || path.join(os.tmpdir(), ".bb-crs");
    backend = new UltraHonkBackend(program.bytecode, { crsPath });
    const proofData = await backend.generateProof(witness, { keccak: true });
    const localValid = await backend.verifyProof(proofData, { keccak: true });
    if (!localValid) {
      throw new Error("Generated proof failed local UltraHonk verification.");
    }

    const proofHex = Buffer.from(proofData.proof).toString("hex");
    return NextResponse.json({
      ok: true,
      threshold: thresholdNum,
      proofHex,
      proofBytesLen: proofData.proof.length,
      publicInputs: proofData.publicInputs,
      commitmentsHex64: commitments.map(pointToHex64),
      localVerified: true,
      durationMs: Date.now() - started,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      {
        ok: false,
        error: `Noir / UltraHonk prover rejected witness: ${message}`,
        durationMs: Date.now() - started,
      },
      { status: 400 }
    );
  } finally {
    if (backend) {
      await backend.destroy().catch(() => undefined);
    }
  }
}
