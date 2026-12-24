"use client";

import { SsrNumber } from "@/components/SsrNumber";
import { StatusBadge } from "@/components/StatusBadge";
import { ExternalLink } from "lucide-react";
import {
  STROOPS_PER_XLM,
  TESTNET_CONFIG,
  explorerContractUrl,
  formatRawStroops,
  shortAddress,
} from "@/lib/config";
import type { LiveSystemSnapshot } from "@/lib/soroban";

function stroopsToFloat(stroops: string | undefined): number | null {
  if (!stroops) return null;
  try {
    const val = Number(BigInt(stroops)) / STROOPS_PER_XLM;
    return Number.isFinite(val) ? val : null;
  } catch {
    return null;
  }
}

export function BlendYieldCard({
  snapshot,
  error,
}: {
  snapshot: LiveSystemSnapshot | null;
  error: string | null;
}) {
  const blend = snapshot?.blendPosition ?? null;
  const principalXlm = stroopsToFloat(
    blend?.suppliedPrincipalStroops ?? snapshot?.vault.deployedPrincipal
  );
  const redeemableXlm = stroopsToFloat(blend?.currentRedeemableStroops);
  const accruedXlm = stroopsToFloat(blend?.accruedYieldStroops);
  const hasRpcError = Boolean(error) || !snapshot;

  return (
    <div className="rounded-md border border-hairline bg-paper-raised p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="eyebrow">Live Blend Capital v2 Yield Position</div>
        <a
          href={explorerContractUrl(TESTNET_CONFIG.blend_v2_pool)}
          target="_blank"
          rel="noreferrer"
          className="provenance inline-flex items-center gap-1 hover:text-ink hover:underline"
        >
          Pool {shortAddress(TESTNET_CONFIG.blend_v2_pool, 6, 4)}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div className="rounded-sm border border-hairline bg-paper p-3 space-y-1">
          <div className="eyebrow">Supplied Principal</div>
          <div className="font-mono text-base sm:text-lg font-semibold text-ink tabular-nums tnum">
            {principalXlm !== null ? (
              <>
                <SsrNumber
                  value={principalXlm}
                  format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                />{" "}
                <span className="text-xs font-normal text-ink-muted">XLM</span>
              </>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>—</span>
                <StatusBadge status="unverified" detail="rpc-error" />
              </span>
            )}
          </div>
          <div className="provenance">
            {snapshot ? formatRawStroops(snapshot.vault.deployedPrincipal) : "unverified · rpc-error"}
          </div>
        </div>

        <div className="rounded-sm border border-hairline bg-paper p-3 space-y-1">
          <div className="eyebrow">Current Redeemable</div>
          <div className="font-mono text-base sm:text-lg font-semibold text-ink tabular-nums tnum">
            {redeemableXlm !== null ? (
              <>
                <SsrNumber
                  value={redeemableXlm}
                  format={{ minimumFractionDigits: 7, maximumFractionDigits: 7 }}
                />{" "}
                <span className="text-xs font-normal text-ink-muted">XLM</span>
              </>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-1.5">
                <span>—</span>
                <StatusBadge status="unverified" detail="rpc-error" />
              </span>
            )}
          </div>
          <div className="provenance">
            {blend
              ? `${Number(blend.bTokens).toLocaleString("en-US")} bTokens · b_rate`
              : hasRpcError
                ? "unverified · rpc-error"
                : "unverified · blend rpc unavailable"}
          </div>
        </div>

        <div className="rounded-sm border border-verified/30 bg-verified-tint/40 p-3 space-y-1">
          <div className="eyebrow text-verified">Accrued Yield (Live Delta)</div>
          <div className="font-mono text-base sm:text-lg font-semibold text-verified tabular-nums tnum">
            {accruedXlm !== null ? (
              <>
                +
                <SsrNumber
                  value={accruedXlm}
                  format={{ minimumFractionDigits: 7, maximumFractionDigits: 7 }}
                />{" "}
                <span className="text-xs font-normal text-verified/80">XLM</span>
              </>
            ) : (
              <span className="inline-flex flex-wrap items-center gap-1.5 text-ink">
                <span>—</span>
                <StatusBadge status="unverified" detail="rpc-error" />
              </span>
            )}
          </div>
          <div className="provenance">
            {blend
              ? `b_rate ${blend.bRate} · util ${blend.utilizationPct.toFixed(1)}%`
              : hasRpcError
                ? "unverified · rpc-error"
                : "unverified · blend rpc unavailable"}
          </div>
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed text-ink-muted border-t border-hairline pt-2.5">
        {blend
          ? `Live Blend Capital v2 Testnet pool — current reserve borrow utilization is ${blend.utilizationPct.toFixed(1)}% (b_rate ${blend.bRate}); accrued yield updates live from on-chain pool reserves while the supply/withdraw integration is active.`
          : "Live Blend Capital v2 Testnet pool — accrued yield reflects live on-chain reserve borrow utilization and b_rate when Soroban Testnet RPC is reachable."}
      </p>
    </div>
  );
}
