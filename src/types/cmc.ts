export interface DexPool {
  id: string;
  name: string;
  baseSymbol: string;
  quoteSymbol: string;
  baseUcid?: number;
  quoteUcid?: number;
  dexName: string;
  networkSlug: string;
  networkName: string;
  contractAddress: string;
  priceUsd: number;
  priceChange24h: number;
  volume24h: number;
  liquidityUsd: number;
  feeTierBps: number;
  estimatedApr: number;
  txns24h: number;
  isLive: boolean;
}

export interface OhlcvCandle {
  timestamp: string;
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type OhlcvSource = 'dex-ohlcv' | 'crypto-ohlcv' | 'cmc-checkpoints' | 'snapshot';

export interface AssetQuoteCheckpoints {
  symbol: string;
  price: number;
  pct24h: number;
  pct7d: number;
  pct30d: number;
  pct60d: number;
  pct90d: number;
  isLive: boolean;
}

export interface ApiTraceEntry {
  id: string;
  timestamp: string;
  endpoint: string;
  mode: 'pro' | 'keyless' | 'fallback';
  status: number;
  latencyMs: number;
  cached: boolean;
  creditCount?: number;
  cmcTimestamp?: string;
  summary: string;
  samplePayload: unknown;
}

export interface GlobalMarketSnapshot {
  defiVolume24h: number;
  defiMarketCap: number;
  btcDominance: number;
  totalMarketCap: number;
  fearGreedValue: number;
  fearGreedLabel: string;
  isLive: boolean;
}

export type RangeMode = 'full' | 'concentrated';

export interface SimulationParams {
  depositUsd: number;
  days: number;
  feeTierBps: number;
  rangeMode: RangeMode;
  lowerPct: number;
  upperPct: number;
  compoundFees: boolean;
}

export interface SimulationDayPoint {
  date: string;
  price: number;
  priceRatio: number;
  lpNoFeeValue: number;
  lpWithFeesValue: number;
  hodl5050Value: number;
  hodl100BaseValue: number;
  cumulativeFees: number;
  dailyFeeUsd: number;
  ilUsd: number;
  ilPct: number;
  inRange: boolean;
}

export interface SimulationResult {
  daily: SimulationDayPoint[];
  entryPrice: number;
  exitPrice: number;
  priceChangePct: number;
  finalLpValue: number;
  finalLpNoFeeValue: number;
  finalHodl5050Value: number;
  finalHodl100BaseValue: number;
  totalFeesUsd: number;
  impermanentLossUsd: number;
  impermanentLossPct: number;
  netVsHodlUsd: number;
  netVsHodlPct: number;
  lpBeatHodl: boolean;
  daysInRange: number;
  daysInRangePct: number;
  effectiveFeeApr: number;
  breakEvenAprNeeded: number;
  maxDrawdownLpPct: number;
  maxDrawdownHodlPct: number;
  capitalEfficiency: number;
  lowerPrice: number;
  upperPrice: number;
}
