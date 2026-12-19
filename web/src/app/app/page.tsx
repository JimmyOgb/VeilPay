import { fetchLiveSystemSnapshot } from "@/lib/soroban";
import { ConsoleClient } from "@/components/ConsoleClient";

export const dynamic = "force-dynamic";

export default async function ConsolePage() {
  try {
    const snapshot = await fetchLiveSystemSnapshot();
    return <ConsoleClient initialSnapshot={snapshot} initialError={null} />;
  } catch (err) {
    return (
      <ConsoleClient
        initialSnapshot={null}
        initialError={err instanceof Error ? err.message : String(err)}
      />
    );
  }
}
