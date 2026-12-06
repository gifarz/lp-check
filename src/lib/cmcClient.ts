import type { ApiTraceEntry, DexPool, GlobalMarketSnapshot, OhlcvCandle } from '../types/cmc';
import { buildFallbackCandles } from './ilMath';

const STORAGE_KEY = 'lp_reality_cmc_key';

type TraceListener = (traces: ApiTraceEntry[]) => void;

const traceEntries: ApiTraceEntry[] = [];
const traceListeners = new Set<TraceListener>();

function pushTrace(entry: Omit<ApiTraceEntry, 'id' | 'timestamp'>) {
  const full: ApiTraceEntry = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
  };
  traceEntries.unshift(full);
  if (traceEntries.length > 30) traceEntries.pop();
  traceListeners.forEach((fn) => fn([...traceEntries]));
}

export function subscribeApiTraces(listener: TraceListener): () => void {
  traceListeners.add(listener);
  listener([...traceEntries]);
  return () => traceListeners.delete(listener);
}

export function getSavedCmcKey(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveCmcKey(key: string): void {
  try {
    const trimmed = key.trim();
    if (trimmed) {
      localStorage.setItem(STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function cmcGet<T>(
  path: string,
  summary: string
): Promise<{ data: T | null; ok: boolean; mode: 'pro' | 'keyless' | 'fallback'; status: number }> {
  const key = getSavedCmcKey();
  const headers: Record<string, string> = {};
  if (key) headers['X-User-CMC-Key'] = key;

  const start = performance.now();
  try {
    const res = await fetch(`/api/cmc${path}`, { headers });
    const latencyMs = Number(res.headers.get('X-CMC-Latency-Ms')) || Math.round(performance.now() - start);
    const endpoint = res.headers.get('X-CMC-Endpoint') || `https://pro-api.coinmarketcap.com${path}`;
    const mode = (res.headers.get('X-CMC-Mode') as 'pro' | 'keyless') || (key ? 'pro' : 'keyless');
    const cached = res.headers.get('X-CMC-Cached') === 'true';
    const json = await res.json();

    pushTrace({
      endpoint,
      mode,
      status: res.status,
      latencyMs,
      cached,
      summary,
      samplePayload: trimPayload(json),
    });

    if (!res.ok) {
      return { data: null, ok: false, mode, status: res.status };
    }
    return { data: json as T, ok: true, mode, status: res.status };
  } catch (err) {
    pushTrace({
      endpoint: `https://pro-api.coinmarketcap.com${path}`,
      mode: 'fallback',
      status: 0,
      latencyMs: Math.round(performance.now() - start),
      cached: false,
      summary: `${summary} (network fallback)`,
      samplePayload: { error: err instanceof Error ? err.message : 'Network error' },
    });
    return { data: null, ok: false, mode: 'fallback', status: 0 };
  }
}

function trimPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') return payload;
  const obj = payload as Record<string, unknown>;
  if (Array.isArray(obj.data) && obj.data.length > 2) {
    return { ...obj, data: [...obj.data.slice(0, 2), `... +${obj.data.length - 2} more items`] };
  }
  return obj;
}

export async function checkApiHealth(): Promise<{
  hasEnvKey: boolean;
  hasUserKey: boolean;
  mode: 'pro' | 'keyless';
}> {
  const key = getSavedCmcKey();
  const headers: Record<string, string> = {};
  if (key) headers['X-User-CMC-Key'] = key;
  try {
    const res = await fetch('/api/cmc/health', { headers });
    if (res.ok) return await res.json();
  } catch {
    // ignore
  }
  return { hasEnvKey: false, hasUserKey: Boolean(key), mode: key ? 'pro' : 'keyless' };
}

export const FALLBACK_POOLS: DexPool[] = [
  {
    id: 'eth-usdc-uni-v3',
    name: 'WETH / USDC',
    baseSymbol: 'ETH',
    quoteSymbol: 'USDC',
    dexName: 'Uniswap v3',
    networkSlug: 'ethereum',
    networkName: 'Ethereum',
    contractAddress: '0x88e6a0c2ddd26feeb64f039a2c41296fcb3f5640',
    priceUsd: 3418.42,
    priceChange24h: 2.34,
    volume24h: 284_620_000,
    liquidityUsd: 198_450_000,
    feeTierBps: 5,
    estimatedApr: 26.18,
    txns24h: 41_820,
    isLive: false,
  },
  {
    id: 'sol-usdc-raydium',
    name: 'SOL / USDC',
    baseSymbol: 'SOL',
    quoteSymbol: 'USDC',
    dexName: 'Raydium CLMM',
    networkSlug: 'solana',
    networkName: 'Solana',
    contractAddress: '58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2',
    priceUsd: 214.68,
    priceChange24h: 4.17,
    volume24h: 196_340_000,
    liquidityUsd: 74_820_000,
    feeTierBps: 25,
    estimatedApr: 239.42,
    txns24h: 128_940,
    isLive: false,
  },
  {
    id: 'wbtc-eth-uni-v3',
    name: 'WBTC / USDC',
    baseSymbol: 'BTC',
    quoteSymbol: 'USDC',
    dexName: 'Uniswap v3',
    networkSlug: 'ethereum',
    networkName: 'Ethereum',
    contractAddress: '0x99ac8ca7087fa4a2a1fb6357269965a2014abc35',
    priceUsd: 96_840.15,
    priceChange24h: 1.18,
    volume24h: 112_910_000,
    liquidityUsd: 164_200_000,
    feeTierBps: 30,
    estimatedApr: 75.3,
    txns24h: 14_290,
    isLive: false,
  },
  {
    id: 'aero-usdc-base',
    name: 'WETH / USDC',
    baseSymbol: 'ETH',
    quoteSymbol: 'USDC',
    dexName: 'Aerodrome Slipstream',
    networkSlug: 'base',
    networkName: 'Base',
    contractAddress: '0xb2cc224c1c9fee385f8ad6a55b4d94e92359dc59',
    priceUsd: 3417.9,
    priceChange24h: 2.29,
    volume24h: 162_400_000,
    liquidityUsd: 68_120_000,
    feeTierBps: 5,
    estimatedApr: 43.51,
    txns24h: 89_310,
    isLive: false,
  },
  {
    id: 'bnb-usdt-pancake',
    name: 'WBNB / USDT',
    baseSymbol: 'BNB',
    quoteSymbol: 'USDT',
    dexName: 'PancakeSwap v3',
    networkSlug: 'bsc',
    networkName: 'BNB Chain',
    contractAddress: '0x36696169c63e42cd08ce11f5deebbcebae652050',
    priceUsd: 682.34,
    priceChange24h: -0.84,
    volume24h: 94_180_000,
    liquidityUsd: 82_900_000,
    feeTierBps: 5,
    estimatedApr: 20.73,
    txns24h: 53_110,
    isLive: false,
  },
  {
    id: 'arb-usdc-camelot',
    name: 'ARB / USDC',
    baseSymbol: 'ARB',
    quoteSymbol: 'USDC',
    dexName: 'Uniswap v3',
    networkSlug: 'arbitrum',
    networkName: 'Arbitrum',
    contractAddress: '0xc6962004f452be9203591991d15f6b388e09e8d0',
    priceUsd: 1.142,
    priceChange24h: -3.62,
    volume24h: 48_920_000,
    liquidityUsd: 31_400_000,
    feeTierBps: 30,
    estimatedApr: 170.59,
    txns24h: 36_420,
    isLive: false,
  },
];

const NETWORK_DEX_PAIRS: Record<string, { network: string; dex: string }> = {
  ethereum: { network: 'ethereum', dex: 'uniswap-v3' },
  solana: { network: 'solana', dex: 'raydium' },
  base: { network: 'base', dex: 'uniswap-v3' },
  arbitrum: { network: 'arbitrum', dex: 'uniswap-v3' },
  bsc: { network: 'bsc', dex: 'pancakeswap-v3' },
};

export async function fetchTopDexPools(networkSlug?: string): Promise<{
  pools: DexPool[];
  isLive: boolean;
}> {
  const targets =
    !networkSlug || networkSlug === 'all'
      ? [NETWORK_DEX_PAIRS.ethereum, NETWORK_DEX_PAIRS.solana]
      : [NETWORK_DEX_PAIRS[networkSlug] || { network: networkSlug, dex: 'uniswap-v3' }];

  const responses = await Promise.all(
    targets.map(({ network, dex }) => {
      const qs = new URLSearchParams({
        network_slug: network,
        dex_slug: dex,
        limit: targets.length > 1 ? '10' : '18',
        sort: 'volume_24h',
        sort_dir: 'desc',
      });
      return cmcGet<{ data?: unknown[] }>(
        `/v4/dex/spot-pairs/latest?${qs.toString()}`,
        `Fetch ${capitalize(network)} (${formatDexName(dex)}) DEX pools`
      );
    })
  );

  const combinedRaw: unknown[] = [];
  for (const res of responses) {
    if (res.ok && res.data && Array.isArray(res.data.data)) {
      combinedRaw.push(...res.data.data);
    }
  }

  if (combinedRaw.length > 0) {
    const parsed: DexPool[] = [];
    for (const raw of combinedRaw) {
      const item = raw as Record<string, unknown>;
      const quoteArr = Array.isArray(item.quote) ? item.quote : [];
      const usdQuote = (quoteArr[0] || {}) as Record<string, unknown>;
      const liquidity = Number(usdQuote.liquidity ?? 0);
      const volume24h = Number(usdQuote.volume_24h ?? 0);
      const priceUsd = Number(usdQuote.price ?? 0);

      if (priceUsd <= 0 || liquidity <= 1000) continue;

      const baseSymbol = String(item.base_asset_symbol || 'TOKEN').toUpperCase();
      const quoteSymbol = String(item.quote_asset_symbol || 'USDC').toUpperCase();
      const baseUcid = Number(item.base_asset_ucid ?? 0) || undefined;
      const quoteUcid = Number(item.quote_asset_ucid ?? 0) || undefined;
      const feeBps = inferFeeBps(String(item.dex_slug || ''), Number(item.fee ?? 0));
      const estimatedApr = liquidity > 0 ? (volume24h / liquidity) * (feeBps / 10_000) * 365 * 100 : 0;

      parsed.push({
        id: String(item.contract_address || `${baseSymbol}-${quoteSymbol}-${parsed.length}`),
        name: `${baseSymbol} / ${quoteSymbol}`,
        baseSymbol,
        quoteSymbol,
        baseUcid,
        quoteUcid,
        dexName: formatDexName(String(item.dex_slug || 'DEX')),
        networkSlug: String(item.network_slug || 'ethereum'),
        networkName: capitalize(String(item.network_slug || 'ethereum')),
        contractAddress: String(item.contract_address || ''),
        priceUsd,
        priceChange24h: Number(usdQuote.percent_change_price_24h ?? 0),
        volume24h,
        liquidityUsd: liquidity,
        feeTierBps: feeBps,
        estimatedApr: Math.min(999, estimatedApr),
        txns24h: Number(usdQuote.num_transactions_24h ?? 0),
        isLive: true,
      });
    }

    parsed.sort((a, b) => b.volume24h - a.volume24h);
    if (parsed.length >= 3) {
      return { pools: parsed.slice(0, 18), isLive: true };
    }
  }

  const filtered =
    networkSlug && networkSlug !== 'all'
      ? FALLBACK_POOLS.filter((p) => p.networkSlug === networkSlug)
      : FALLBACK_POOLS;

  return {
    pools: filtered.length > 0 ? filtered : FALLBACK_POOLS,
    isLive: false,
  };
}

export async function fetchPoolOhlcv(
  pool: DexPool,
  days: number
): Promise<{ candles: OhlcvCandle[]; source: 'dex-ohlcv' | 'crypto-ohlcv' | 'snapshot' }> {
  // 1. Try CMC DEX v4 historical OHLCV with explicit time_start & time_end
  if (pool.contractAddress) {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - days * 86_400_000);
    const qs = new URLSearchParams({
      contract_address: pool.contractAddress,
      network_slug: pool.networkSlug,
      time_period: 'daily',
      interval: '1d',
      time_start: startDate.toISOString(),
      time_end: endDate.toISOString(),
      count: String(days),
    });
    const dexRes = await cmcGet<{ data?: unknown }>(
      `/v4/dex/pairs/ohlcv/historical?${qs.toString()}`,
      `Fetch DEX OHLCV for ${pool.name} (${days}d)`
    );

    const parsedDex = parseDexOhlcv(dexRes.data);
    if (dexRes.ok && parsedDex.length >= 5) {
      return { candles: parsedDex, source: 'dex-ohlcv' };
    }
  }

  // 2. Fallback to CMC v2 cryptocurrency historical OHLCV (Startup tier)
  const cleanSymbol = normalizeBaseSymbol(pool.baseSymbol);
  const cryptoQs = new URLSearchParams({
    symbol: cleanSymbol,
    time_period: 'daily',
    interval: 'daily',
    count: String(days),
  });
  const cryptoRes = await cmcGet<{ data?: unknown }>(
    `/v2/cryptocurrency/ohlcv/historical?${cryptoQs.toString()}`,
    `Fetch historical OHLCV for ${cleanSymbol} (${days}d)`
  );

  const parsedCrypto = parseCryptoOhlcv(cryptoRes.data, cleanSymbol, pool.volume24h);
  if (cryptoRes.ok && parsedCrypto.length >= 5) {
    return { candles: parsedCrypto, source: 'crypto-ohlcv' };
  }

  return {
    candles: buildFallbackCandles(pool, days),
    source: 'snapshot',
  };
}

export async function fetchGlobalSnapshot(): Promise<GlobalMarketSnapshot> {
  const [globalRes, fgRes] = await Promise.all([
    cmcGet<{ data?: Record<string, unknown> }>(
      '/v1/global-metrics/quotes/latest',
      'Fetch Global DeFi & Market Metrics'
    ),
    cmcGet<{ data?: Record<string, unknown> }>(
      '/v3/fear-and-greed/latest',
      'Fetch CMC Fear & Greed Index'
    ),
  ]);

  let defiVolume24h = 11_420_000_000;
  let defiMarketCap = 128_900_000_000;
  let btcDominance = 56.4;
  let totalMarketCap = 3_180_000_000_000;
  let fearGreedValue = 62;
  let fearGreedLabel = 'Greed';
  let isLive = false;

  if (globalRes.ok && globalRes.data?.data) {
    const d = globalRes.data.data;
    const usd = ((d.quote as Record<string, unknown>)?.USD || {}) as Record<string, unknown>;
    defiVolume24h = Number(d.defi_volume_24h ?? usd.defi_volume_24h ?? defiVolume24h);
    defiMarketCap = Number(d.defi_market_cap ?? usd.defi_market_cap ?? defiMarketCap);
    btcDominance = Number(d.btc_dominance ?? btcDominance);
    totalMarketCap = Number(usd.total_market_cap ?? totalMarketCap);
    isLive = true;
  }

  if (fgRes.ok && fgRes.data?.data) {
    const fg = fgRes.data.data;
    fearGreedValue = Number(fg.value ?? fearGreedValue);
    fearGreedLabel = String(fg.value_classification ?? fearGreedLabel);
    isLive = true;
  }

  return {
    defiVolume24h,
    defiMarketCap,
    btcDominance,
    totalMarketCap,
    fearGreedValue,
    fearGreedLabel,
    isLive,
  };
}

function parseDexOhlcv(payload: unknown): OhlcvCandle[] {
  if (!payload || typeof payload !== 'object') return [];
  const root = (payload as Record<string, unknown>).data;
  const list = Array.isArray(root) ? root : root ? [root] : [];
  const first = (list[0] || {}) as Record<string, unknown>;
  const quotes = Array.isArray(first.quotes) ? first.quotes : [];

  const candles: OhlcvCandle[] = [];
  for (const q of quotes) {
    const row = q as Record<string, unknown>;
    const quoteArr = Array.isArray(row.quote) ? row.quote : [];
    const usd = (quoteArr[0] || (row.quote as Record<string, unknown>)?.USD || {}) as Record<
      string,
      unknown
    >;
    const close = Number(usd.close ?? 0);
    if (close <= 0) continue;
    const ts = String(row.time_close || row.time_open || new Date().toISOString());
    candles.push({
      timestamp: ts,
      date: ts.slice(0, 10),
      open: Number(usd.open ?? close),
      high: Number(usd.high ?? close),
      low: Number(usd.low ?? close),
      close,
      volume: Number(usd.volume ?? 0),
    });
  }
  return candles;
}

function parseCryptoOhlcv(payload: unknown, symbol: string, fallbackVol: number): OhlcvCandle[] {
  if (!payload || typeof payload !== 'object') return [];
  const data = (payload as Record<string, unknown>).data as Record<string, unknown> | undefined;
  if (!data) return [];
  const entry = Array.isArray(data[symbol]) ? data[symbol][0] : data[symbol] || Object.values(data)[0];
  const quotes = Array.isArray((entry as Record<string, unknown>)?.quotes)
    ? ((entry as Record<string, unknown>).quotes as unknown[])
    : [];

  const candles: OhlcvCandle[] = [];
  for (const q of quotes) {
    const row = q as Record<string, unknown>;
    const usd = ((row.quote as Record<string, unknown>)?.USD || {}) as Record<string, unknown>;
    const close = Number(usd.close ?? 0);
    if (close <= 0) continue;
    const ts = String(row.time_close || row.time_open || new Date().toISOString());
    candles.push({
      timestamp: ts,
      date: ts.slice(0, 10),
      open: Number(usd.open ?? close),
      high: Number(usd.high ?? close),
      low: Number(usd.low ?? close),
      close,
      volume: Number(usd.volume ?? fallbackVol),
    });
  }
  return candles;
}

function normalizeBaseSymbol(sym: string): string {
  const s = sym.toUpperCase();
  if (s === 'WETH') return 'ETH';
  if (s === 'WBTC') return 'BTC';
  if (s === 'WBNB') return 'BNB';
  if (s === 'WSOL') return 'SOL';
  return s;
}

function inferFeeBps(dexSlug: string, rawFee: number): number {
  if (rawFee > 0 && rawFee < 1) return Math.round(rawFee * 10_000);
  if (rawFee >= 1 && rawFee <= 100) return Math.round(rawFee);
  if (dexSlug.includes('uniswap-v3') || dexSlug.includes('aerodrome')) return 5;
  if (dexSlug.includes('raydium') || dexSlug.includes('pancake')) return 25;
  return 30;
}

function formatDexName(slug: string): string {
  return slug
    .split('-')
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ''))
    .join(' ');
}

function capitalize(str: string): string {
  return str ? str[0].toUpperCase() + str.slice(1) : str;
}
