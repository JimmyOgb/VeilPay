export function UnitScaleBanner() {
  return (
    <div className="rounded-md border border-hairline bg-paper-sunk px-4 py-3 text-xs text-ink-muted leading-relaxed">
      <span className="font-mono font-semibold text-ink">Asset &amp; Unit Scale:</span>{" "}
      <span className="font-mono text-ink">TreasuryVault</span> &amp; Blend v2 use Native XLM SAC
      (7 decimals; <span className="font-mono text-ink">500.0000 XLM = 5,000,000,000 stroops</span>
      ). Confidential transfers (<span className="font-mono text-ink">2,400 / 2,400 / 2,600</span>
      ), <span className="font-mono text-ink">PayrollPolicy</span> cap (
      <span className="font-mono text-ink">10,000</span>), and{" "}
      <span className="font-mono text-ink">IncomeVerifier</span> threshold (
      <span className="font-mono text-ink">6,000</span>) operate in raw integer payroll units (1
      unit = $1 USD-eq in this demo).
    </div>
  );
}
