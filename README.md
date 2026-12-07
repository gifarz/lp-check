# LP Reality Check

**Impermanent Loss vs. HODL Simulator powered by the CoinMarketCap DEX & Pro API**  
*Built for Build with CMC: API Hackathon (Round 2) — Markets & Trading Tools Track*

- **Live Production App:** https://lp-reality-check.pages.dev
- **Direct Judge Demo Link (Pre-configured 90D ETH/USDC v3 Replay):** https://lp-reality-check.pages.dev/?sim=1&chain=ethereum&deposit=10000&days=90&mode=concentrated&lower=-20&upper=25
- **Committed Live API Evidence:** [`public/sample-cmc-evidence.json`](./public/sample-cmc-evidence.json)

---

## The Problem It Solves
DeFi Liquidity Providers see headline `50% – 250% APR` numbers on DEX pools, yet almost never know whether collected trading fees actually beat **Impermanent Loss** and simply holding **50/50 HODL**.

**LP Reality Check** replays live decentralized pools across Ethereum, Solana, Base, Arbitrum, and BNB Chain — or **any custom `0x` EVM / Solana DEX pool contract** — supporting both **Uniswap v2 (Full Range)** and **Uniswap v3 (Concentrated `[Pa, Pb]` bounds)**. It synthesizes **6 CoinMarketCap API endpoints** into:
1. An instant **LP vs. 50/50 HODL Verdict** with interactive SVG Equity Curve & out-of-range day shading.
2. A cross-endpoint **CMC Regime Range Advisor** combining **Fear & Greed**, **30D/90D spot drift**, and **pool Volume/TVL** into a 1-click suggested v3 range.
3. A **Live CoinMarketCap API Inspector** with `status.credit_count`, timestamps, expandable JSON payloads, and 1-click redacted `curl` proofs.
4. **Shareable deep-link URLs** and **CSV daily ledger export**.

---

## CoinMarketCap API Endpoints Used

| Endpoint | Purpose | Mode |
|---|---|---|
| `GET /v4/dex/spot-pairs/latest` | Live top DEX liquidity pools, 24h volume, TVL, `base_asset_ucid`/`quote_asset_ucid` coin logos, and fee APR | Server `.env` Pro |
| `GET /v4/dex/pairs/quotes/latest` | On-demand lookup for any custom `0x` EVM or Solana DEX pool contract address | Server `.env` Pro |
| `GET /v2/cryptocurrency/quotes/latest` | Real `24h / 7d / 30d / 60d / 90d` return checkpoints anchoring entry/exit spot & Impermanent Loss math | Server `.env` Pro |
| `GET /v4/dex/pairs/ohlcv/historical` | Historical daily OHLCV candles for DEX spot pairs (when available on plan/pair) | Server `.env` Pro |
| `GET /v1/global-metrics/quotes/latest` | Global 24h DeFi volume and DeFi sector market cap on Hero Stage | Pro / Keyless |
| `GET /v3/fear-and-greed/latest` | Live CMC Fear & Greed market regime feeding both the Hero Stage and Workbench Regime Range Advisor | Pro / Keyless |

All CoinMarketCap calls are routed through a server-side proxy ([`functions/api/cmc/[[path]].ts`](./functions/api/cmc/[[path]].ts) on Cloudflare Pages, [`vite.config.ts`](./vite.config.ts) locally) reading `CMC_API_KEY` exclusively from server environment secrets — zero API keys in browser storage or client bundles.

---

## Evidence of Real CoinMarketCap API Calls

### Server Proxy Snippet (`functions/api/cmc/[[path]].ts`)
```ts
const upstream = await fetch(`https://pro-api.coinmarketcap.com${cleanPath}`, {
  headers: {
    Accept: 'application/json',
    'X-CMC_PRO_API_KEY': env.CMC_API_KEY,
  },
  cf: { cacheTtl: 45, cacheEverything: true },
});
```

### Reproducible `curl` Verification (also copyable inside the in-app Live API Inspector)
```bash
curl -sH "X-CMC_PRO_API_KEY: $CMC_API_KEY" -H "Accept: application/json" \
  "https://pro-api.coinmarketcap.com/v4/dex/spot-pairs/latest?network_slug=ethereum&dex_slug=uniswap-v3&limit=10&sort=volume_24h&sort_dir=desc"
```

See [`public/sample-cmc-evidence.json`](./public/sample-cmc-evidence.json) for full recorded JSON responses with `status.timestamp` and `status.credit_count`.

---

## Quick Start
```bash
npm install
cp .env.example .env.local
# Set CMC_API_KEY=your_key_here inside .env.local
npm run dev
```

For Cloudflare Pages production deployment:
```bash
npm run build
npx wrangler pages secret put CMC_API_KEY --project-name=lp-reality-check
npx wrangler pages deploy dist --project-name=lp-reality-check --branch=main
```

---

## CoinMarketCap API Feedback Note
- **What the API made possible:** Having on-chain DEX pool discovery (`/v4/dex/spot-pairs/latest` + `/v4/dex/pairs/quotes/latest`), multi-window spot returns (`/v2/cryptocurrency/quotes/latest`), global DeFi metrics (`/v1/global-metrics/quotes/latest`), Fear & Greed (`/v3/fear-and-greed/latest`), and official 64×64 coin icon IDs (`ucid`) under a single unified API enabled an end-to-end DeFi LP simulator + Regime Range Advisor without stitching together multiple vendors.
- **Concrete friction points encountered (reproducible):**
  1. `/v4/dex/spot-pairs/latest` returns HTTP `400` (`"Please provide either a dex id or dex slug."`) when querying with `network_slug` alone — requiring callers to pass explicit `(network_slug, dex_slug)` pairs (e.g., `ethereum` + `uniswap-v3`, `solana` + `raydium`). Allowing `network_slug` alone to return top pairs across all DEXs on that chain would make multi-DEX discovery much cleaner.
  2. Inverted stablecoin-base DEX pairs (e.g., `USDC / WETH` where `USDC` is `base_asset_symbol` at `$1.00`) require client-side detection to chart the volatile leg (`WETH`) rather than the `$1.00` base token.
  3. `/v4/dex/pairs/ohlcv/historical` returned intermittent HTTP `500` on certain pool contracts and `/v2/cryptocurrency/ohlcv/historical` returns `403` (`error_code: 1006`) on lower-tier keys; we solved this gracefully by anchoring simulations to real `24h / 7d / 30d / 60d / 90d` return checkpoints from `/v2/cryptocurrency/quotes/latest` while surfacing full endpoint provenance in our in-app API Inspector.
