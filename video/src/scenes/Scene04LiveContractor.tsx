import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BrowserFrame } from "../components/BrowserFrame";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 04 (0:54 - 1:16 · 1,350 frames @ 60fps)
 * Real Working App: Contractor Private Inbox (Adaeze Okonkwo), Grumpkin Commitments C0-C2,
 * and Live Noir + Barretenberg 0.87.0 UltraHonk Prover (POST /api/prove).
 */
export const Scene04LiveContractor: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  const animatedSum = Math.round(
    interpolate(frame, [2.0 * fps, 5.2 * fps], [0, VEILPAY_METRICS.telemetry.privateTotal], {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: ease,
    })
  );

  const proofProgress = interpolate(frame, [7.5 * fps, 12.5 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const panY = interpolate(frame, [0, 22.5 * fps], [0, -24], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <SceneChrome
      index="04"
      sectionLabel="LIVE PRODUCT · CONTRACTOR INBOX & NOIR PROVER"
      provenance="real production capture · veilpay-dusky.vercel.app/app · POST /api/prove (bb.js 0.87.0 Keccak)"
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1140px",
          gap: 36,
          alignItems: "center",
        }}
      >
        {/* Left: Private Witness -> Public Proof Narrative */}
        <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
          <div>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                letterSpacing: "0.14em",
                color: COLORS.ochre,
              }}
            >
              CONTRACTOR PRIVATE INBOX
            </div>
            <h2
              style={{
                margin: "10px 0 0 0",
                fontFamily: FONTS.display,
                fontSize: 44,
                lineHeight: 1.1,
                fontWeight: 400,
                color: COLORS.ink,
              }}
            >
              Prove income without exposing exact paychecks.
            </h2>
            <p
              style={{
                margin: "12px 0 0 0",
                fontSize: 18,
                color: COLORS.slate,
                lineHeight: 1.5,
              }}
            >
              {VEILPAY_METRICS.telemetry.contractorName} ({VEILPAY_METRICS.telemetry.contractorRole})
              holds 3 anchored Grumpkin commitments on-chain.
            </p>
          </div>

          {/* Private Openings Card */}
          <div
            style={{
              border: `1px solid ${COLORS.hairlineStrong}`,
              borderRadius: 6,
              backgroundColor: COLORS.paperRaised,
              padding: "18px 20px",
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 12,
                color: COLORS.faint,
                letterSpacing: "0.12em",
              }}
            >
              LOCAL PRIVATE WITNESS (NEVER ON-CHAIN)
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 12,
                fontFamily: FONTS.mono,
                fontSize: 17,
                color: COLORS.ink,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <span>C0: $2,400</span>
              <span>C1: $2,400</span>
              <span>C2: $2,600</span>
            </div>
            <div
              style={{
                borderTop: `1px solid ${COLORS.hairline}`,
                marginTop: 14,
                paddingTop: 12,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
              }}
            >
              <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.slate }}>
                CUMULATIVE SUM ≥ $6,000
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 28,
                  fontWeight: 600,
                  color: COLORS.verified,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                ${animatedSum.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Live Serverless Prover Telemetry */}
          <div
            style={{
              border: `1px solid ${
                proofProgress >= 0.99 ? "rgba(21,128,61,0.35)" : COLORS.hairlineStrong
              }`,
              borderRadius: 6,
              backgroundColor:
                proofProgress >= 0.99 ? "#F2FBF5" : COLORS.paperRaised,
              padding: "18px 20px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                fontFamily: FONTS.mono,
                fontSize: 12,
              }}
            >
              <span style={{ color: COLORS.ochre, fontWeight: 600 }}>
                POST /api/prove · NOIR + BB.JS 0.87.0
              </span>
              <span
                style={{
                  color: proofProgress >= 0.99 ? COLORS.verified : COLORS.ochre,
                  fontWeight: 600,
                }}
              >
                {proofProgress >= 0.99 ? "VERIFIED LOCALLY" : "SYNTHESIZING…"}
              </span>
            </div>

            <div
              style={{
                height: 6,
                backgroundColor: COLORS.hairline,
                borderRadius: 3,
                overflow: "hidden",
                marginTop: 12,
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${Math.round(proofProgress * 100)}%`,
                  backgroundColor:
                    proofProgress >= 0.99 ? COLORS.verified : COLORS.ochre,
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                marginTop: 12,
                fontFamily: FONTS.mono,
                fontSize: 14,
                color: COLORS.ink,
                fontVariantNumeric: "tabular-nums",
              }}
            >
              <span>Size: {VEILPAY_METRICS.telemetry.proofBytes.toLocaleString()} B</span>
              <span>Runtime: {VEILPAY_METRICS.telemetry.proverRuntimeMs.toLocaleString()} ms</span>
            </div>
          </div>
        </div>

        {/* Right: Live Contractor Inbox Capture */}
        <BrowserFrame
          url="https://veilpay-dusky.vercel.app/app"
          captureFile="03-app-contractor.png"
          badgeText="NOIR ULTRAHONK PROVER"
          badgeVariant="ochre"
          scale={1.03}
          translateY={panY}
          width={1140}
          height={730}
        />
      </div>
    </SceneChrome>
  );
};
