<div align="center">

<img src="./public/favicon.svg" alt="LP Reality Check Logo" width="76" height="76" />

# LP Reality Check

**Did your DEX LP fees actually beat Impermanent Loss and HODL?**  
*An interactive Uniswap v2/v3 & Raydium liquidity pool simulator powered by 6 live CoinMarketCap API endpoints.*

[![Live App](https://img.shields.io/badge/Live_App-lp--reality--check.pages.dev-1B56B8?style=for-the-badge&logo=cloudflarepages&logoColor=white)](https://lp-reality-check.pages.dev)
[![Hackathon](https://img.shields.io/badge/Build_with_CMC-Round_2_%7C_Markets_%26_Trading-0D9488?style=for-the-badge)](https://coinmarketcap.com/api/resources/api-hackathon-2026-11/)
[![React](https://img.shields.io/badge/React_19-TypeScript-0B1320?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare_Pages-Functions-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://pages.cloudflare.com)

<p>
  <a href="https://lp-reality-check.pages.dev"><strong>Explore Live App ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://lp-reality-check.pages.dev/?sim=1&chain=ethereum&deposit=10000&days=90&mode=concentrated&lower=-20&upper=25"><strong>1-Click Judge Replay (90D ETH/USDC)</strong></a>
  &nbsp;·&nbsp;
  <a href="./public/sample-cmc-evidence.json"><strong>Sample CMC API Evidence</strong></a>
  &nbsp;·&nbsp;
  <a href="#quick-start"><strong>Quick Start</strong></a>
</p>

</div>

---

<p align="center">
  <img src="./docs/screenshots/hero-dark.png" alt="LP Reality Check 3D Architectural Liquidity Stage" width="100%" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="./docs/screenshots/workbench-dark.png" alt="LP Reality Check Simulator Workbench & SVG Equity Curve" width="100%" />
      <p align="center"><sub><strong>Interactive Workbench:</strong> Uniswap v2/v3 math, Regime Range Advisor, SVG equity curve &amp; CSV export</sub></p>
    </td>
    <td width="50%">
      <img src="./docs/screenshots/api-inspector.png" alt="CoinMarketCap Live API Proof Inspector Drawer" width="100%" />
      <p align="center"><sub><strong>Live API Proof Inspector:</strong> Real server-proxied endpoints, <code>credit_count</code>, JSON &amp; copyable <code>curl</code></sub></p>
    </td>
  </tr>
</table>

---

## Why LP Reality Check?

DeFi liquidity pools advertise eye-catching **`50% – 250% APR`** headlines, yet LPs rarely know whether trading fees actually offset **Impermanent Loss** compared to simply holding **50/50 HODL** once spot volatility hits.

**LP Reality Check** gives DeFi traders and LPs an instant, verifiable answer before deploying capital:

| Capability | What You Get |
|---|---|
| **Live Multi-Chain DEX Discovery** | Top pools across **Ethereum, Solana, Base, Arbitrum, and BNB Chain** with real CoinMarketCap `ucid` coin logos, TVL, 24h volume, and estimated fee APR. |
| **Custom Pool Contract Lookup** | Paste **any `0x` EVM or Solana DEX pair contract** to query live on-chain pool quotes via `/v4/dex/pairs/quotes/latest`. |
| **Exact v2 & v3 AMM Math** | Toggle **Full Range (Uniswap v2)** vs. **Concentrated Liquidity (Uniswap v3 `[Pa, Pb]` bounds)** with capital efficiency multipliers, out-of-range fee shutoff, and auto-compounding. |
| **CMC Regime Range Advisor** | Cross-endpoint synthesis combining **CMC Fear & Greed**, **real 30D/90D spot drift**, and **pool Volume/TVL** into a 1-click suggested v3 range width. |
| **Verifiable API Provenance** | Built-in **Live API Proof Inspector** showing every server-proxied request, HTTP status, latency, `status.credit_count`, CMC timestamp, raw JSON, and redacted `curl` commands. |
| **Shareable & Portable** | 1-click scenario presets, deep-link replay URLs (`?sim=1&chain=...`), Light & Dark mode, and daily CSV ledger export. |

---

## Architecture & Data Flow

All CoinMarketCap API calls run through a **server-side proxy** (`functions/api/cmc/[[path]].ts` on Cloudflare Pages, `vite.config.ts` locally) reading `CMC_API_KEY` exclusively from server environment secrets — **zero API keys ever touch the browser**.

```mermaid
flowchart LR
    UI["React 19 + 3D Canvas Stage<br/>& Simulator Workbench"] -->|"/api/cmc/*"| Proxy["Cloudflare Pages Function<br/>(45s Edge Cache + .env Secret)"]
    Proxy --> DEX["CMC DEX v4<br/>spot-pairs &amp; pairs/quotes"]
    Proxy --> Quotes["CMC Crypto v2<br/>24h/7d/30d/60d/90d Returns"]
    Proxy --> Macro["CMC Global &amp; Sentiment<br/>DeFi Volume &amp; Fear/Greed"]
    DEX & Quotes & Macro --> Engine["AMM v2/v3 IL Math Engine<br/>+ Regime Range Advisor"]
    Engine --> Charts["Verdict, SVG Equity Curve,<br/>CSV Export &amp; Live API Inspector"]
```

---

## CoinMarketCap API Endpoints Used

| Endpoint | Role in LP Reality Check | Auth Mode |
|---|---|---|
| `GET /v4/dex/spot-pairs/latest` | Live DEX pool discovery, 24h volume, TVL, `base_asset_ucid` / `quote_asset_ucid` coin logos, and fee APR | Server `.env` Pro |
| `GET /v4/dex/pairs/quotes/latest` | On-demand live lookup for any custom `0x` EVM or Solana DEX pool contract | Server `.env` Pro |
| `GET /v2/cryptocurrency/quotes/latest` | Real `24h / 7d / 30d / 60d / 90d` return checkpoints anchoring entry/exit spot & Impermanent Loss math | Server `.env` Pro |
| `GET /v4/dex/pairs/ohlcv/historical` | Historical DEX pair OHLCV candles (with automatic multi-window checkpoint fallback) | Server `.env` Pro |
| `GET /v1/global-metrics/quotes/latest` | Live global 24h DeFi volume and DeFi sector market cap on the Hero stage | Pro / Keyless |
| `GET /v3/fear-and-greed/latest` | Live Fear & Greed regime powering both Hero metrics and the Workbench Regime Range Advisor | Pro / Keyless |

<details>
<summary><strong>Evidence of Real CoinMarketCap API Calls (Code + Sample Response + <code>curl</code>)</strong></summary>

#### Server Proxy (`functions/api/cmc/[[path]].ts`)
```ts
const upstream = await fetch(`https://pro-api.coinmarketcap.com${cleanPath}`, {
  headers: {
    Accept: 'application/json',
    'X-CMC_PRO_API_KEY': env.CMC_API_KEY,
  },
  cf: { cacheTtl: 45, cacheEverything: true },
});
```

#### Reproducible `curl` Command (also 1-click copyable inside the in-app Live API Proof drawer)
```bash
curl -sH "X-CMC_PRO_API_KEY: $CMC_API_KEY" -H "Accept: application/json" \
  "https://pro-api.coinmarketcap.com/v4/dex/spot-pairs/latest?network_slug=ethereum&dex_slug=uniswap-v3&limit=10&sort=volume_24h&sort_dir=desc"
```

#### Sample Live Response (full archive in [`public/sample-cmc-evidence.json`](./public/sample-cmc-evidence.json))
```json
{
  "status": {
    "timestamp": "2026-12-07T11:14:22.104Z",
    "error_code": "0",
    "credit_count": 1
  },
  "data": [
    {
      "contract_address": "0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640",
      "base_asset_symbol": "USDC",
      "base_asset_ucid": 3408,
      "quote_asset_symbol": "WETH",
      "quote_asset_ucid": 2396,
      "dex_slug": "uniswap-v3",
      "network_slug": "ethereum",
      "quote": [{ "price": 1.0, "volume_24h": 284620000, "liquidity": 53940000 }]
    }
  ]
}
```

</details>

---

## Project Structure

```text
├── functions/api/cmc/[[path]].ts   # Cloudflare Pages Function proxy (reads CMC_API_KEY secret)
├── public/
│   ├── favicon.svg                 # Branded SVG mark
│   └── sample-cmc-evidence.json    # Committed live CoinMarketCap JSON response evidence
├── src/
│   ├── components/
│   │   ├── ArchitecturalSceneCanvas.tsx  # 60fps 3D HTML5 Canvas liquidity vault (Light & Dark)
│   │   ├── ForegroundMonoliths.tsx       # Split foreground cutout sandwich behind "LIQUID"
│   │   ├── SimulatorWorkbench.tsx        # Full LP replay workbench, Regime Advisor & contract lookup
│   │   ├── EquityCurveChart.tsx          # Interactive SVG equity curve with out-of-range shading
│   │   ├── ApiInspectorDrawer.tsx        # Read-only live API trace, credit count & curl copy
│   │   └── TokenPairIcons.tsx            # Official CoinMarketCap 64×64 coin logos via ucid
│   ├── lib/
│   │   ├── cmcClient.ts            # Typed CMC client, trace store & contract lookup
│   │   ├── ilMath.ts               # Exact Uniswap v2 & v3 IL math + CMC checkpoint anchoring
│   │   └── forgeMotion.ts          # Web Animations API choreography & 55-keyframe settle curve
│   └── styles/forge-motion.css     # Responsive unit system, Light/Dark tokens & animations
└── vite.config.ts                  # Local dev /api/cmc/* proxy middleware
```

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure your CoinMarketCap API key locally
cp .env.example .env.local
# Edit .env.local and set: CMC_API_KEY=your_cmc_api_key

# 3. Run locally
npm run dev
```

### Deploy to Cloudflare Pages
```bash
npm run build
npx wrangler pages secret put CMC_API_KEY --project-name=lp-reality-check
npx wrangler pages deploy dist --project-name=lp-reality-check --branch=main
```

---

## CoinMarketCap API Engineering Feedback

> **What the API made possible:** Combining on-chain DEX pool metrics (`/v4/dex/spot-pairs/latest`, `/v4/dex/pairs/quotes/latest`), multi-window spot returns (`/v2/cryptocurrency/quotes/latest`), global DeFi metrics (`/v1/global-metrics/quotes/latest`), Fear & Greed (`/v3/fear-and-greed/latest`), and official `ucid` coin logos under one unified API allowed us to build a complete DeFi LP simulator and Regime Range Advisor with zero third-party data stitching.

> **Concrete friction points encountered (reproducible):**
> 1. **`/v4/dex/spot-pairs/latest` requires `dex_slug`:** Querying with `network_slug` alone returns HTTP `400` (`"Please provide either a dex id or dex slug."`). Allowing `network_slug` alone to return top pairs across all DEXs on a chain would make multi-DEX discovery much smoother.
> 2. **Inverted stablecoin-base DEX pairs:** Pairs like `USDC / WETH` report `base_asset_symbol: "USDC"` (`price: 1.0`). We added client-side stablecoin detection so historical return anchoring always tracks the volatile leg (`WETH`).
> 3. **Historical OHLCV plan gating:** `/v4/dex/pairs/ohlcv/historical` returned intermittent `500` responses on select contracts and `/v2/cryptocurrency/ohlcv/historical` returns `403` (`error_code: 1006`) on lower tiers. Anchoring to real `24h / 7d / 30d / 60d / 90d` returns from `/v2/cryptocurrency/quotes/latest` solved this cleanly while keeping full provenance visible in the UI.

---

<div align="center">
  <sub>Built for <strong>Build with CMC: API Hackathon (Round 2)</strong> · <code>#BuildwithCMC</code></sub>
</div>
