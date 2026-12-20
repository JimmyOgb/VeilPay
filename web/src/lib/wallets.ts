import { NETWORK_PASSPHRASE } from "./config";

/**
 * Varial wallet (`@stellar/varial-sdk`) helpers for the Interactive Testnet Console.
 * The SDK is imported dynamically so SSR never touches extension messaging APIs.
 */

export async function isVarialInstalled(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  try {
    const varial = await import("@stellar/varial-sdk");
    const res = await varial.isConnected();
    return Boolean(res.isConnected) && !res.error;
  } catch {
    return false;
  }
}

export async function connectVarial(): Promise<string> {
  if (typeof window === "undefined") {
    throw new Error("Varial is only available in the browser.");
  }
  const varial = await import("@stellar/varial-sdk");
  const conn = await varial.isConnected();
  if (!conn.isConnected) {
    throw new Error(
      "Varial extension not detected. Install Varial, or use the 1-click ephemeral Friendbot sandbox account instead."
    );
  }
  const access = await varial.requestAccess();
  if (access.error) {
    throw new Error(`Varial requestAccess rejected: ${access.error.message ?? String(access.error)}`);
  }
  if (!access.address || !access.address.startsWith("G")) {
    throw new Error("Varial returned no Stellar G-address.");
  }
  const net = await varial.getNetwork();
  if (!net.error && net.networkPassphrase && net.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error(
      `Varial is on "${net.network}". Switch Varial to TESTNET to sign VeilPay Testnet transactions.`
    );
  }
  return access.address;
}
