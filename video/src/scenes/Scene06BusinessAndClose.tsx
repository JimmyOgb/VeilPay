import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS, shortHash } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 06 (1:42 - 2:00 · 1,080 frames @ 60fps)
 * Sustainable Business Model, 9 Live Testnet Contracts (30-day TTL), and Closing CTA.
 */
export const Scene06BusinessAndClose: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  const contracts = [
    ["TreasuryVault", VEILPAY_METRICS.contracts.treasuryVault],
    ["PayrollToken", VEILPAY_METRICS.contracts.payrollToken],
    ["PayrollPolicy", VEILPAY_METRICS.contracts.payrollPolicy],
    ["IncomeVerifier", VEILPAY_METRICS.contracts.incomeVerifier],
    ["EmployerSmartAccount", VEILPAY_METRICS.contracts.employerSmartAccount],
    ["OzAuditor", VEILPAY_METRICS.contracts.ozAuditor],
    ["OzVerifier", VEILPAY_METRICS.contracts.ozVerifier],
    ["Blend v2 Pool", VEILPAY_METRICS.contracts.blendV2Pool],
    ["Native XLM SAC", VEILPAY_METRICS.contracts.xlmSac],
  ];

  return (
    <SceneChrome
      index="06"
      sectionLabel="BUSINESS MODEL, 9 LIVE CONTRACTS & TRY IT NOW"
      provenance="deployments/testnet.json · 30-day TTL extended · 15/15 Rust tests · MIT License"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 30 }}>
        {/* Top Row: Two-Sided Business Model */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 24,
            opacity: interpolate(frame, [0.2 * fps, 0.9 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
          }}
        >
          <div
            style={{
              border: `1px solid ${COLORS.hairlineStrong}`,
              borderRadius: 6,
              backgroundColor: COLORS.paperRaised,
              padding: "24px 28px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.faint }}>
                REVENUE STREAM 01 · EMPLOYERS
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.ink,
                  backgroundColor: COLORS.paperSunk,
                  border: `1px solid ${COLORS.hairlineStrong}`,
                  padding: "4px 10px",
                  borderRadius: 4,
                }}
              >
                $8–$15 / contractor / mo + Yield Share
              </span>
            </div>
            <div style={{ fontSize: 21, color: COLORS.ink, fontWeight: 500, marginTop: 12 }}>
              Global teams save 80%+ vs. 3–7% wire/FX fees while idle treasury earns Blend v2 yield.
            </div>
          </div>

          <div
            style={{
              border: `1px solid rgba(21,128,61,0.3)`,
              borderRadius: 6,
              backgroundColor: "#F4FBF6",
              padding: "24px 28px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontFamily: FONTS.mono, fontSize: 13, color: COLORS.verified }}>
                REVENUE STREAM 02 · VERIFIERS
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 600,
                  color: COLORS.verified,
                  backgroundColor: COLORS.verifiedTint,
                  border: "1px solid rgba(21,128,61,0.28)",
                  padding: "4px 10px",
                  borderRadius: 4,
                }}
              >
                $0.50–$2.00 / Attestation (x402-Ready)
              </span>
            </div>
            <div style={{ fontSize: 21, color: COLORS.ink, fontWeight: 500, marginTop: 12 }}>
              Landlords, lenders &amp; visa desks query live cryptographic proofs instead of forgeable PDFs.
            </div>
          </div>
        </div>

        {/* Middle: 9 Deployed Testnet Contracts Grid */}
        <div
          style={{
            border: `1px solid ${COLORS.hairlineStrong}`,
            borderRadius: 6,
            backgroundColor: COLORS.paperRaised,
            padding: "20px 24px",
            opacity: interpolate(frame, [1.5 * fps, 2.3 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: 14,
              fontFamily: FONTS.mono,
              fontSize: 13,
              color: COLORS.slate,
            }}
          >
            <span>9 LIVE STELLAR TESTNET CONTRACTS (ZERO-CONFIG REGISTRY)</span>
            <span style={{ color: COLORS.verified }}>+518,400 LEDGERS (~30D TTL)</span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 12,
            }}
          >
            {contracts.map(([name, id]) => (
              <div
                key={name}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 14px",
                  border: `1px solid ${COLORS.hairline}`,
                  borderRadius: 4,
                  backgroundColor: COLORS.paper,
                }}
              >
                <span style={{ fontSize: 15, fontWeight: 600, color: COLORS.ink }}>
                  {name}
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    color: COLORS.slate,
                  }}
                >
                  {shortHash(id, 6, 4)}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom: Closing Editorial CTA */}
        <div
          style={{
            border: `1px solid ${COLORS.ink}`,
            borderRadius: 6,
            backgroundColor: COLORS.ink,
            color: COLORS.paper,
            padding: "28px 36px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            opacity: interpolate(frame, [3.2 * fps, 4.1 * fps], [0, 1], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
              easing: ease,
            }),
          }}
        >
          <div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 44,
                fontWeight: 400,
                lineHeight: 1.08,
              }}
            >
              Verify VeilPay live in 60 seconds.
            </div>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 16,
                color: "#D6D3D1",
                marginTop: 10,
              }}
            >
              cd web &amp;&amp; npm install &amp;&amp; npm run dev · zero .env required · zero wallet needed
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: 8,
              fontFamily: FONTS.mono,
              fontSize: 17,
            }}
          >
            <span style={{ color: "#86EFAC", fontWeight: 600 }}>
              https://veilpay-dusky.vercel.app/proof
            </span>
            <span style={{ color: "#FAFAF8" }}>
              https://github.com/JimmyOgb/VeilPay
            </span>
          </div>
        </div>
      </div>
    </SceneChrome>
  );
};
