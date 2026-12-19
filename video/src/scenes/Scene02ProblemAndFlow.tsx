import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { SceneChrome } from "../components/SceneChrome";
import { VEILPAY_METRICS } from "../data/veilpayMetrics";
import { COLORS, FONTS } from "../theme";

/**
 * Scene 02 (0:14 - 0:32 · 1,110 frames @ 60fps)
 * Three structural blockers vs. VeilPay + Animated Editorial Architecture Diagram
 * with warm ochre -> emerald data pulse tracing live contracts.
 */
export const Scene02ProblemAndFlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ease = Easing.bezier(0.22, 1, 0.36, 1);

  // Continuous restrained pulse offset across the SVG hairlines
  const pulseProgress = (frame % (3.2 * fps)) / (3.2 * fps);

  const blockers = [
    {
      num: "01",
      bad: "3–7% wire/FX fees & 0% idle cash",
      good: "Blend Capital v2 live yield until payday",
    },
    {
      num: "02",
      bad: "Public crypto exposes every salary",
      good: "OZ v0.8.0 Confidential Token + Grumpkin receipts",
    },
    {
      num: "03",
      bad: "Forgeable PDF paystubs or wallet leaks",
      good: "Protocol 30 BN254 UltraHonk proof in 1 click",
    },
  ];

  const nodes = [
    {
      id: "01 · FLOAT",
      title: "TreasuryVault",
      metric: VEILPAY_METRICS.telemetry.depositedXlm,
      sub: "SEP-41 XLM SAC",
      x: 40,
      y: 120,
      w: 310,
      h: 150,
      accent: COLORS.ink,
    },
    {
      id: "02A · LIVE YIELD",
      title: "Blend v2 Pool",
      metric: `${VEILPAY_METRICS.telemetry.blendSuppliedXlm} (${VEILPAY_METRICS.telemetry.blendAccruedYieldXlm})`,
      sub: "Idle cash earning live yield",
      x: 470,
      y: 20,
      w: 360,
      h: 140,
      accent: COLORS.verified,
    },
    {
      id: "02B · PRIVATE + POLICY",
      title: "SmartAccount + PayrollToken",
      metric: "4 anchored receipts (C0–C3)",
      sub: "Rule #1 enforce + Hooks::on_transfer",
      x: 470,
      y: 215,
      w: 360,
      h: 145,
      accent: COLORS.ink,
    },
    {
      id: "03 · BN254 ZK",
      title: "IncomeVerifier",
      metric: "14,592 B · 1,760 B VK",
      sub: "Protocol 30 pairing check",
      x: 960,
      y: 120,
      w: 320,
      h: 150,
      accent: COLORS.ochre,
    },
    {
      id: "04 · VERIFIED",
      title: "Zero-Wallet Verifier",
      metric: `≥ $6,000 · #${VEILPAY_METRICS.telemetry.zkVerifiedLedger}`,
      sub: "Landlords · lenders · Agent APIs",
      x: 1400,
      y: 120,
      w: 330,
      h: 150,
      accent: COLORS.verified,
    },
  ];

  const paths = [
    "M 350 195 C 405 195, 415 90, 470 90",
    "M 350 195 C 405 195, 415 288, 470 288",
    "M 830 288 C 895 288, 895 195, 960 195",
    "M 1280 195 L 1400 195",
  ];

  return (
    <SceneChrome
      index="02"
      sectionLabel="PROBLEM & LOAD-BEARING ARCHITECTURE"
      provenance="4 load-bearing Stellar 2026 primitives · remove any one and the flow stops"
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 34 }}>
        {/* Top Row: Problem vs VeilPay */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: 20,
          }}
        >
          {blockers.map((b, idx) => {
            const s = Math.round((0.3 + idx * 0.3) * fps);
            const e = s + Math.round(0.55 * fps);
            return (
              <div
                key={b.num}
                style={{
                  border: `1px solid ${COLORS.hairlineStrong}`,
                  borderRadius: 6,
                  backgroundColor: COLORS.paperRaised,
                  padding: "22px 24px",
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
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 12,
                    color: COLORS.faint,
                    letterSpacing: "0.14em",
                  }}
                >
                  BLOCKER {b.num}
                </div>
                <div
                  style={{
                    fontSize: 19,
                    color: COLORS.rejected,
                    marginTop: 10,
                    fontWeight: 500,
                    textDecoration: "line-through",
                    textDecorationColor: "rgba(185,28,28,0.45)",
                  }}
                >
                  {b.bad}
                </div>
                <div
                  style={{
                    fontSize: 20,
                    color: COLORS.ink,
                    marginTop: 8,
                    fontWeight: 600,
                  }}
                >
                  → {b.good}
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Row: Animated Editorial SVG Settlement Topology */}
        <div
          style={{
            border: `1px solid ${COLORS.hairlineStrong}`,
            borderRadius: 6,
            backgroundColor: COLORS.paperRaised,
            padding: "22px 20px 18px 20px",
            opacity: interpolate(frame, [1.8 * fps, 2.5 * fps], [0, 1], {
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
              padding: "0 14px 12px 14px",
              borderBottom: `1px solid ${COLORS.hairline}`,
              marginBottom: 14,
            }}
          >
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                letterSpacing: "0.14em",
                color: COLORS.slate,
                textTransform: "uppercase",
              }}
            >
              LIVE SETTLEMENT &amp; PROOF TOPOLOGY
            </span>
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 13,
                color: COLORS.faint,
              }}
            >
              Private salary witnesses never touch on-chain storage
            </span>
          </div>

          <svg
            width={1736}
            height={390}
            viewBox="0 0 1760 390"
            style={{ display: "block", width: "100%", height: "auto" }}
          >
            <defs>
              <linearGradient
                id="beamGrad"
                x1={`${pulseProgress * 120 - 20}%`}
                y1="0%"
                x2={`${pulseProgress * 120 + 15}%`}
                y2="0%"
              >
                <stop offset="0%" stopColor={COLORS.ochre} stopOpacity={0} />
                <stop offset="45%" stopColor={COLORS.ochre} stopOpacity={1} />
                <stop offset="75%" stopColor={COLORS.verified} stopOpacity={1} />
                <stop offset="100%" stopColor={COLORS.verified} stopOpacity={0} />
              </linearGradient>
            </defs>

            {/* Base Hairlines + Animated Ochre/Emerald Pulse */}
            {paths.map((d, i) => (
              <g key={i}>
                <path
                  d={d}
                  fill="none"
                  stroke={COLORS.hairlineStrong}
                  strokeWidth={2}
                />
                <path
                  d={d}
                  fill="none"
                  stroke="url(#beamGrad)"
                  strokeWidth={3.2}
                  strokeLinecap="round"
                />
              </g>
            ))}

            {/* Architecture Nodes */}
            {nodes.map((n, idx) => {
              const s = Math.round((2.4 + idx * 0.35) * fps);
              const e = s + Math.round(0.45 * fps);
              const op = interpolate(frame, [s, e], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: ease,
              });
              const isVerified = n.accent === COLORS.verified;
              return (
                <g key={n.id} opacity={op}>
                  <rect
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={n.h}
                    rx={6}
                    fill={isVerified ? "#F2FBF5" : COLORS.paper}
                    stroke={isVerified ? "rgba(21,128,61,0.38)" : COLORS.hairlineStrong}
                    strokeWidth={1.5}
                  />
                  <text
                    x={n.x + 20}
                    y={n.y + 32}
                    fill={n.accent === COLORS.ink ? COLORS.faint : n.accent}
                    fontFamily={FONTS.mono}
                    fontSize={13}
                    fontWeight={600}
                    letterSpacing="0.1em"
                  >
                    {n.id}
                  </text>
                  <text
                    x={n.x + 20}
                    y={n.y + 68}
                    fill={COLORS.ink}
                    fontFamily={FONTS.sans}
                    fontSize={23}
                    fontWeight={600}
                  >
                    {n.title}
                  </text>
                  <text
                    x={n.x + 20}
                    y={n.y + 102}
                    fill={n.accent}
                    fontFamily={FONTS.mono}
                    fontSize={17}
                    fontWeight={600}
                  >
                    {n.metric}
                  </text>
                  <text
                    x={n.x + 20}
                    y={n.y + 128}
                    fill={COLORS.slate}
                    fontFamily={FONTS.mono}
                    fontSize={13}
                  >
                    {n.sub}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </SceneChrome>
  );
};
