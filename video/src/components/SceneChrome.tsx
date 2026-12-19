import React from "react";
import { COLORS, FONTS } from "../theme";

interface SceneChromeProps {
  index: string;
  sectionLabel: string;
  provenance: string;
  children: React.ReactNode;
}

/**
 * Consistent 1920x1080 editorial instrument frame:
 * Warm paper ground, top hairline header bar with section index, and bottom provenance rail.
 */
export const SceneChrome: React.FC<SceneChromeProps> = ({
  index,
  sectionLabel,
  provenance,
  children,
}) => {
  return (
    <div
      style={{
        width: 1920,
        height: 1080,
        backgroundColor: COLORS.paper,
        color: COLORS.ink,
        fontFamily: FONTS.sans,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "40px 72px 36px 72px",
        boxSizing: "border-box",
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Top Editorial Bar */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${COLORS.hairline}`,
          paddingBottom: 16,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 16,
              fontWeight: 600,
              letterSpacing: "0.2em",
              color: COLORS.ink,
            }}
          >
            VEILPAY
          </span>
          <span style={{ color: COLORS.hairlineStrong }}>|</span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 14,
              letterSpacing: "0.14em",
              textTransform: "uppercase",
              color: COLORS.slate,
            }}
          >
            {index} · {sectionLabel}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            border: `1px solid ${COLORS.hairline}`,
            backgroundColor: COLORS.paperRaised,
            borderRadius: 4,
            padding: "6px 14px",
            fontFamily: FONTS.mono,
            fontSize: 13,
            color: COLORS.slate,
          }}
        >
          <span
            style={{
              width: 8,
              height: 8,
              borderRadius: "50%",
              backgroundColor: COLORS.verified,
              display: "inline-block",
            }}
          />
          <span>STELLAR TESTNET · PROTOCOL 30 BN254</span>
        </div>
      </div>

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          minHeight: 0,
          padding: "24px 0",
        }}
      >
        {children}
      </div>

      {/* Bottom Provenance Rail */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: `1px solid ${COLORS.hairline}`,
          paddingTop: 14,
          fontFamily: FONTS.mono,
          fontSize: 13,
          color: COLORS.faint,
        }}
      >
        <span>{provenance}</span>
        <span>veilpay-dusky.vercel.app · ZERO MOCKS · LIVE RPC</span>
      </div>
    </div>
  );
};
