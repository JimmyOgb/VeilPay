import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadNewsreader } from "@remotion/google-fonts/Newsreader";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700"],
  subsets: ["latin"],
});

const newsreader = loadNewsreader("normal", {
  weights: ["400", "500"],
  subsets: ["latin"],
});

const jetbrains = loadJetBrainsMono("normal", {
  weights: ["400", "500", "600"],
  subsets: ["latin"],
});

export const FONTS = {
  sans: inter.fontFamily,
  display: newsreader.fontFamily,
  mono: jetbrains.fontFamily,
} as const;

/**
 * VeilPay Editorial Instrument Palette (strictly restrained, zero neon slop)
 */
export const COLORS = {
  paper: "#FAFAF8",
  paperRaised: "#FFFFFF",
  paperSunk: "#F3F2EE",
  ink: "#111110",
  inkSoft: "#292524",
  slate: "#57534E",
  faint: "#78716C",
  hairline: "#E7E5E4",
  hairlineStrong: "#D6D3D1",
  verified: "#15803D",
  verifiedTint: "#DCFCE7",
  rejected: "#B91C1C",
  rejectedTint: "#FEE2E2",
  ochre: "#B45309",
  ochreTint: "#FEF3C7",
} as const;
