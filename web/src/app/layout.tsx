import type { Metadata } from "next";
import { Inter, Newsreader, JetBrains_Mono } from "next/font/google";
import { Toaster } from "sonner";
import "./globals.css";
import { Navbar } from "@/components/Navbar";
import { TooltipProvider } from "@/components/ui/tooltip";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-display",
  style: ["normal", "italic"],
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "VeilPay — Private Global Payroll, Blend v2 Yield & ZK Proof of Income on Stellar",
  description:
    "Pay remote contractors on Stellar without exposing salaries on a public ledger, earn live Blend Capital v2 yield on idle treasury cash, and let workers prove income to landlords and lenders in one click.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${newsreader.variable} ${jetbrainsMono.variable}`}
    >
      <body className="font-sans antialiased min-h-screen flex flex-col bg-paper text-ink">
        <TooltipProvider delayDuration={180}>
          <Navbar />
          <main className="flex-1">{children}</main>
          <footer className="border-t border-hairline bg-paper py-8 mt-16">
            <div className="max-w-[1160px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-ink-muted">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-mono font-semibold tracking-[0.14em] text-ink">
                  VEILPAY
                </span>
                <span className="text-hairline-strong">·</span>
                <span>
                  Stellar Testnet · Protocol 30 BN254 UltraHonk · OpenZeppelin v0.8.0 · Blend
                  Capital v2
                </span>
              </div>
              <div className="provenance">
                Live Testnet contracts &amp; real BN254 UltraHonk income proofs · live RPC via
                soroban-testnet.stellar.org
              </div>
            </div>
          </footer>
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: "#FFFFFF",
                color: "#111110",
                border: "1px solid #D6D3D1",
                borderRadius: "6px",
                fontFamily: "var(--font-sans)",
                fontSize: "13px",
                boxShadow: "0 4px 14px rgba(17, 17, 16, 0.08)",
              },
            }}
          />
        </TooltipProvider>
      </body>
    </html>
  );
}
