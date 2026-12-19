import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 01 (0:00 - 0:14 · 840 frames @ 60fps)
 * First 10 seconds rule: immediately explains WHAT VeilPay is and WHO it is for,
 * grounded in live Stellar Testnet telemetry from deployments/ and evidence/.
 */
export const Scene01Hook: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  const metrics = [
    {
      label: "TREASURY FLOAT",
      value: VEILPAY_METRICS.telemetry.depositedXlm,
      sub: VEILPAY_METRICS.telemetry.depositedStroops,
      accent: COLORS.ink,
    },
    {
      label: "BLEND V2 SUPPLIED",
      value: VEILPAY_METRICS.telemetry.blendSuppliedXlm,
      sub: `Live yield ${VEILPAY_METRICS.telemetry.blendAccruedYieldXlm}`,
      accent: COLORS.verified,
    },
    {
      label: "ANCHORED RECEIPTS",
      value: `${VEILPAY_METRICS.telemetry.anchoredReceipts} / 4`,
      sub: "Grumpkin C0–C3 on-chain",
      accent: COLORS.ink,
    },
    {
      label: "ULTRAHONK PROOF",
      value: `${VEILPAY_METRICS.telemetry.proofBytes.toLocaleString()} B`,
      sub: `Verified ledger #${VEILPAY_METRICS.telemetry.zkVerifiedLedger}`,
      accent: COLORS.ochre,
    },
    {
      label: "CONTRACT TESTS",
      value: `${VEILPAY_METRICS.telemetry.rustTestsPassed}/${VEILPAY_METRICS.telemetry.rustTestsPassed}`,
      sub: "cargo test --workspace",
      accent: COLORS.ink,
    },
  ];

  return (
    <SceneChrome
      index="01"
      sectionLabel="WHAT IT IS & WHO IT IS FOR"
      provenance="live · soroban-testnet.stellar.org · deployments/testnet.json"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 38 }}>
        {/* Eyebrow */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 14,
            opacity: interpolate(frame, [0, 0.45 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: COLORS.verified,
              backgroundColor: COLORS.verifiedTint,
              border: "1px solid rgba(21,128,61,0.28)",
              padding: "6px 14px",
              borderRadius: 4,
            }}
          >
            PRIVATE GLOBAL PAYROLL ON STELLAR
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 14,
              color: COLORS.slate,
            }}
          >
            FOR GLOBAL EMPLOYERS · REMOTE CONTRACTORS · LANDLORDS &amp; LENDERS
          </span>
        </div>

        {/* Main Display Headline */}
        <h1
          style={{
            margin: 0,
            fontFamily: FONTS.display,
            fontSize: 94,
            lineHeight: 1.04,
            fontWeight: 400,
            letterSpacing: "-0.02em",
            color: COLORS.ink,
            maxWidth: 1560,
            opacity: interpolate(frame, [0.15 * fps, 0.85 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
            translate: `0px ${interpolate(frame, [0.15 * fps, 0.85 * fps], [24, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            })}px`,
          }}
        >
          Salaries stay private.
          <br />
          Proof of income stays verifiable.
        </h1>

        {/* Plain-English Audience & Mechanism Summary */}
        <p
          style={{
            margin: 0,
            fontSize: 27,
            lineHeight: 1.48,
            color: COLORS.slate,
            maxWidth: 1380,
            opacity: interpolate(frame, [0.75 * fps, 1.45 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
            translate: `0px ${interpolate(frame, [0.75 * fps, 1.45 * fps], [18, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            })}px`,
          }}
        >
          VeilPay lets global employers pay remote contractors on Stellar without exposing
          salaries on a public ledger, while idle treasury cash earns live Blend Capital v2
          yield until payday—and workers prove income in one click without leaking wallet
          histories.
        </p>

        {/* Live Empirical Metric Strip */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, 1fr)",
            border: `1px solid ${COLORS.hairlineStrong}`,
            borderRadius: 6,
            backgroundColor: COLORS.paperRaised,
            overflow: "hidden",
            marginTop: 12,
          }}
        >
          {metrics.map((m, i) => {
            const start = Math.round((2.2 + i * 0.22) * fps);
            const end = start + Math.round(0.55 * fps);
            return (
              <div
                key={m.label}
                style={{
                  padding: "24px 26px",
                  borderRight:
                    i < metrics.length - 1 ? `1px solid ${COLORS.hairline}` : "none",
                  opacity: interpolate(frame, [start, end], [0, 1], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: ease,
                  }),
                  translate: `0px ${interpolate(frame, [start, end], [16, 0], {
                    extrapolateLeft: "clamp",
                    extrapolateRight: "clamp",
                    easing: ease,
                  })}px`,
                }}
              >
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    letterSpacing: "0.14em",
                    color: COLORS.faint,
                  }}
                >
                  {m.label}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 30,
                    fontWeight: 600,
                    color: m.accent,
                    marginTop: 10,
                    fontVariantNumeric: "tabular-nums",
                  }}
                >
                  {m.value}
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    color: COLORS.slate,
                    marginTop: 8,
                  }}
                >
                  {m.sub}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </SceneChrome>
  );
};
