import { fetchLiveSystemSnapshot } from "@/lib/soroban";
import { ConsoleClient } from "@/components/ConsoleClient";

export const dynamic = "force-dynamic";

export default async function ConsolePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawMode = Array.isArray(params?.mode) ? params.mode[0] : params?.mode;
  const initialMode: "readonly" | "interactive" =
    rawMode === "interactive" ? "interactive" : "readonly";

  try {
    const snapshot = await fetchLiveSystemSnapshot();
    return (
      <ConsoleClient
        initialSnapshot={snapshot}
        initialError={null}
        initialMode={initialMode}
      />
    );
  } catch (err) {
    return (
      <ConsoleClient
        initialSnapshot={null}
        initialError={err instanceof Error ? err.message : String(err)}
        initialMode={initialMode}
      />
    );
  }
}
