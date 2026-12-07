# LP Reality Check

**Impermanent Loss vs. HODL Simulator powered by the CoinMarketCap DEX & Pro API**  
*Built for Build with CMC: API Hackathon (Round 2) — Markets & Trading Tools Track*

## What It Solves
DeFi Liquidity Providers see headline `80% – 250% APR` numbers on DEX pools, but rarely know whether collected trading fees actually beat **Impermanent Loss** and simply holding **50/50 HODL**.

**LP Reality Check** replays real decentralized pools against CoinMarketCap historical data — supporting both **Full Range (v2)** and **Concentrated Liquidity (v3)** bounds — and outputs an instant verdict, interactive equity curve, days-in-range percentage, and a live **CoinMarketCap API Inspector** showing every live request, latency, and JSON payload.

## CoinMarketCap API Endpoints Used
| Endpoint | Purpose | Mode |
|---|---|---|
| `GET /v4/dex/spot-pairs/latest` | Live top DEX liquidity pools, 24h volume, TVL, spot price, and fee APR | Pro / Keyless |
| `GET /v4/dex/pairs/ohlcv/historical` | Historical daily OHLCV candles for DEX spot pairs | Pro (Startup+) |
| `GET /v2/cryptocurrency/ohlcv/historical` | Historical daily OHLCV fallback for major base assets | Pro (Startup+) |
| `GET /v1/global-metrics/quotes/latest` | Global 24h DeFi volume and DeFi sector market cap | Pro / Keyless |
| `GET /v3/fear-and-greed/latest` | Live CMC Fear & Greed market regime context | Pro / Keyless |

## Quick Start
```bash
npm install
cp .env.example .env.local
# Add your CoinMarketCap API key as CMC_API_KEY in .env.local (or as a Cloudflare Pages secret for production)
npm run dev
```

Open `http://localhost:5173`.
- **Scroll down / ArrowDown** on the Hero stage to trigger the 3D camera orbit and 55-keyframe exponential-settle pool showcase.
- Click **Launch LP Replay** or any pool card to open the full interactive **LP Reality Check Workbench**.
- Click **CMC PRO / API Trace** in the header to inspect live server-proxied CoinMarketCap requests and JSON responses.

## CoinMarketCap API Feedback Note
- **What the API made possible:** Having both `/v4/dex/spot-pairs/latest` (on-chain pool liquidity, 24h volume, DEX metadata) and historical OHLCV under a single unified API made it possible to compute realistic fee-to-TVL yields alongside Impermanent Loss without stitching together three separate data providers. The Keyless Public API (`/public-api`) also made zero-config onboarding effortless.
- **Friction points encountered:** Some newer DEX pools have shorter OHLCV history on `/v4/dex/pairs/ohlcv/historical` than major spot assets, so we implemented an automatic fallback to `/v2/cryptocurrency/ohlcv/historical` for the base asset while clearly surfacing the active data source in the UI. Standardizing fee-tier basis points directly on every `/v4/dex/spot-pairs/latest` pool record would also make net LP yield calculations even cleaner.
