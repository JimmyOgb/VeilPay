/// <reference lib="webworker" />

import { Noir, type CompiledCircuit } from "@noir-lang/noir_js";
import { UltraHonkBackend } from "@aztec/bb.js";
import {
  pedersenCommit,
  pointToHex64,
  toHex32,
  uint8ArrayToHex,
} from "@/lib/grumpkin";

export interface ProverWorkerRequest {
  id: number;
  amounts: number[];
  blindings: string[];
  threshold: number;
}

export interface ProverWorkerSuccess {
  id: number;
  ok: true;
  threshold: number;
  proofHex: string;
  proofBytesLen: number;
  commitmentsHex64: string[];
  durationMs: number;
  executionMode: "browser-wasm";
}

export interface ProverWorkerFailure {
  id: number;
  ok: false;
  isCircuitRejection: boolean;
  error: string;
  durationMs: number;
}

export type ProverWorkerResponse = ProverWorkerSuccess | ProverWorkerFailure;

let cachedCircuit: CompiledCircuit | null = null;

async function loadCircuit(): Promise<CompiledCircuit> {
  if (cachedCircuit) return cachedCircuit;
  const res = await fetch("/circuits/income_threshold.json");
  if (!res.ok) {
    throw new Error(
      `Failed to load circuit artifact (/circuits/income_threshold.json): HTTP ${res.status}`
    );
  }
  cachedCircuit = (await res.json()) as CompiledCircuit;
  return cachedCircuit;
}

const workerScope = self as unknown as DedicatedWorkerGlobalScope;

workerScope.onmessage = async (event: MessageEvent<ProverWorkerRequest>) => {
  const { id, amounts: amountsRaw, blindings: blindingsRaw, threshold } =
    event.data;
  const started = Date.now();
  let backend: UltraHonkBackend | null = null;

  try {
    const thresholdNum = Number(threshold);
    if (
      !Array.isArray(amountsRaw) ||
      amountsRaw.length !== 3 ||
      !Array.isArray(blindingsRaw) ||
      blindingsRaw.length !== 3
    ) {
      workerScope.postMessage({
        id,
        ok: false,
        isCircuitRejection: true,
        error: "Exactly 3 pay periods (amounts & blindings) are required.",
        durationMs: Date.now() - started,
      } satisfies ProverWorkerFailure);
      return;
    }

    if (!Number.isInteger(thresholdNum) || thresholdNum < 0) {
      workerScope.postMessage({
        id,
        ok: false,
        isCircuitRejection: true,
        error: "Threshold must be a non-negative integer.",
        durationMs: Date.now() - started,
      } satisfies ProverWorkerFailure);
      return;
    }

    const amounts = amountsRaw.map((a) => BigInt(a));
    const blindings = blindingsRaw.map((b) => BigInt(b));
    const thresholdBig = BigInt(thresholdNum);

    const commitments = amounts.map((amt, i) =>
      pedersenCommit(amt, blindings[i])
    );
    const inputs = {
      amounts: amounts.map((a) => a.toString()),
      blindings: blindings.map((b) => b.toString()),
      commitments_x: commitments.map((c) => toHex32(c.x)),
      commitments_y: commitments.map((c) => toHex32(c.y)),
      threshold: thresholdBig.toString(),
    };

    const program = await loadCircuit();
    const noir = new Noir(program);

    let witness: Uint8Array;
    try {
      const executed = await noir.execute(inputs);
      witness = executed.witness;
    } catch (execErr) {
      const msg = execErr instanceof Error ? execErr.message : String(execErr);
      workerScope.postMessage({
        id,
        ok: false,
        isCircuitRejection: true,
        error: `Noir / UltraHonk prover rejected witness: ${msg}`,
        durationMs: Date.now() - started,
      } satisfies ProverWorkerFailure);
      return;
    }

    // Single-threaded mode ({ threads: 1 }) avoids COOP/COEP SharedArrayBuffer
    // requirements so cross-origin wallet popups (Varial) continue working seamlessly.
    backend = new UltraHonkBackend(program.bytecode, { threads: 1 });
    const proofData = await backend.generateProof(witness, { keccak: true });
    const localValid = await backend.verifyProof(proofData, { keccak: true });
    if (!localValid) {
      throw new Error("Generated proof failed local UltraHonk verification.");
    }

    const proofHex = uint8ArrayToHex(proofData.proof);
    workerScope.postMessage({
      id,
      ok: true,
      threshold: thresholdNum,
      proofHex,
      proofBytesLen: proofData.proof.length,
      commitmentsHex64: commitments.map(pointToHex64),
      durationMs: Date.now() - started,
      executionMode: "browser-wasm",
    } satisfies ProverWorkerSuccess);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    workerScope.postMessage({
      id,
      ok: false,
      isCircuitRejection: false,
      error: message,
      durationMs: Date.now() - started,
    } satisfies ProverWorkerFailure);
  } finally {
    if (backend) {
      await backend.destroy().catch(() => undefined);
    }
  }
};
