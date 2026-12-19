import { fetchLiveSystemSnapshot } from "@/lib/soroban";
import { ProofClient } from "@/components/ProofClient";

export const dynamic = "force-dynamic";

export default async function ProofVerifierPage() {
  try {
    const snapshot = await fetchLiveSystemSnapshot();
    return <ProofClient initialSnapshot={snapshot} initialError={null} />;
  } catch (err) {
    return (
      <ProofClient
        initialSnapshot={null}
        initialError={err instanceof Error ? err.message : String(err)}
      />
    );
  }
}
