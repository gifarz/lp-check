import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowsClockwise,
  Check,
  CheckCircle,
  Compass,
  DownloadSimple,
  Info,
  LinkSimple,
  MagnifyingGlass,
  Moon,
  SlidersHorizontal,
  Sparkle,
  Sun,
  TerminalWindow,
  TrendDown,
  TrendUp,
  Warning,
} from '@phosphor-icons/react';
import type {
  AssetQuoteCheckpoints,
  DexPool,
  GlobalMarketSnapshot,
  OhlcvCandle,
  OhlcvSource,
  SimulationParams,
} from '../types/cmc';
import { fetchPoolOhlcv, fetchTopDexPools, lookupDexPoolByContract } from '../lib/cmcClient';
import { formatPct, formatUsd, runLpSimulation } from '../lib/ilMath';
import { EquityCurveChart } from './EquityCurveChart';
import { TokenPairIcons } from './TokenPairIcons';

interface SimulatorWorkbenchProps {
  open: boolean;
  onClose: () => void;
  initialPools: DexPool[];
  initialPool: DexPool;
  initialNetwork: string;
  initialParams?: Partial<SimulationParams>;
  globalMetrics: GlobalMarketSnapshot;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onOpenInspector: () => void;
}

const NETWORKS = [
  { slug: 'all', label: 'All Chains' },
  { slug: 'ethereum', label: 'Ethereum' },
  { slug: 'solana', label: 'Solana' },
  { slug: 'base', label: 'Base' },
  { slug: 'arbitrum', label: 'Arbitrum' },
  { slug: 'bsc', label: 'BNB Chain' },
];

const SCENARIO_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  patch: Partial<SimulationParams>;
}> = [
  {
    id: 'crab-v3',
    label: 'Crab Market (±15% v3)',
    desc: 'Tight range maximizes fee capture',
    patch: { depositUsd: 10_000, days: 60, rangeMode: 'concentrated', lowerPct: -15, upperPct: 15, compoundFees: false },
  },
  {
    id: 'breakout-stress',
    label: 'Breakout Stress (±10% v3)',
    desc: 'Tests out-of-range IL risk',
    patch: { depositUsd: 10_000, days: 90, rangeMode: 'concentrated', lowerPct: -10, upperPct: 10, compoundFees: false },
  },
  {
    id: 'bluechip-v2',
    label: 'Passive Full Range (v2)',
    desc: '100% in range + auto compound',
    patch: { depositUsd: 25_000, days: 90, rangeMode: 'full', compoundFees: true },
  },
];

