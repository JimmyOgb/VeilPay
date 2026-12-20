import {
  fetchLiveAdversarialMatrix,
  fetchLiveSystemSnapshot,
  type AdversarialMatrixSnapshot,
  type LiveSystemSnapshot,
} from "@/lib/soroban";
import { PHASE1_PROOF_FIXTURE } from "@/lib/config";
import { ProofClient } from "@/components/ProofClient";

export const dynamic = "force-dynamic";

export default async function ProofVerifierPage() {
  const initialProofBytesLen = Math.floor(
    PHASE1_PROOF_FIXTURE.proof_hex.trim().length / 2
  );

  let snapshot: LiveSystemSnapshot | null = null;
  let initialError: string | null = null;
  let initialAdversarial: AdversarialMatrixSnapshot | null = null;

  const [snapshotOutcome, adversarialOutcome] = await Promise.allSettled([
    fetchLiveSystemSnapshot(),
    fetchLiveAdversarialMatrix(12000),
  ]);

  if (snapshotOutcome.status === "fulfilled") {
    snapshot = snapshotOutcome.value;
  } else {
    initialError =
      snapshotOutcome.reason instanceof Error
        ? snapshotOutcome.reason.message
        : String(snapshotOutcome.reason);
  }

  if (adversarialOutcome.status === "fulfilled") {
    initialAdversarial = adversarialOutcome.value;
  }

  return (
    <ProofClient
      initialSnapshot={snapshot}
      initialError={initialError}
      initialAdversarial={initialAdversarial}
      initialProofBytesLen={snapshot?.proofBytesLen ?? initialProofBytesLen}
    />
  );
}
