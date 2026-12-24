export function HonestLimitationsCard() {
  const items = [
    {
      title: "Non-ZK UltraHonk flavor & public addresses",
      body: "Amount confidentiality relies on Grumpkin Pedersen commitments and circuit design; sender and recipient addresses remain public on-chain.",
    },
    {
      title: "Fixed N = 3 proof window",
      body: "income_threshold.nr proves 3 pay periods (Periods 1–3) out of the 4 anchored on-chain receipts.",
    },
    {
      title: "Testnet asset, Blend v2 yield & treasury exits",
      body: "Runs on Native XLM SAC (7 decimals) so anyone can reproduce with Friendbot; live Blend v2 accrued yield reflects Testnet borrow utilization. Admin withdraw_float/withdraw_yield exits are scoped for Mainnet v2.",
    },
    {
      title: "Verifier boundary & Withdraw VK lock",
      body: "Live Testnet contracts & real BN254 UltraHonk income proofs: IncomeVerifier v2 runs zero-bypass BN254 verification with employer KYB registry, anti-wash checks, and receipt recency. On Testnet, supporting OzVerifier currently bypasses Transfer proofs pending OpenZeppelin v0.8.0's client prover SDK, while Withdraw is locked with a registered VK to prevent empty-proof drains.",
    },
    {
      title: "Interactive sandbox funding & blinding delivery",
      body: "Interactive sandbox transfers fund via a public deposit immediately beforehand and do not yet deliver encrypted blinding factors out-of-band to recipients.",
    },
    {
      title: "Permissionless IncomeVerifier v2 & Mainnet auth split",
      body: "IncomeVerifier v2's verify_income_proof is currently permissionless to keep /proof zero-wallet verifiable; Mainnet v2 splits read-only verification from an employee.require_auth()-gated attestation publish call.",
    },
  ];

  return (
    <section
      aria-labelledby="honest-limitations-heading"
      className="rounded-md border border-hairline bg-paper-raised p-5 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline pb-2.5">
        <div>
          <div className="eyebrow">Disclosure · Testnet Boundaries</div>
          <h2
            id="honest-limitations-heading"
            className="text-sm font-semibold text-ink mt-0.5"
          >
            Honest Limitations &amp; Scope
          </h2>
        </div>
        <span className="provenance">zero-bypass IncomeVerifier · Stellar Testnet</span>
      </div>

      <ul className="grid sm:grid-cols-2 gap-3 text-xs text-ink-muted leading-relaxed">
        {items.map((item, idx) => (
          <li
            key={item.title}
            className="rounded-sm border border-hairline bg-paper p-3 space-y-1"
          >
            <div className="font-medium text-ink">
              <span className="font-mono text-[11px] text-ink-faint mr-1.5 tnum">
                0{idx + 1}
              </span>
              {item.title}
            </div>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
