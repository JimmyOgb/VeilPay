import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BrowserFrame } from "../components/BrowserFrame";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS, shortHash } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 03 (0:32 - 0:54 · 1,350 frames @ 60fps)
 * Real Working App: Live SSR Landing -> Employer Treasury, Blend v2 Yield & Smart Account Policy.
 */
export const Scene03LiveTreasury: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  // Crossfade from 01-landing-live.png to 02-app-employer.png at 10s into the scene
  const swapProgress = interpolate(frame, [9.5 * fps, 10.4 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const panY = interpolate(frame, [0, 22.5 * fps], [0, -28], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const receipts = [
    {
      tag: "LIVE BLEND V2 YIELD",
      title: `${VEILPAY_METRICS.telemetry.blendSuppliedXlm} → ${VEILPAY_METRICS.telemetry.blendRedeemableXlm}`,
      detail: `Accrued ${VEILPAY_METRICS.telemetry.blendAccruedYieldXlm} · tx ${shortHash(VEILPAY_METRICS.transactions.deployBlendV2, 8, 6)}`,
      accent: COLORS.verified,
      bg: COLORS.verifiedTint,
    },
    {
      tag: "SMART ACCOUNT RULE #1 (HERO FLOW)",
      title: "EmployerSmartAccount → PayrollToken",
      detail: `confidential_transfer via __check_auth · tx ${shortHash(VEILPAY_METRICS.transactions.smartAccountRule1Confidential, 8, 6)} · #${VEILPAY_METRICS.transactions.smartAccountRule1Ledger}`,
      accent: COLORS.verified,
      bg: COLORS.verifiedTint,
    },
    {
      tag: "SMART ACCOUNT RULE #2 (XLM SAC)",
      title: `cached_cycle_spend = ${VEILPAY_METRICS.telemetry.rule2CachedSpend.toLocaleString()} / 10,000`,
      detail: `remaining = ${VEILPAY_METRICS.telemetry.rule2RemainingBudget.toLocaleString()} · tx ${shortHash(VEILPAY_METRICS.transactions.smartAccountRule2Enforce, 8, 6)} · #${VEILPAY_METRICS.transactions.smartAccountRule2Ledger}`,
      accent: COLORS.ink,
      bg: COLORS.paperSunk,
    },
  ];

  return (
    <SceneChrome
      index="03"
      sectionLabel="LIVE PRODUCT · TREASURY, BLEND V2 & SMART ACCOUNT"
      provenance="real production captures · veilpay-dusky.vercel.app/ & /app · evidence/phase4-audit-closure.json"
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1140px 1fr",
          gap: 36,
          alignItems: "center",
        }}
      >
        {/* Left: Live Production App Capture inside Editorial Browser Frame */}
        <div style={{ position: "relative", width: 1140, height: 730 }}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - swapProgress }}>
            <BrowserFrame
              url="https://veilpay-dusky.vercel.app/"
              captureFile="01-landing-live.png"
              badgeText="LIVE SSR RPC"
              badgeVariant="verified"
              scale={1.03}
              translateY={panY}
              width={1140}
              height={730}
            />
          </div>
          <div style={{ position: "absolute", inset: 0, opacity: swapProgress }}>
            <BrowserFrame
              url="https://veilpay-dusky.vercel.app/app"
              captureFile="02-app-employer.png"
              badgeText="EMPLOYER CONSOLE"
              badgeVariant="verified"
              scale={1.03}
              translateY={panY}
              width={1140}
              height={730}
            />
          </div>
        </div>

        {/* Right: Live Verified Callout Stack */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                letterSpacing: "0.14em",
                color: COLORS.slate,
              }}
            >
              EMPLOYER TREASURY &amp; GUARDRAILS
            </div>
            <h2
              style={{
                margin: "10px 0 0 0",
                fontFamily: FONTS.display,
                fontSize: 46,
                lineHeight: 1.1,
                fontWeight: 400,
                color: COLORS.ink,
              }}
            >
              Live yield before payday. Hard caps on every transfer.
            </h2>
          </div>

          {receipts.map((r, i) => {
            const s = Math.round((1.2 + i * 2.2) * fps);
            const e = s + Math.round(0.6 * fps);
            return (
              <div
                key={r.tag}
                style={{
                  border: `1px solid ${COLORS.hairlineStrong}`,
                  borderRadius: 6,
                  backgroundColor: COLORS.paperRaised,
                  padding: "18px 20px",
                  opacity: interpolate(frame, [s, e], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: ease,
                  }),
                  translate: `0px ${interpolate(frame, [s, e], [16, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: ease,
                  })}px`,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 11,
                    fontWeight: 600,
                    letterSpacing: "0.1em",
                    color: r.accent,
                    backgroundColor: r.bg,
                    padding: "3px 8px",
                    borderRadius: 3,
                  }}
                >
                  {r.tag}
                </span>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 19,
                    fontWeight: 600,
                    color: COLORS.ink,
                    marginTop: 10,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {r.title}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    color: COLORS.slate,
                    marginTop: 6,
                    lineHeight: 1.45,
                  }}
                >
                  {r.detail}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SceneChrome>
  );
};
