/// <reference lib="webworker" />

import { Noir, type CompiledCircuit } from "@noir-lang/noir_js";
import { UltraHonkBackend } from "@aztec/bb.js";
import {
  pedersenCommit,
  pointToHex64,
  toHex32,
  uint8ArrayToHex,
} from "@/lib/grumpkin";

export type ProverProgressStage =
  | "loading_circuit"
  | "executing_witness"
  | "initializing_wasm_crs"
  | "generating_proof";

export interface ProverWorkerRequest {
  id: number;
  amounts: number[];
  blindings: string[];
  threshold: number;
}

export interface ProverWorkerProgress {
  id: number;
  type: "progress";
  stage: ProverProgressStage;
  warm: boolean;
}

export interface ProverWorkerSuccess {
  id: number;
  type: "result";
  ok: true;
  threshold: number;
  proofHex: string;
  proofBytesLen: number;
  commitmentsHex64: string[];
  durationMs: number;
  executionMode: "browser-wasm";
  warmBackend: boolean;
}

export interface ProverWorkerFailure {
  id: number;
  type: "result";
  ok: false;
  isCircuitRejection: boolean;
  error: string;
  durationMs: number;
}

export type ProverWorkerResponse = ProverWorkerSuccess | ProverWorkerFailure;
export type ProverWorkerMessage = ProverWorkerProgress | ProverWorkerResponse;

let cachedCircuit: CompiledCircuit | null = null;
let cachedNoir: Noir | null = null;
let cachedBackend: UltraHonkBackend | null = null;
let backendWarm = false;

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

function postProgress(id: number, stage: ProverProgressStage, warm: boolean) {
  workerScope.postMessage({
    id,
    type: "progress",
    stage,
    warm,
  } satisfies ProverWorkerProgress);
}

workerScope.onmessage = async (event: MessageEvent<ProverWorkerRequest>) => {
  const { id, amounts: amountsRaw, blindings: blindingsRaw, threshold } =
    event.data;
  const started = Date.now();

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
        type: "result",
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
        type: "result",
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

    if (!cachedCircuit) {
      postProgress(id, "loading_circuit", false);
    }
    const program = await loadCircuit();
    if (!cachedNoir) {
      cachedNoir = new Noir(program);
    }

    postProgress(id, "executing_witness", backendWarm);
    let witness: Uint8Array;
    try {
      const executed = await cachedNoir.execute(inputs);
      witness = executed.witness;
    } catch (execErr) {
      const msg = execErr instanceof Error ? execErr.message : String(execErr);
      workerScope.postMessage({
        id,
        type: "result",
        ok: false,
        isCircuitRejection: true,
        error: `Noir / UltraHonk prover rejected witness: ${msg}`,
        durationMs: Date.now() - started,
      } satisfies ProverWorkerFailure);
      return;
    }

    const wasWarm = backendWarm && cachedBackend !== null;
    postProgress(id, "initializing_wasm_crs", wasWarm);

    // Single-threaded mode ({ threads: 1 }) avoids COOP/COEP SharedArrayBuffer
    // requirements so cross-origin wallet popups (Varial) continue working seamlessly.
    // Reuse the initialized UltraHonkBackend instance across runs so repeat proofs
    // skip WASM + CRS re-initialization; destroyed automatically on worker termination.
    if (!cachedBackend) {
      cachedBackend = new UltraHonkBackend(program.bytecode, { threads: 1 });
    }

    postProgress(id, "generating_proof", wasWarm);
    const proofData = await cachedBackend.generateProof(witness, {
      keccak: true,
    });
    const localValid = await cachedBackend.verifyProof(proofData, {
      keccak: true,
    });
    if (!localValid) {
      throw new Error("Generated proof failed local UltraHonk verification.");
    }
    backendWarm = true;

    const proofHex = uint8ArrayToHex(proofData.proof);
    workerScope.postMessage({
      id,
      type: "result",
      ok: true,
      threshold: thresholdNum,
      proofHex,
      proofBytesLen: proofData.proof.length,
      commitmentsHex64: commitments.map(pointToHex64),
      durationMs: Date.now() - started,
      executionMode: "browser-wasm",
      warmBackend: wasWarm,
    } satisfies ProverWorkerSuccess);
  } catch (err) {
    // Reset cached backend on runtime error so the next call or fallback starts clean.
    if (cachedBackend) {
      await cachedBackend.destroy().catch(() => undefined);
      cachedBackend = null;
      backendWarm = false;
    }
    const message = err instanceof Error ? err.message : String(err);
    workerScope.postMessage({
      id,
      type: "result",
      ok: false,
      isCircuitRejection: false,
      error: message,
      durationMs: Date.now() - started,
    } satisfies ProverWorkerFailure);
  }
};
