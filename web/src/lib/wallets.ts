import { NETWORK_PASSPHRASE } from "./config";

export type WalletKind = "readonly" | "varial" | "metamask";

export interface WalletSession {
  kind: WalletKind;
  publicKey: string | null;
  label: string;
}

interface FreighterWindowApi {
  isConnected?: () => Promise<boolean>;
  requestAccess?: () => Promise<string | { address: string; error?: string }>;
  getPublicKey?: () => Promise<string>;
  signTransaction?: (
    xdr: string,
    opts?: { networkPassphrase?: string; accountToSign?: string }
  ) => Promise<string | { signedTxXdr: string; error?: string }>;
}

interface EthereumProvider {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

declare global {
  interface Window {
    freighterApi?: FreighterWindowApi;
    ethereum?: EthereumProvider;
  }
}

export async function connectVarialWallet(): Promise<WalletSession> {
  if (typeof window === "undefined" || !window.freighterApi) {
    throw new Error(
      "Varial / Freighter extension not detected. Install Freighter (Varial) or continue in Read-Only Live Testnet Explorer mode."
    );
  }
  const api = window.freighterApi;
  let pubKey = "";
  if (api.requestAccess) {
    const res = await api.requestAccess();
    if (typeof res === "string") {
      pubKey = res;
    } else if (res && typeof res === "object") {
      if (res.error) throw new Error(res.error);
      pubKey = res.address;
    }
  } else if (api.getPublicKey) {
    pubKey = await api.getPublicKey();
  }
  if (!pubKey) {
    throw new Error("Varial / Freighter returned no Stellar public key.");
  }
  return {
    kind: "varial",
    publicKey: pubKey,
    label: "Varial (Freighter)",
  };
}

export async function connectMetaMaskStellar(): Promise<WalletSession> {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error(
      "MetaMask not detected. Install MetaMask with the Stellar Snap or use Read-Only Live Testnet Explorer mode."
    );
  }
  try {
    const snapId = "npm:stellar-snap";
    await window.ethereum.request({
      method: "wallet_requestSnaps",
      params: { [snapId]: {} },
    });
    const pubKey = (await window.ethereum.request({
      method: "wallet_invokeSnap",
      params: {
        snapId,
        request: { method: "getPublicKey", params: { network: "testnet" } },
      },
    })) as string;

    if (!pubKey || !pubKey.startsWith("G")) {
      throw new Error("MetaMask Stellar Snap did not return a valid G-address.");
    }
    return {
      kind: "metamask",
      publicKey: pubKey,
      label: "MetaMask (Stellar Snap)",
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `MetaMask Stellar Snap connection failed (${msg}). Ensure MetaMask Flask / Snaps is enabled or stay in Read-Only Explorer mode.`
    );
  }
}

export async function signWithConnectedWallet(
  session: WalletSession,
  xdr: string
): Promise<string> {
  if (session.kind === "varial") {
    if (!window.freighterApi?.signTransaction) {
      throw new Error("Varial / Freighter signTransaction unavailable.");
    }
    const res = await window.freighterApi.signTransaction(xdr, {
      networkPassphrase: NETWORK_PASSPHRASE,
      accountToSign: session.publicKey || undefined,
    });
    if (typeof res === "string") return res;
    if (res.error) throw new Error(res.error);
    return res.signedTxXdr;
  }

  if (session.kind === "metamask") {
    if (!window.ethereum) {
      throw new Error("MetaMask provider unavailable.");
    }
    const signed = (await window.ethereum.request({
      method: "wallet_invokeSnap",
      params: {
        snapId: "npm:stellar-snap",
        request: {
          method: "signTransaction",
          params: { xdr, network: "testnet" },
        },
      },
    })) as string;
    return signed;
  }

  throw new Error(
    "Connect Varial (Freighter) or MetaMask (Stellar) to sign live Testnet transactions."
  );
}
