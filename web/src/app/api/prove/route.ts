import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { Noir, type CompiledCircuit } from "@noir-lang/noir_js";
import { UltraHonkBackend } from "@aztec/bb.js";
import circuitJson from "@/data/income_threshold.json";
import { pedersenCommit, pointToHex64, toHex32 } from "@/lib/grumpkin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

    const program = circuitJson as unknown as CompiledCircuit;
    const noir = new Noir(program);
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
