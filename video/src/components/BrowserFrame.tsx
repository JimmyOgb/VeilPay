import React from "react";
import { Img, staticFile } from "remotion";
import { COLORS, FONTS } from "../theme";

interface BrowserFrameProps {
  url: string;
  captureFile: string;
  badgeText?: string;
  badgeVariant?: "verified" | "rejected" | "ochre";
  scale?: number;
  translateY?: number;
  width?: number;
  height?: number;
}

/**
 * Clean 1px hairline editorial browser frame compositing live 1920x1080 Playwright captures.
 */
export const BrowserFrame: React.FC<BrowserFrameProps> = ({
  url,
  captureFile,
  badgeText,
  badgeVariant = "verified",
  scale = 1,
  translateY = 0,
  width = 1140,
  height = 680,
}) => {
  const badgeColors =
    badgeVariant === "rejected"
      ? { bg: COLORS.rejectedTint, fg: COLORS.rejected, bd: "rgba(185,28,28,0.28)" }
      : badgeVariant === "ochre"
        ? { bg: COLORS.ochreTint, fg: COLORS.ochre, bd: "rgba(180,83,9,0.28)" }
        : { bg: COLORS.verifiedTint, fg: COLORS.verified, bd: "rgba(21,128,61,0.28)" };

  return (
    <div
      style={{
        width,
        height,
        borderRadius: 8,
        border: `1px solid ${COLORS.hairlineStrong}`,
        backgroundColor: COLORS.paperRaised,
        boxShadow: "0 18px 44px rgba(17, 17, 16, 0.08)",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
    >
      {/* Hairline Address Bar */}
      <div
        style={{
          height: 42,
          borderBottom: `1px solid ${COLORS.hairline}`,
          backgroundColor: COLORS.paperSunk,
          padding: "0 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
          <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: "#D6D3D1" }} />
          <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: "#D6D3D1" }} />
          <span style={{ width: 9, height: 9, borderRadius: "50%", backgroundColor: "#D6D3D1" }} />
        </div>
        <div
          style={{
            fontFamily: FONTS.mono,
            fontSize: 13,
            color: COLORS.slate,
            backgroundColor: COLORS.paperRaised,
            border: `1px solid ${COLORS.hairline}`,
            borderRadius: 4,
            padding: "3px 14px",
          }}
        >
          {url}
        </div>
        <div>
          {badgeText ? (
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: 11,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: badgeColors.fg,
                backgroundColor: badgeColors.bg,
                border: `1px solid ${badgeColors.bd}`,
                borderRadius: 3,
                padding: "3px 8px",
              }}
            >
              {badgeText}
            </span>
          ) : (
            <span style={{ width: 48, display: "inline-block" }} />
          )}
        </div>
      </div>

      {/* Captured Viewport */}
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          position: "relative",
          backgroundColor: COLORS.paper,
        }}
      >
        <Img
          src={staticFile(`captures/${captureFile}`)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "top center",
            scale: String(scale),
            translate: `0px ${translateY}px`,
          }}
        />
      </div>
    </div>
  );
};