export function SimulatorWorkbench({
  open,
  onClose,
  initialPools,
  initialPool,
  initialNetwork,
  initialParams,
  globalMetrics,
  theme,
  onToggleTheme,
  onOpenInspector,
}: SimulatorWorkbenchProps) {
  const [network, setNetwork] = useState(initialNetwork || 'all');
  const [workbenchPools, setWorkbenchPools] = useState<DexPool[]>(initialPools);
  const [selectedPool, setSelectedPool] = useState<DexPool>(initialPool);
  const [loadingPools, setLoadingPools] = useState(false);
  const [loadingOhlcv, setLoadingOhlcv] = useState(false);
  const [candles, setCandles] = useState<OhlcvCandle[]>([]);
  const [ohlcvSource, setOhlcvSource] = useState<OhlcvSource>('snapshot');
  const [checkpoints, setCheckpoints] = useState<AssetQuoteCheckpoints | null>(null);

  // Custom search / contract address lookup
  const [queryInput, setQueryInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [copiedShare, setCopiedShare] = useState(false);
  const [activeScenario, setActiveScenario] = useState<string | null>(null);

  const requestSeqRef = useRef(0);

  const [params, setParams] = useState<SimulationParams>({
    depositUsd: initialParams?.depositUsd ?? 10_000,
    days: initialParams?.days ?? 90,
    feeTierBps: initialParams?.feeTierBps ?? initialPool.feeTierBps ?? 30,
    rangeMode: initialParams?.rangeMode ?? 'concentrated',
    lowerPct: initialParams?.lowerPct ?? -20,
    upperPct: initialParams?.upperPct ?? 25,
    compoundFees: initialParams?.compoundFees ?? false,
  });

  useEffect(() => {
    if (!open) return;
    setNetwork(initialNetwork || 'all');
    if (initialNetwork && initialNetwork !== 'all') {
      const seq = ++requestSeqRef.current;
      setLoadingPools(true);
      fetchTopDexPools(initialNetwork)
        .then((res) => {
          if (seq !== requestSeqRef.current) return;
          setWorkbenchPools(res.pools);
          if (res.pools.length > 0) setSelectedPool(res.pools[0]);
        })
        .finally(() => {
          if (seq === requestSeqRef.current) setLoadingPools(false);
        });
    } else {
      setWorkbenchPools(initialPools);
      setSelectedPool(initialPool);
    }
  }, [open, initialNetwork, initialPool, initialPools]);

  useEffect(() => {
    setParams((prev) => ({
      ...prev,
      feeTierBps: selectedPool.feeTierBps || prev.feeTierBps,
    }));
  }, [selectedPool.id, selectedPool.feeTierBps]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoadingOhlcv(true);
    fetchPoolOhlcv(selectedPool, params.days)
      .then((res) => {
        if (!active) return;
        setCandles(res.candles);
        setOhlcvSource(res.source);
        setCheckpoints(res.checkpoints);
      })
      .finally(() => {
        if (active) setLoadingOhlcv(false);
      });
    return () => {
      active = false;
    };
  }, [open, selectedPool, params.days]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleNetworkChange = async (slug: string) => {
    setNetwork(slug);
    setLookupError('');
    const seq = ++requestSeqRef.current;
    setLoadingPools(true);
    try {
      const res = await fetchTopDexPools(slug);
      if (seq !== requestSeqRef.current) return;
      setWorkbenchPools(res.pools);
      if (res.pools.length > 0) {
        setSelectedPool(res.pools[0]);
      }
    } finally {
      if (seq === requestSeqRef.current) setLoadingPools(false);
    }
  };

  const handlePoolSearchOrContract = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = queryInput.trim();
    setLookupError('');
    if (!raw) return;

    // Detect EVM (0x...) or Solana (32-44 base58 chars) contract address -> live CMC DEX pair lookup!
    const looksLikeEvm = /^0x[a-fA-F0-9]{40}$/.test(raw);
    const looksLikeSol = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw);

    if (looksLikeEvm || looksLikeSol) {
      const targetChain = looksLikeSol ? 'solana' : network === 'all' ? 'ethereum' : network;
      setLookupLoading(true);
      try {
        const res = await lookupDexPoolByContract(targetChain, raw);
        if (res.pool) {
          setWorkbenchPools((prev) => [res.pool!, ...prev.filter((p) => p.id !== res.pool!.id)]);
          setSelectedPool(res.pool);
          setQueryInput('');
        } else {
          setLookupError(res.error || 'Pair contract not found on CoinMarketCap DEX API.');
        }
      } finally {
        setLookupLoading(false);
      }
      return;
    }

    // Otherwise filter loaded pools by ticker/DEX name
    const match = workbenchPools.find(
      (p) =>
        p.name.toLowerCase().includes(raw.toLowerCase()) ||
        p.dexName.toLowerCase().includes(raw.toLowerCase())
    );
    if (match) {
      setSelectedPool(match);
    } else {
      setLookupError(`No loaded pool matched "${raw}". Try switching chains or paste a 0x / Solana pair contract.`);
    }
  };

  const filteredPools = useMemo(() => {
    const q = queryInput.trim().toLowerCase();
    if (!q || q.startsWith('0x') || q.length > 24) return workbenchPools;
    const matches = workbenchPools.filter(
      (p) => p.name.toLowerCase().includes(q) || p.dexName.toLowerCase().includes(q)
    );
    return matches.length > 0 ? matches : workbenchPools;
  }, [workbenchPools, queryInput]);

  const result = useMemo(
    () => runLpSimulation(selectedPool, candles, params),
    [selectedPool, candles, params]
  );

  // Cross-endpoint CMC Regime Range Advisor (Fear & Greed + 30D/90D Drift + Pool Vol/TVL)
  const regimeAdvice = useMemo(() => {
    const fg = globalMetrics.fearGreedValue;
    const drift30 = checkpoints ? Math.abs(checkpoints.pct30d) : Math.abs(result.priceChangePct);
    const volToTvl = selectedPool.liquidityUsd > 0 ? selectedPool.volume24h / selectedPool.liquidityUsd : 0;

    if (fg <= 25 || drift30 >= 28) {
      return {
        tone: 'caution' as const,
        title: `High Drift Regime (${globalMetrics.fearGreedLabel} · ${fg}/100)`,
        summary: `30D spot drift is ${drift30.toFixed(1)}%. Tight v3 bounds risk exiting range early and locking in Impermanent Loss. Use a wider ±35% band or Full Range (v2).`,
        suggested: { rangeMode: 'concentrated' as const, lowerPct: -35, upperPct: 35 },
        buttonLabel: 'Apply ±35% Wide v3',
      };
    }
    if (volToTvl >= 1.2 && drift30 < 18) {
      return {
        tone: 'optimal' as const,
        title: `High-Turnover Sweet Spot (${volToTvl.toFixed(2)}x Vol/TVL)`,
        summary: `Strong pool volume relative to TVL with moderate ${drift30.toFixed(1)}% drift. A concentrated ±15% v3 range maximizes fee capture over HODL.`,
        suggested: { rangeMode: 'concentrated' as const, lowerPct: -15, upperPct: 20 },
        buttonLabel: 'Apply ±15%/+20% v3',
      };
    }
    return {
      tone: 'balanced' as const,
      title: `Balanced Regime (${globalMetrics.fearGreedLabel} · ${fg}/100)`,
      summary: `Moderate volatility (${drift30.toFixed(1)}% move) and ${volToTvl.toFixed(2)}x daily turnover. A balanced -20% / +25% v3 band balances fee APR with time in range.`,
      suggested: { rangeMode: 'concentrated' as const, lowerPct: -20, upperPct: 25 },
      buttonLabel: 'Apply -20%/+25% v3',
    };
  }, [checkpoints, globalMetrics.fearGreedLabel, globalMetrics.fearGreedValue, result.priceChangePct, selectedPool.liquidityUsd, selectedPool.volume24h]);

  const handleCopyShareLink = async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('sim', '1');
    url.searchParams.set('chain', network);
    url.searchParams.set('deposit', String(params.depositUsd));
    url.searchParams.set('days', String(params.days));
    url.searchParams.set('fee', String(params.feeTierBps));
    url.searchParams.set('mode', params.rangeMode);
    url.searchParams.set('lower', String(params.lowerPct));
    url.searchParams.set('upper', String(params.upperPct));
    window.history.replaceState({}, '', url.toString());
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCsv = () => {
    const header = 'date,spot_price,lp_with_fees,hodl_50_50,lp_no_fee,cumulative_fees,il_usd,in_range';
    const rows = result.daily.map((d) =>
      [
        d.date,
        d.price.toFixed(6),
        d.lpWithFeesValue.toFixed(2),
        d.hodl5050Value.toFixed(2),
        d.lpNoFeeValue.toFixed(2),
        d.cumulativeFees.toFixed(2),
        d.ilUsd.toFixed(2),
        d.inRange ? 'yes' : 'no',
      ].join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lp-reality-check-${selectedPool.baseSymbol.toLowerCase()}-${params.days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 overflow-x-hidden overflow-y-auto bg-[#F3F5F8] dark:bg-[#181818]"
      role="dialog"
      aria-modal="true"
      aria-label="LP Reality Check Simulator"
    >
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-md dark:border-white/10 dark:bg-[#1F1F1F]/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1320] transition-colors hover:border-[#1B56B8] hover:text-[#1B56B8] dark:border-white/15 dark:bg-[#272727] dark:text-slate-100 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
            >
              <ArrowLeft size={15} />
              Back
            </button>
            <div>
              <h1 className="text-sm font-semibold text-[#0B1320] sm:text-base dark:text-slate-100">
                LP Reality Check Workbench
              </h1>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Impermanent Loss vs. Fee Income Replay on CoinMarketCap Data
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition-colors hover:border-[#1B56B8] hover:text-[#1B56B8] dark:border-white/15 dark:bg-[#272727] dark:text-slate-200 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
            >
              {theme === 'light' ? <Moon size={15} weight="duotone" /> : <Sun size={15} weight="duotone" />}
            </button>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1B56B8] hover:text-[#1B56B8] dark:border-white/15 dark:bg-[#272727] dark:text-slate-200 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
            >
              {copiedShare ? <Check size={15} className="text-teal-600" /> : <LinkSimple size={15} />}
              {copiedShare ? 'Link Copied' : 'Share Replay'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-[#1B56B8] hover:text-[#1B56B8] dark:border-white/15 dark:bg-[#272727] dark:text-slate-200 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
            >
              <DownloadSimple size={15} />
              Export CSV
            </button>
            <button
              type="button"
              onClick={onOpenInspector}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1320] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1B56B8] dark:bg-slate-100 dark:text-[#181818] dark:hover:bg-[#60A5FA] dark:hover:text-white"
            >
              <TerminalWindow size={15} />
              Live API Proof
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* Network Filter + Custom Contract/Ticker Search + 1-Click Scenarios */}
        <section className="mb-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {NETWORKS.map((n) => (
                <button
                  key={n.slug}
                  type="button"
                  onClick={() => handleNetworkChange(n.slug)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    network === n.slug
                      ? 'bg-[#0B1320] text-white dark:bg-slate-100 dark:text-[#181818]'
                      : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-400 dark:border-white/10 dark:bg-[#1F1F1F] dark:text-slate-300 dark:hover:border-white/30'
                  }`}
                >
                  {n.label}
                </button>
              ))}
            </div>

            {/* Custom DEX Pair Contract or Ticker Search */}
            <form onSubmit={handlePoolSearchOrContract} className="flex w-full max-w-md items-center gap-2">
              <div className="relative flex-1">
                <MagnifyingGlass
                  size={14}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => {
                    setQueryInput(e.target.value);
                    setLookupError('');
                  }}
                  placeholder="Filter ticker (SOL, WETH) or paste 0x / Solana pool address"
                  className="font-mono-data w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-[#0B1320] placeholder:text-slate-400 focus:border-[#1B56B8] focus:outline-none dark:border-white/15 dark:bg-[#1F1F1F] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#60A5FA]"
                />
              </div>
              <button
                type="submit"
                disabled={lookupLoading}
                className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1320] hover:border-[#1B56B8] hover:text-[#1B56B8] disabled:opacity-50 dark:border-white/15 dark:bg-[#272727] dark:text-slate-100 dark:hover:border-[#60A5FA]"
              >
                {lookupLoading ? 'Looking up...' : 'Lookup Pool'}
              </button>
            </form>
          </div>

          {lookupError && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300">
              {lookupError}
            </div>
          )}

          {/* 1-Click Scenario Presets */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Sparkle size={13} className="text-[#1B56B8] dark:text-[#60A5FA]" />
              Quick Scenarios:
            </span>
            {SCENARIO_PRESETS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                onClick={() => {
                  setActiveScenario(sc.id);
                  setParams((prev) => ({ ...prev, ...sc.patch }));
                }}
                title={sc.desc}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
                  activeScenario === sc.id
                    ? 'border-[#1B56B8] bg-[#1B56B8]/10 text-[#1B56B8] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400 dark:border-white/10 dark:bg-[#1F1F1F] dark:text-slate-300 dark:hover:border-white/30'
                }`}
              >
                {sc.label}
              </button>
            ))}
            {loadingPools && (
              <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <ArrowsClockwise size={14} className="animate-spin" />
                Loading live CMC DEX pairs...
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            {filteredPools.slice(0, 6).map((p) => {
              const active = p.id === selectedPool.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPool(p)}
                  className={`rounded-xl border p-3 text-left transition-all ${
                    active
                      ? 'border-[#1B56B8] bg-white ring-2 ring-[#1B56B8]/15 dark:border-[#60A5FA] dark:bg-[#272727] dark:ring-[#60A5FA]/20'
                      : 'border-slate-200 bg-white/85 hover:border-slate-400 dark:border-white/10 dark:bg-[#1F1F1F] dark:hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <TokenPairIcons
                      baseSymbol={p.baseSymbol}
                      quoteSymbol={p.quoteSymbol}
                      baseUcid={p.baseUcid}
                      quoteUcid={p.quoteUcid}
                      size={20}
                    />
                    <span className="font-mono-data text-[10px] font-medium text-teal-700 dark:text-teal-400">
                      {p.estimatedApr.toFixed(0)}% APR
                    </span>
                  </div>
                  <div className="mt-2 truncate text-xs font-semibold text-[#0B1320] dark:text-slate-100">
                    {p.name}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                    {p.dexName} · {p.networkName}
                  </div>
                  <div className="font-mono-data mt-2 flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-800 dark:text-slate-200">{formatUsd(p.priceUsd)}</span>
                    <span className="text-slate-400 dark:text-slate-500">TVL {formatUsd(p.liquidityUsd, true)}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main 2-Column Workbench */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Controls Column */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-[#1F1F1F]">
              <div className="mb-4 flex items-center gap-2">
                <SlidersHorizontal size={18} className="text-[#1B56B8] dark:text-[#60A5FA]" />
                <h2 className="text-sm font-semibold text-[#0B1320] dark:text-slate-100">Position Parameters</h2>
              </div>

              {/* Deposit Amount */}
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Initial Deposit (USD)
                </label>
                <input
                  type="number"
                  min={100}
                  max={10_000_000}
                  step={500}
                  value={params.depositUsd}
                  onChange={(e) => {
                    setActiveScenario(null);
                    setParams((prev) => ({
                      ...prev,
                      depositUsd: Math.max(100, Number(e.target.value) || 1000),
                    }));
                  }}
                  className="font-mono-data w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-[#0B1320] focus:border-[#1B56B8] focus:bg-white focus:outline-none dark:border-white/15 dark:bg-[#272727] dark:text-slate-100 dark:focus:border-[#60A5FA]"
                />
                <div className="mt-2 flex gap-1.5">
                  {[1000, 10000, 50000, 100000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => {
                        setActiveScenario(null);
                        setParams((prev) => ({ ...prev, depositUsd: amt }));
                      }}
                      className={`font-mono-data flex-1 rounded-md border py-1 text-[11px] font-medium ${
                        params.depositUsd === amt
                          ? 'border-[#1B56B8] bg-[#1B56B8]/10 text-[#1B56B8] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#60A5FA]'
                          : 'border-slate-200 text-slate-600 hover:border-slate-400 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/30'
                      }`}
                    >
                      {formatUsd(amt, true)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lookback Window */}
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Historical Replay Window
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[30, 60, 90, 180].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setActiveScenario(null);
                        setParams((prev) => ({ ...prev, days: d }));
                      }}
                      className={`font-mono-data rounded-lg border py-1.5 text-xs font-medium ${
                        params.days === d
                          ? 'border-[#0B1320] bg-[#0B1320] text-white dark:border-slate-100 dark:bg-slate-100 dark:text-[#181818]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-white/10 dark:bg-[#272727] dark:text-slate-300 dark:hover:border-white/30'
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              </div>

              {/* Fee Tier */}
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  Pool Fee Tier
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 25, 30, 100].map((bps) => (
                    <button
                      key={bps}
                      type="button"
                      onClick={() => setParams((prev) => ({ ...prev, feeTierBps: bps }))}
                      className={`font-mono-data rounded-lg border py-1.5 text-xs font-medium ${
                        params.feeTierBps === bps
                          ? 'border-[#1B56B8] bg-[#1B56B8] text-white dark:border-[#60A5FA] dark:bg-[#60A5FA] dark:text-[#181818]'
                          : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400 dark:border-white/10 dark:bg-[#272727] dark:text-slate-300 dark:hover:border-white/30'
                      }`}
                    >
                      {(bps / 100).toFixed(2)}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Liquidity Range Mode */}
              <div className="mb-4">
                <label className="mb-1.5 block text-xs font-medium text-slate-600 dark:text-slate-300">
                  AMM Liquidity Model
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveScenario(null);
                      setParams((prev) => ({ ...prev, rangeMode: 'full' }));
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      params.rangeMode === 'full'
                        ? 'border-[#0B1320] bg-[#0B1320] text-white dark:border-slate-100 dark:bg-slate-100 dark:text-[#181818]'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-[#272727] dark:text-slate-300'
                    }`}
                  >
                    Full Range (v2)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveScenario(null);
                      setParams((prev) => ({ ...prev, rangeMode: 'concentrated' }));
                    }}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                      params.rangeMode === 'concentrated'
                        ? 'border-[#0B1320] bg-[#0B1320] text-white dark:border-slate-100 dark:bg-slate-100 dark:text-[#181818]'
                        : 'border-slate-200 bg-white text-slate-700 dark:border-white/10 dark:bg-[#272727] dark:text-slate-300'
                    }`}
                  >
                    Concentrated (v3)
                  </button>
                </div>
              </div>

              {params.rangeMode === 'concentrated' && (
                <div className="mb-4 space-y-3 rounded-xl border border-slate-200 bg-[#F3F5F8] p-3.5 dark:border-white/10 dark:bg-[#181818]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">Price Range Bounds</span>
                    <span className="font-mono-data font-semibold text-[#1B56B8] dark:text-[#60A5FA]">
                      {result.capitalEfficiency.toFixed(2)}x Efficiency
                    </span>
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                      <span>Lower Bound ({params.lowerPct}%)</span>
                      <span className="font-mono-data">{formatUsd(result.lowerPrice)}</span>
                    </div>
                    <input
                      type="range"
                      min={-55}
                      max={-5}
                      step={5}
                      value={params.lowerPct}
                      onChange={(e) => {
                        setActiveScenario(null);
                        setParams((prev) => ({ ...prev, lowerPct: Number(e.target.value) }));
                      }}
                      className="w-full accent-[#1B56B8] dark:accent-[#60A5FA]"
                    />
                  </div>

                  <div>
                    <div className="mb-1 flex justify-between text-[11px] text-slate-600 dark:text-slate-400">
                      <span>Upper Bound (+{params.upperPct}%)</span>
                      <span className="font-mono-data">{formatUsd(result.upperPrice)}</span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={100}
                      step={5}
                      value={params.upperPct}
                      onChange={(e) => {
                        setActiveScenario(null);
                        setParams((prev) => ({ ...prev, upperPct: Number(e.target.value) }));
                      }}
                      className="w-full accent-[#1B56B8] dark:accent-[#60A5FA]"
                    />
                  </div>
                </div>
              )}

              {/* Compound toggle */}
              <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-700 dark:border-white/10 dark:text-slate-300">
                <span>Auto compound daily fees</span>
                <input
                  type="checkbox"
                  checked={params.compoundFees}
                  onChange={(e) =>
                    setParams((prev) => ({ ...prev, compoundFees: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#1B56B8] dark:accent-[#60A5FA]"
                />
              </label>
            </div>

            {/* Pool Metadata Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#1F1F1F]">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TokenPairIcons
                    baseSymbol={selectedPool.baseSymbol}
                    quoteSymbol={selectedPool.quoteSymbol}
                    baseUcid={selectedPool.baseUcid}
                    quoteUcid={selectedPool.quoteUcid}
                    size={22}
                  />
                  <span className="text-xs font-semibold text-[#0B1320] dark:text-slate-100">
                    {selectedPool.name}
                  </span>
                </div>
                <span
                  className={`font-mono-data rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    selectedPool.isLive
                      ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {selectedPool.isLive ? 'LIVE CMC DEX' : 'CACHED SNAPSHOT'}
                </span>
              </div>
              <dl className="mt-3 space-y-2 text-xs">
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">DEX &amp; Chain</dt>
                  <dd className="font-medium text-slate-800 dark:text-slate-200">
                    {selectedPool.dexName} · {selectedPool.networkName}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">24h Volume</dt>
                  <dd className="font-mono-data font-medium text-slate-800 dark:text-slate-200">
                    {formatUsd(selectedPool.volume24h, true)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Pool TVL</dt>
                  <dd className="font-mono-data font-medium text-slate-800 dark:text-slate-200">
                    {formatUsd(selectedPool.liquidityUsd, true)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Entry → Exit Spot</dt>
                  <dd className="font-mono-data font-medium text-slate-800 dark:text-slate-200">
                    {formatUsd(result.entryPrice)} → {formatUsd(result.exitPrice)} (
                    {formatPct(result.priceChangePct)})
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          {/* Right Results & Chart Column */}
          <section className="space-y-4 lg:col-span-8">
            {/* Data Provenance Strip */}
            {!loadingOhlcv && ohlcvSource === 'cmc-checkpoints' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-2.5 text-xs text-blue-950 dark:border-blue-500/30 dark:bg-blue-500/10 dark:text-blue-200">
                <span className="inline-flex items-center gap-2">
                  <CheckCircle size={16} weight="fill" className="shrink-0 text-[#1B56B8] dark:text-[#60A5FA]" />
                  <span>
                    Anchored to real CoinMarketCap return checkpoints (24h, 7d, 30d, 60d, 90d) from <code className="font-mono-data">/v2/cryptocurrency/quotes/latest</code>.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenInspector}
                  className="font-semibold underline hover:text-[#1B56B8] dark:hover:text-[#60A5FA]"
                >
                  Inspect API Receipt
                </button>
              </div>
            )}

            {!loadingOhlcv && ohlcvSource === 'snapshot' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                <span className="inline-flex items-center gap-2">
                  <Info size={16} className="shrink-0 text-amber-700 dark:text-amber-400" />
                  <span>
                    Historical OHLCV unavailable on current tier; replaying deterministic candles anchored to live spot price ({formatUsd(selectedPool.priceUsd)}).
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onOpenInspector}
                  className="font-semibold underline hover:text-[#1B56B8] dark:hover:text-[#60A5FA]"
                >
                  View API Trace
                </button>
              </div>
            )}

            {/* Cross-Endpoint CMC Regime Range Advisor */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 dark:border-white/10 dark:bg-[#1F1F1F]">
              <div className="flex items-start gap-2.5">
                <Compass
                  size={20}
                  weight="duotone"
                  className="mt-0.5 shrink-0 text-[#1B56B8] dark:text-[#60A5FA]"
                />
                <div>
                  <div className="text-xs font-semibold text-[#0B1320] dark:text-slate-100">
                    CMC Regime Range Advisor · {regimeAdvice.title}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                    {regimeAdvice.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveScenario(null);
                  setParams((prev) => ({ ...prev, ...regimeAdvice.suggested }));
                }}
                className="shrink-0 rounded-lg border border-[#1B56B8]/30 bg-[#1B56B8]/10 px-3 py-1.5 text-xs font-semibold text-[#1B56B8] transition-colors hover:bg-[#1B56B8] hover:text-white dark:border-[#60A5FA]/30 dark:bg-[#60A5FA]/15 dark:text-[#60A5FA] dark:hover:bg-[#60A5FA] dark:hover:text-[#181818]"
              >
                {regimeAdvice.buttonLabel}
              </button>
            </div>

            {/* Verdict Banner */}
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5 ${
                result.lpBeatHodl
                  ? 'border-teal-200 bg-teal-50/70 dark:border-teal-500/30 dark:bg-teal-500/10'
                  : 'border-red-200 bg-red-50/70 dark:border-red-500/30 dark:bg-red-500/10'
              }`}
            >
              <div className="flex items-start gap-3">
                {result.lpBeatHodl ? (
                  <CheckCircle size={28} weight="fill" className="mt-0.5 shrink-0 text-teal-700 dark:text-teal-400" />
                ) : (
                  <Warning size={28} weight="fill" className="mt-0.5 shrink-0 text-[#C83E3B] dark:text-[#F87171]" />
                )}
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    <TokenPairIcons
                      baseSymbol={selectedPool.baseSymbol}
                      quoteSymbol={selectedPool.quoteSymbol}
                      baseUcid={selectedPool.baseUcid}
                      quoteUcid={selectedPool.quoteUcid}
                      size={18}
                    />
                    <span>
                      {params.days} Day Replay Verdict · {selectedPool.name}
                    </span>
                  </div>
                  <div className="mt-1 text-xl font-semibold text-[#0B1320] sm:text-2xl dark:text-slate-100">
                    {result.lpBeatHodl ? 'LP beat 50/50 HODL by ' : '50/50 HODL beat LP by '}
                    <span
                      className={`font-mono-data ${
                        result.lpBeatHodl ? 'text-teal-700 dark:text-teal-400' : 'text-[#C83E3B] dark:text-[#F87171]'
                      }`}
                    >
                      {formatUsd(Math.abs(result.netVsHodlUsd))} ({formatPct(result.netVsHodlPct)})
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    {result.lpBeatHodl
                      ? `Trading fees (${formatUsd(result.totalFeesUsd)}) more than offset ${formatUsd(Math.abs(result.impermanentLossUsd))} in Impermanent Loss.`
                      : `Impermanent Loss (${formatUsd(result.impermanentLossUsd)}) exceeded collected fees (${formatUsd(result.totalFeesUsd)}). Required break even APR: ${result.breakEvenAprNeeded.toFixed(1)}%.`}
                  </p>
                </div>
              </div>

              <div className="font-mono-data rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-right dark:border-white/10 dark:bg-[#1F1F1F]">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Effective Fee APR</div>
                <div className="text-lg font-semibold text-[#1B56B8] dark:text-[#60A5FA]">
                  {result.effectiveFeeApr.toFixed(1)}%
                </div>
              </div>
            </div>

            {/* 4 Key Metrics */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#1F1F1F]">
                <div className="text-xs text-slate-500 dark:text-slate-400">Final LP Value</div>
                <div className="font-mono-data mt-1 text-lg font-semibold text-[#1B56B8] dark:text-[#60A5FA]">
                  {formatUsd(result.finalLpValue)}
                </div>
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {result.finalLpValue >= params.depositUsd ? (
                    <TrendUp size={13} className="text-teal-600 dark:text-teal-400" />
                  ) : (
                    <TrendDown size={13} className="text-[#C83E3B] dark:text-[#F87171]" />
                  )}
                  {formatPct(((result.finalLpValue - params.depositUsd) / params.depositUsd) * 100)} vs deposit
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#1F1F1F]">
                <div className="text-xs text-slate-500 dark:text-slate-400">50/50 HODL Value</div>
                <div className="font-mono-data mt-1 text-lg font-semibold text-[#0B1320] dark:text-slate-100">
                  {formatUsd(result.finalHodl5050Value)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  100% {selectedPool.baseSymbol}: {formatUsd(result.finalHodl100BaseValue)}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#1F1F1F]">
                <div className="text-xs text-slate-500 dark:text-slate-400">Gross Fees Earned</div>
                <div className="font-mono-data mt-1 text-lg font-semibold text-teal-700 dark:text-teal-400">
                  +{formatUsd(result.totalFeesUsd)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  In range {result.daysInRangePct.toFixed(0)}% of days
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-[#1F1F1F]">
                <div className="text-xs text-slate-500 dark:text-slate-400">Impermanent Loss</div>
                <div className="font-mono-data mt-1 text-lg font-semibold text-[#C83E3B] dark:text-[#F87171]">
                  {formatUsd(result.impermanentLossUsd)}
                </div>
                <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {formatPct(result.impermanentLossPct)} vs HODL
                </div>
              </div>
            </div>

            {/* Chart */}
            {loadingOhlcv ? (
              <div className="flex h-72 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500 dark:border-white/10 dark:bg-[#1F1F1F] dark:text-slate-400">
                <ArrowsClockwise size={18} className="mr-2 animate-spin text-[#1B56B8] dark:text-[#60A5FA]" />
                Fetching CoinMarketCap historical data for {selectedPool.name}...
              </div>
            ) : (
              <EquityCurveChart daily={result.daily} baseSymbol={selectedPool.baseSymbol} theme={theme} />
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
