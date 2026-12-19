import type { Metadata } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Navbar } from "@/components/Navbar";

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-sans",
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
    <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-ink-950 text-slate-200">
        <Navbar />
        <main className="flex-1">{children}</main>
        <footer className="border-t border-ink-800 bg-ink-950/90 py-8 mt-16">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-400">
            <div>
              <span className="font-semibold text-slate-200">VeilPay</span> · Live on Stellar
              Testnet (Protocol 30 BN254 UltraHonk · OpenZeppelin v0.8.0 · Blend Capital v2)
            </div>
            <div className="font-mono text-[11px] text-slate-500">
              Zero mocked data · Live RPC reads via soroban-testnet.stellar.org
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
