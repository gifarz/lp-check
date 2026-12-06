import type {
  DexPool,
  OhlcvCandle,
  SimulationDayPoint,
  SimulationParams,
  SimulationResult,
} from '../types/cmc';

/**
 * Computes exact Constant-Product (v2 full-range) and Concentrated Liquidity (v3)
 * Impermanent Loss vs. 50/50 HODL vs. 100% Base Asset HODL over historical OHLCV candles.
 */
export function runLpSimulation(
  pool: DexPool,
  candles: OhlcvCandle[],
  params: SimulationParams
): SimulationResult {
  const safeCandles = candles.length >= 2 ? candles : buildFallbackCandles(pool, params.days);
  const V0 = Math.max(100, params.depositUsd);
  const P0 = Math.max(1e-9, safeCandles[0].close);

  const lowerMult = Math.max(0.1, 1 + params.lowerPct / 100);
  const upperMult = Math.max(lowerMult + 0.05, 1 + params.upperPct / 100);
  const Pa = P0 * lowerMult;
  const Pb = P0 * upperMult;

  const isConcentrated = params.rangeMode === 'concentrated';
  const sqrtP0 = Math.sqrt(P0);
  const sqrtPa = Math.sqrt(Pa);
  const sqrtPb = Math.sqrt(Pb);

  // Uniswap v3 liquidity constant L for initial value V0 at P0 in [Pa, Pb]
  const v3Denom = Math.max(1e-9, 2 * sqrtP0 - P0 / sqrtPb - sqrtPa);
  const L = V0 / v3Denom;

  // Capital efficiency multiplier relative to full-range v2
  const rawEfficiency = isConcentrated
    ? 1 / Math.max(0.06, 1 - Math.pow(Pa / Pb, 0.25))
    : 1;
  // Realism discount: active competing LPs also concentrate liquidity
  const capitalEfficiency = isConcentrated ? Math.min(8.5, Math.max(1.15, rawEfficiency * 0.58)) : 1;

  const feeRate = params.feeTierBps / 10_000;
  const baseLiquidity = Math.max(50_000, pool.liquidityUsd);

  let cumulativeFees = 0;
  let daysInRange = 0;
  let peakLp = V0;
  let peakHodl = V0;
  let maxDrawdownLpPct = 0;
  let maxDrawdownHodlPct = 0;

  const daily: SimulationDayPoint[] = [];

  for (let i = 0; i < safeCandles.length; i++) {
    const c = safeCandles[i];
    const Pt = Math.max(1e-9, c.close);
    const k = Pt / P0;

    // 50/50 HODL benchmark (half base token, half quote USD)
    const hodl5050Value = (V0 / 2) * (1 + k);
    const hodl100BaseValue = V0 * k;

    // LP value before fees
    let lpNoFeeValue: number;
    let inRange = true;

    if (!isConcentrated) {
      lpNoFeeValue = V0 * Math.sqrt(k);
      inRange = true;
    } else {
      if (Pt <= Pa) {
        const xTokens = L * (1 / sqrtPa - 1 / sqrtPb);
        lpNoFeeValue = xTokens * Pt;
        inRange = false;
      } else if (Pt >= Pb) {
        const yTokens = L * (sqrtPb - sqrtPa);
        lpNoFeeValue = yTokens;
        inRange = false;
      } else {
        const sqrtPt = Math.sqrt(Pt);
        lpNoFeeValue = L * (2 * sqrtPt - Pt / sqrtPb - sqrtPa);
        inRange = true;
      }
    }

    if (inRange) daysInRange++;

    // Fee accrual (skip day 0 entry)
    let dailyFeeUsd = 0;
    if (i > 0 && inRange) {
      const dayVol = c.volume > 0 ? c.volume : pool.volume24h;
      const volToTvl = Math.min(4.5, dayVol / baseLiquidity);
      const earningPrincipal = params.compoundFees ? lpNoFeeValue + cumulativeFees : lpNoFeeValue;
      dailyFeeUsd = earningPrincipal * volToTvl * feeRate * capitalEfficiency;
      cumulativeFees += dailyFeeUsd;
    }

    const lpWithFeesValue = lpNoFeeValue + cumulativeFees;
    const ilUsd = lpNoFeeValue - hodl5050Value;
    const ilPct = hodl5050Value > 0 ? (ilUsd / hodl5050Value) * 100 : 0;

    if (lpWithFeesValue > peakLp) peakLp = lpWithFeesValue;
    if (hodl5050Value > peakHodl) peakHodl = hodl5050Value;

    const ddLp = peakLp > 0 ? ((lpWithFeesValue - peakLp) / peakLp) * 100 : 0;
    const ddHodl = peakHodl > 0 ? ((hodl5050Value - peakHodl) / peakHodl) * 100 : 0;
    if (ddLp < maxDrawdownLpPct) maxDrawdownLpPct = ddLp;
    if (ddHodl < maxDrawdownHodlPct) maxDrawdownHodlPct = ddHodl;

    daily.push({
      date: c.date,
      price: Pt,
      priceRatio: k,
      lpNoFeeValue,
      lpWithFeesValue,
      hodl5050Value,
      hodl100BaseValue,
      cumulativeFees,
      dailyFeeUsd,
      ilUsd,
      ilPct,
      inRange,
    });
  }

  const last = daily[daily.length - 1];
  const elapsedDays = Math.max(1, daily.length - 1);
  const netVsHodlUsd = last.lpWithFeesValue - last.hodl5050Value;
  const netVsHodlPct = last.hodl5050Value > 0 ? (netVsHodlUsd / last.hodl5050Value) * 100 : 0;
  const effectiveFeeApr = (cumulativeFees / V0) * (365 / elapsedDays) * 100;
  const breakEvenAprNeeded = (Math.abs(Math.min(0, last.ilUsd)) / V0) * (365 / elapsedDays) * 100;

  return {
    daily,
    entryPrice: P0,
    exitPrice: last.price,
    priceChangePct: ((last.price - P0) / P0) * 100,
    finalLpValue: last.lpWithFeesValue,
    finalLpNoFeeValue: last.lpNoFeeValue,
    finalHodl5050Value: last.hodl5050Value,
    finalHodl100BaseValue: last.hodl100BaseValue,
    totalFeesUsd: cumulativeFees,
    impermanentLossUsd: last.ilUsd,
    impermanentLossPct: last.ilPct,
    netVsHodlUsd,
    netVsHodlPct,
    lpBeatHodl: netVsHodlUsd >= 0,
    daysInRange,
    daysInRangePct: (daysInRange / daily.length) * 100,
    effectiveFeeApr,
    breakEvenAprNeeded,
    maxDrawdownLpPct,
    maxDrawdownHodlPct,
    capitalEfficiency,
    lowerPrice: Pa,
    upperPrice: Pb,
  };
}

