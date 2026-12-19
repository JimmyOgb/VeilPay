import { fetchLiveSystemSnapshot } from "@/lib/soroban";
import { HomeClient } from "@/components/HomeClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  try {
    const snapshot = await fetchLiveSystemSnapshot();
    return <HomeClient initialSnapshot={snapshot} initialError={null} />;
  } catch (err) {
    return (
      <HomeClient
        initialSnapshot={null}
        initialError={err instanceof Error ? err.message : String(err)}
      />
    );
  }
}
