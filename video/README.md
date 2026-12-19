# VeilPay — Remotion Explainer Video (`video/`)

Standalone 120-second (`7,200` frames @ `60fps`), `1920x1080` editorial motion-graphics explainer built with Remotion 4 and grounded in live Stellar Testnet artifacts (`deployments/testnet.json`, `evidence/phase1-testnet-e2e.json`, `evidence/phase3-audit-live-tx.json`, `evidence/phase4-audit-closure.json`) plus `1920x1080` captures of the live production app (`https://veilpay-dusky.vercel.app`).

## Commands

```bash
cd video
npm install
npm run typecheck
npm run studio   # Open interactive Remotion Studio preview
npm run render   # Render out/veilpay-explainer.mp4 (gitignored)
```
