"use client";

import { SsrNumber } from "@/components/SsrNumber";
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
  return Number(BigInt(stroops)) / STROOPS_PER_XLM;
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
  const redeemableXlm = stroopsToFloat(
    blend?.currentRedeemableStroops ?? snapshot?.vault.deployedPrincipal
  );
  const accruedXlm = stroopsToFloat(blend?.accruedYieldStroops ?? "0");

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
          <div className="font-mono text-base sm:text-lg font-semibold text-ink tnum">
            {principalXlm !== null ? (
              <>
                <SsrNumber
                  value={principalXlm}
                  format={{ minimumFractionDigits: 4, maximumFractionDigits: 4 }}
                />{" "}
                <span className="text-xs font-normal text-ink-muted">XLM</span>
              </>
            ) : error ? (
              <span className="text-rejected text-sm">unverified</span>
            ) : (
              "—"
            )}
          </div>
          <div className="provenance">
            {snapshot ? formatRawStroops(snapshot.vault.deployedPrincipal) : "rpc unavailable"}
          </div>
        </div>

        <div className="rounded-sm border border-hairline bg-paper p-3 space-y-1">
          <div className="eyebrow">Current Redeemable</div>
          <div className="font-mono text-base sm:text-lg font-semibold text-ink tnum">
            {redeemableXlm !== null ? (
              <>
                <SsrNumber
                  value={redeemableXlm}
                  format={{ minimumFractionDigits: 7, maximumFractionDigits: 7 }}
                />{" "}
                <span className="text-xs font-normal text-ink-muted">XLM</span>
              </>
            ) : error ? (
              <span className="text-rejected text-sm">unverified</span>
            ) : (
              "—"
            )}
          </div>
          <div className="provenance">
            {blend ? `${Number(blend.bTokens).toLocaleString()} bTokens · b_rate` : "live Blend v2"}
          </div>
        </div>

        <div className="rounded-sm border border-verified/30 bg-verified-tint/40 p-3 space-y-1">
          <div className="eyebrow text-verified">Accrued Yield (Live Delta)</div>
          <div className="font-mono text-base sm:text-lg font-semibold text-verified tnum">
            {accruedXlm !== null ? (
              <>
                +
                <SsrNumber
                  value={accruedXlm}
                  format={{ minimumFractionDigits: 7, maximumFractionDigits: 7 }}
                />{" "}
                <span className="text-xs font-normal text-verified/80">XLM</span>
              </>
            ) : error ? (
              <span className="text-rejected text-sm">unverified</span>
            ) : (
              "—"
            )}
          </div>
          <div className="provenance">
            {blend
              ? `b_rate ${blend.bRate} · util ${blend.utilizationPct.toFixed(1)}%`
              : "live · get_reserve + get_positions"}
          </div>
        </div>
      </div>

      <p className="text-[11.5px] leading-relaxed text-ink-muted border-t border-hairline pt-2.5">
        Live Blend Capital v2 Testnet pool — Testnet borrow utilization is near-zero, so accrued
        yield stays minimal while the live supply/withdraw integration is active.
      </p>
    </div>
  );
}
