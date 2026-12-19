import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { BrowserFrame } from "../components/BrowserFrame";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS, shortHash } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 05 (1:16 - 1:42 · 1,560 frames @ 60fps)
 * Real Working App: Zero-Wallet BN254 Verifier (/proof) showing live VERIFIED ON-CHAIN
 * followed by live adversarial fail-closed rejections (Error(Contract, #3604), false, false).
 */
export const Scene05LiveVerifier: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  // Crossfade from 04-proof-verified.png to 05-proof-adversarial.png at 11.5s into scene
  const swapProgress = interpolate(frame, [11.0 * fps, 12.0 * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease,
  });

  const checks = [
    {
      label: "BN254 UltraHonk (threshold ≥ 6,000)",
      result: `VERIFIED · ledger #${VEILPAY_METRICS.telemetry.zkVerifiedLedger}`,
      variant: "verified" as const,
      delaySec: 1.0,
    },
    {
      label: "PayrollPolicy::can_execute(contractor, 2400)",
      result: "ALLOWED · true",
      variant: "verified" as const,
      delaySec: 4.5,
    },
    {
      label: "PayrollPolicy::can_execute(contractor, 50000)",
      result: "BLOCKED · false (exceeds 10,000 cap)",
      variant: "rejected" as const,
      delaySec: 12.2,
    },
    {
      label: "PayrollPolicy::can_execute(attacker, 100)",
      result: "BLOCKED · false (unlisted recipient)",
      variant: "rejected" as const,
      delaySec: 14.2,
    },
    {
      label: "IncomeVerifier(..., threshold = 8000 > 7400)",
      result: `REJECTED · ${VEILPAY_METRICS.telemetry.adversarialErrorCode}`,
      variant: "rejected" as const,
      delaySec: 16.2,
    },
  ];

  return (
    <SceneChrome
      index="05"
      sectionLabel="ZERO-WALLET VERIFIER & FAIL-CLOSED ADVERSARIAL GATE"
      provenance={`real production captures · /proof · tx ${shortHash(VEILPAY_METRICS.transactions.verifyIncomeZk, 8, 6)} · evidence/phase2-qa-check.log`}
    >
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1140px 1fr",
          gap: 36,
          alignItems: "center",
        }}
      >
        {/* Left: Live /proof Captures (Verified -> Adversarial #3604) */}
        <div style={{ position: "relative", width: 1140, height: 730 }}>
          <div style={{ position: "absolute", inset: 0, opacity: 1 - swapProgress }}>
            <BrowserFrame
              url="https://veilpay-dusky.vercel.app/proof"
              captureFile="04-proof-verified.png"
              badgeText="VERIFIED ON-CHAIN"
              badgeVariant="verified"
              scale={1.02}
              width={1140}
              height={730}
            />
          </div>
          <div style={{ position: "absolute", inset: 0, opacity: swapProgress }}>
            <BrowserFrame
              url="https://veilpay-dusky.vercel.app/proof#adversarial"
              captureFile="05-proof-adversarial.png"
              badgeText="BLOCKED · #3604"
              badgeVariant="rejected"
              scale={1.02}
              width={1140}
              height={730}
            />
          </div>
        </div>

        {/* Right: Audit-Ledger Verification & Rejection Matrix */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                letterSpacing: "0.14em",
                color: swapProgress > 0.5 ? COLORS.rejected : COLORS.verified,
              }}
            >
              {swapProgress > 0.5
                ? "TRY TO BREAK IT · FAIL-CLOSED"
                : "ZERO WALLET REQUIRED"}
            </div>
            <h2
              style={{
                margin: "8px 0 0 0",
                fontFamily: FONTS.display,
                fontSize: 44,
                lineHeight: 1.1,
                fontWeight: 400,
                color: COLORS.ink,
              }}
            >
              Verified on-chain. Impossible to forge.
            </h2>
          </div>

          <div
            style={{
              border: `1px solid ${COLORS.hairlineStrong}`,
              borderRadius: 6,
              backgroundColor: COLORS.paperRaised,
              overflow: "hidden",
            }}
          >
            {checks.map((c, idx) => {
              const s = Math.round(c.delaySec * fps);
              const e = s + Math.round(0.45 * fps);
              const isBad = c.variant === "rejected";
              return (
                <div
                  key={c.label}
                  style={{
                    padding: "16px 18px",
                    borderBottom:
                      idx < checks.length - 1
                        ? `1px solid ${COLORS.hairline}`
                        : "none",
                    backgroundColor: isBad ? "#FEF7F7" : "#F5FBF7",
                    opacity: interpolate(frame, [s, e], [0, 1], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: ease,
                    }),
                    translate: `0px ${interpolate(frame, [s, e], [12, 0], {
                      extrapolateLeft: "clamp",
                      extrapolateRight: "clamp",
                      easing: ease,
                    })}px`,
                  }}
                >
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 13,
                      color: COLORS.slate,
                    }}
                  >
                    {c.label}
                  </div>
                  <div
                    style={{
                      fontFamily: FONTS.mono,
                      fontSize: 16,
                      fontWeight: 600,
                      color: isBad ? COLORS.rejected : COLORS.verified,
                      marginTop: 5,
                    }}
                  >
                    {c.result}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </SceneChrome>
  );
};