/**
 * Deterministic fallback historical series used only when offline or when a DEX pair
 * lacks sufficient historical OHLCV candles on the current API tier.
 */
export function buildFallbackCandles(pool: DexPool, days: number): OhlcvCandle[] {
  const count = Math.max(7, Math.min(365, days));
  const candles: OhlcvCandle[] = [];
  const end = new Date();
  let seed = 0;
  for (let i = 0; i < pool.id.length; i++) {
    seed = (seed * 31 + pool.id.charCodeAt(i)) % 100_000;
  }

  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Walk backward from current price so final candle matches live priceUsd
  const closes: number[] = new Array(count);
  closes[count - 1] = pool.priceUsd;
  const dailyVolScale = pool.baseSymbol === 'WBTC' || pool.baseSymbol === 'ETH' ? 0.032 : 0.058;

  for (let i = count - 2; i >= 0; i--) {
    const shock = (rand() - 0.492) * 2 * dailyVolScale;
    closes[i] = Math.max(pool.priceUsd * 0.18, closes[i + 1] / (1 + shock));
  }

  for (let i = 0; i < count; i++) {
    const d = new Date(end.getTime() - (count - 1 - i) * 86_400_000);
    const close = closes[i];
    const open = i === 0 ? close * 0.99 : closes[i - 1];
    const spread = Math.abs(close - open) + close * 0.014;
    const volume = pool.volume24h * (0.62 + rand() * 0.85);
    candles.push({
      timestamp: d.toISOString(),
      date: d.toISOString().slice(0, 10),
      open,
      high: Math.max(open, close) + spread * 0.4,
      low: Math.max(1e-9, Math.min(open, close) - spread * 0.4),
      close,
      volume,
    });
  }

  return candles;
}

export function formatUsd(n: number, compact = false): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
    if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
    if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  }
  if (abs >= 1000) {
    return `${sign}$${abs.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  if (abs >= 0.01 || abs === 0) {
    return `${sign}$${abs.toFixed(2)}`;
  }
  return `${sign}$${abs.toFixed(5)}`;
}

export function formatPct(n: number, signed = true): string {
  const sign = signed && n > 0 ? '+' : '';
  return `${sign}${n.toFixed(2)}%`;
}
