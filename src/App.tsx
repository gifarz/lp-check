import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUpRight,
  ChartLineUp,
  Coins,
  Cpu,
  Database,
  Flame,
  Gauge,
  Key,
  Play,
  Scales,
  ShieldCheck,
  TerminalWindow,
} from '@phosphor-icons/react';
import { ArchitecturalSceneCanvas } from './components/ArchitecturalSceneCanvas';
import { ForegroundMonoliths } from './components/ForegroundMonoliths';
import { SimulatorWorkbench } from './components/SimulatorWorkbench';
import { ApiInspectorDrawer } from './components/ApiInspectorDrawer';
import {
  CIN,
  COUT,
  QOUT,
  WORD_STAGGER_DELAYS,
  animateEl,
  buildGlideSettleKeyframes,
  commitAndCancel,
  runCameraScrub,
} from './lib/forgeMotion';
import {
  FALLBACK_POOLS,
  checkApiHealth,
  fetchGlobalSnapshot,
  fetchTopDexPools,
  subscribeApiTraces,
} from './lib/cmcClient';
import { formatUsd } from './lib/ilMath';
import type { ApiTraceEntry, DexPool, GlobalMarketSnapshot } from './types/cmc';

const DISPLAY_WORD = ['L', 'I', 'Q', 'U', 'I', 'D'];
const NAV_ITEMS = ['Stage', 'Pools', 'Simulator', 'API Proof', 'CMC Key'] as const;

export default function App() {
  const [stageState, setStageState] = useState<1 | 2>(1);
  const [isPre, setIsPre] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  const [pools, setPools] = useState<DexPool[]>(FALLBACK_POOLS);
  const [poolsLive, setPoolsLive] = useState(false);
  const [selectedPool, setSelectedPool] = useState<DexPool>(FALLBACK_POOLS[0]);
  const [globalMetrics, setGlobalMetrics] = useState<GlobalMarketSnapshot>({
    defiVolume24h: 11_420_000_000,
    defiMarketCap: 128_900_000_000,
    btcDominance: 56.4,
    totalMarketCap: 3_180_000_000_000,
    fearGreedValue: 62,
    fearGreedLabel: 'Greed',
    isLive: false,
  });

  const [traces, setTraces] = useState<ApiTraceEntry[]>([]);
  const [apiHealth, setApiHealth] = useState<{ hasEnvKey: boolean; mode: 'pro' | 'keyless' }>({
    hasEnvKey: false,
    mode: 'keyless',
  });

  const [simulatorOpen, setSimulatorOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);

  // Refs for Forge Gate exact Web Animations API choreography
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sceneWrapRef = useRef<HTMLDivElement | null>(null);
  const fgLayerRef = useRef<HTMLDivElement | null>(null);
  const monolithLRef = useRef<HTMLDivElement | null>(null);
  const monolithRRef = useRef<HTMLDivElement | null>(null);
  const navBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuBtnRef = useRef<HTMLButtonElement | null>(null);
  const glyphColRef = useRef<HTMLDivElement | null>(null);
  const heroTitleSpanRef = useRef<HTMLSpanElement | null>(null);
  const heroBodySpanRef = useRef<HTMLSpanElement | null>(null);
  const heroCtaRowRef = useRef<HTMLDivElement | null>(null);
  const previewCardRef = useRef<HTMLButtonElement | null>(null);
  const playIconRef = useRef<HTMLSpanElement | null>(null);
  const wordLetterRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const captionInnerRefs = useRef<Array<HTMLDivElement | null>>([]);

  // Section 2 refs (55-keyframe exponential settle)
  const s2TitleRef = useRef<HTMLHeadingElement | null>(null);
  const s2BodyRef = useRef<HTMLParagraphElement | null>(null);
  const s2ArrowRef = useRef<HTMLButtonElement | null>(null);
  const s2CardRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const cameraProgressRef = useRef<number>(0);
  const cancelCameraRef = useRef<(() => void) | null>(null);
  const lockUntilRef = useRef<number>(0);
  const stateRef = useRef<1 | 2>(1);
  const touchStartYRef = useRef<number | null>(null);

  const loadLiveData = useCallback(async () => {
    const [health, poolRes, globalRes] = await Promise.all([
      checkApiHealth(),
      fetchTopDexPools(),
      fetchGlobalSnapshot(),
    ]);
    setApiHealth({ hasEnvKey: health.hasEnvKey, mode: health.mode });
    setPools(poolRes.pools);
    setPoolsLive(poolRes.isLive);
    if (poolRes.pools.length > 0) {
      setSelectedPool(poolRes.pools[0]);
    }
    setGlobalMetrics(globalRes);
  }, []);

  useEffect(() => {
    const unsub = subscribeApiTraces(setTraces);
    loadLiveData();
    return unsub;
  }, [loadLiveData]);

  // Detect prefers-reduced-motion
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Commit & cancel all animated elements for mid-flight continuity
  const commitAllAnimations = useCallback(() => {
    const all: Array<HTMLElement | null | undefined> = [
      sceneWrapRef.current,
      monolithLRef.current,
      monolithRRef.current,
      menuBtnRef.current,
      glyphColRef.current,
      heroTitleSpanRef.current,
      heroBodySpanRef.current,
      heroCtaRowRef.current,
      previewCardRef.current,
      playIconRef.current,
      s2TitleRef.current,
      s2BodyRef.current,
      s2ArrowRef.current,
      ...navBtnRefs.current,
      ...wordLetterRefs.current,
      ...captionInnerRefs.current,
      ...s2CardRefs.current,
    ];
    all.forEach(commitAndCancel);
  }, []);

  // Exact Forge Gate Initial Page Load Sequence
  const runHeroEntrance = useCallback((isInitialLoad: boolean) => {
    const base = isInitialLoad ? 0 : 800;

    if (isInitialLoad) {
      animateEl(
        sceneWrapRef.current,
        [{ transform: 'scale(1.3)' }, { transform: 'none' }],
        { delay: 0, duration: 1350, easing: QOUT }
      );
      navBtnRefs.current.forEach((btn, idx) => {
        animateEl(
          btn,
          [{ transform: 'translateY(-110%)' }, { transform: 'none' }],
          { delay: 100 + idx * 100, duration: 300, easing: COUT }
        );
      });
      animateEl(menuBtnRef.current, [{ opacity: 0 }, { opacity: 1 }], {
        delay: 530,
        duration: 200,
        easing: 'linear',
      });
      animateEl(
        glyphColRef.current,
        [
          { opacity: 0, transform: 'translateY(-50%) translateX(10px)' },
          { opacity: 1, transform: 'translateY(-50%) translateX(0px)' },
        ],
        { delay: 600, duration: 400, easing: COUT }
      );
    }

    // Foreground monoliths slide in (right 0ms, left 40ms, 1700ms QOUT)
    animateEl(
      monolithRRef.current,
      [{ transform: 'translateX(45%)' }, { transform: 'none' }],
      { delay: base + 0, duration: 1700, easing: QOUT }
    );
    animateEl(
      monolithLRef.current,
      [{ transform: 'translateX(-45%)' }, { transform: 'none' }],
      { delay: base + 40, duration: 1700, easing: QOUT }
    );

    // Hero title & body masked reveals
    animateEl(
      heroTitleSpanRef.current,
      [
        { transform: 'translateY(-100%)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { delay: base + 390, duration: 950, easing: COUT }
    );
    animateEl(
      heroBodySpanRef.current,
      [
        { transform: 'translateY(100%)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { delay: base + 450, duration: 900, easing: COUT }
    );
    animateEl(
      heroCtaRowRef.current,
      [
        { transform: 'translateY(14px)', opacity: 0 },
        { transform: 'none', opacity: 1 },
      ],
      { delay: base + 520, duration: 480, easing: COUT }
    );

    // Top-right preview card & play icon
    animateEl(previewCardRef.current, [{ opacity: 0 }, { opacity: 1 }], {
      delay: base + 570,
      duration: 260,
      easing: 'linear',
    });
    animateEl(playIconRef.current, [{ opacity: 0 }, { opacity: 1 }], {
      delay: base + 970,
      duration: 230,
      easing: 'linear',
    });

    // Giant 6-letter display word ("LIQUID") in exact [0, 100, 270, 240, 200, 370] order
    wordLetterRefs.current.forEach((letter, idx) => {
      const stagger = WORD_STAGGER_DELAYS[idx] ?? idx * 70;
      animateEl(
        letter,
        [
          { opacity: 0, transform: 'translateY(0.06em)' },
          { opacity: 1, transform: 'none' },
        ],
        { delay: base + 630 + stagger, duration: 450, easing: COUT }
      );
    });

    // Bottom 4 numbered captions
    const captionDelays = [730, 870, 970, 1000];
    captionInnerRefs.current.forEach((cap, idx) => {
      animateEl(
        cap,
        [
          { transform: 'translateY(100%)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { delay: base + (captionDelays[idx] ?? 900), duration: 220, easing: COUT }
      );
    });
  }, []);

  // Trigger initial load sequence 2 frames after mount/fonts ready
  useEffect(() => {
    let cancelled = false;
    const start = () => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (cancelled) return;
          setIsPre(false);
          if (!reducedMotion) {
            lockUntilRef.current = performance.now() + 1450;
            runHeroEntrance(true);
          }
        });
      });
    };

    const failsafe = window.setTimeout(start, 2500);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        window.clearTimeout(failsafe);
        start();
      });
    } else {
      start();
    }

    return () => {
      cancelled = true;
      window.clearTimeout(failsafe);
    };
  }, [reducedMotion, runHeroEntrance]);

  // Exact Forge Gate Transition: State 1 <-> State 2
  const transitionToState = useCallback(
    (target: 1 | 2) => {
      if (stateRef.current === target) return;
      const now = performance.now();
      if (!reducedMotion && now < lockUntilRef.current) return;

      commitAllAnimations();
      if (cancelCameraRef.current) cancelCameraRef.current();

      stateRef.current = target;

      if (reducedMotion) {
        cameraProgressRef.current = target === 2 ? 1 : 0;
        setStageState(target);
        return;
      }

      lockUntilRef.current = now + 2300;
      const vh = window.innerHeight;

      if (target === 2) {
        // 1. Hero Out (t = 0)
        animateEl(
          heroTitleSpanRef.current,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(-100%)', opacity: 0 },
          ],
          { delay: 0, duration: 280, easing: CIN }
        );
        captionInnerRefs.current.forEach((cap, idx) => {
          animateEl(
            cap,
            [
              { transform: 'none', opacity: 1 },
              { transform: 'translateY(100%)', opacity: 0 },
            ],
            { delay: idx * 20, duration: 260, easing: CIN }
          );
        });
        animateEl(
          monolithLRef.current,
          [{ transform: 'none' }, { transform: 'translateX(-51%)' }],
          { delay: 20, duration: 560, easing: CIN }
        );
        animateEl(
          heroBodySpanRef.current,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(100%)', opacity: 0 },
          ],
          { delay: 50, duration: 250, easing: CIN }
        );
        animateEl(
          heroCtaRowRef.current,
          [
            { transform: 'none', opacity: 1 },
            { transform: 'translateY(14px)', opacity: 0 },
          ],
          { delay: 60, duration: 240, easing: CIN }
        );
        animateEl(
          monolithRRef.current,
          [{ transform: 'none' }, { transform: 'translateX(51%)' }],
          { delay: 150, duration: 450, easing: CIN }
        );

        // Giant word drops below .fg-layer bottom + 8px
        const fgRect = fgLayerRef.current?.getBoundingClientRect();
        const firstLetterRect = wordLetterRefs.current[0]?.getBoundingClientRect();
        const dropD =
          fgRect && firstLetterRect ? Math.max(220, fgRect.bottom - firstLetterRect.top + 8) : 340;

        wordLetterRefs.current.forEach((letter, idx) => {
          animateEl(
            letter,
            [{ transform: 'none' }, { transform: `translateY(${dropD}px)` }],
            { delay: idx * 65, duration: 450, easing: CIN }
          );
        });
        animateEl(previewCardRef.current, [{ opacity: 1 }, { opacity: 0 }], {
          delay: 350,
          duration: 130,
          easing: 'linear',
        });

        // 2. Camera Scrub Forward (delay 550ms, duration 1700ms)
        cancelCameraRef.current = runCameraScrub(cameraProgressRef, true, 550, 1700, false);

        // 3. Section 2 In (55-keyframe exponential-settle, base delay 180ms)
        const glideIn = buildGlideSettleKeyframes('in', vh);
        animateEl(s2TitleRef.current, glideIn, { delay: 180 + 0, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[0], glideIn, { delay: 180 + 0, duration: 1800, easing: 'linear' });
        animateEl(s2BodyRef.current, glideIn, { delay: 180 + 100, duration: 1800, easing: 'linear' });
        animateEl(s2ArrowRef.current, glideIn, { delay: 180 + 100, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[1], glideIn, { delay: 180 + 150, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[2], glideIn, { delay: 180 + 300, duration: 1800, easing: 'linear' });

        // 4. Settle at 2300ms
        window.setTimeout(() => {
          if (stateRef.current === 2) setStageState(2);
        }, 2300);
      } else {
        // State 2 -> State 1 Reverse
        setStageState(1);

        // 1. Section 2 Out (mirrored curve, bottom items lead)
        const glideOut = buildGlideSettleKeyframes('out', vh);
        animateEl(s2BodyRef.current, glideOut, { delay: 0, duration: 1800, easing: 'linear' });
        animateEl(s2ArrowRef.current, glideOut, { delay: 0, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[2], glideOut, { delay: 0, duration: 1800, easing: 'linear' });
        animateEl(s2TitleRef.current, glideOut, { delay: 100, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[1], glideOut, { delay: 150, duration: 1800, easing: 'linear' });
        animateEl(s2CardRefs.current[0], glideOut, { delay: 300, duration: 1800, easing: 'linear' });

        // 2. Camera Scrub Backward (delay 200ms, duration 1700ms)
        cancelCameraRef.current = runCameraScrub(cameraProgressRef, false, 200, 1700, false);

        // 3. Hero Replay (+800ms base offset)
        runHeroEntrance(false);
      }
    },
    [commitAllAnimations, reducedMotion, runHeroEntrance]
  );

  // Wheel, Touch, and Keyboard discrete navigation (disabled when Workbench or Drawer is open)
  useEffect(() => {
    if (simulatorOpen || inspectorOpen) return;

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= 4) return;
      e.preventDefault();
      if (e.deltaY > 4) transitionToState(2);
      else if (e.deltaY < -4) transitionToState(1);
    };

    const onTouchStart = (e: TouchEvent) => {
      touchStartYRef.current = e.touches[0]?.clientY ?? null;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (touchStartYRef.current === null) return;
      const dy = touchStartYRef.current - (e.touches[0]?.clientY ?? touchStartYRef.current);
      if (Math.abs(dy) > 30) {
        e.preventDefault();
        if (dy > 30) transitionToState(2);
        else transitionToState(1);
        touchStartYRef.current = null;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        transitionToState(2);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        transitionToState(1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectorOpen, simulatorOpen, transitionToState]);

  const openPoolInSimulator = (pool: DexPool) => {
    setSelectedPool(pool);
    setSimulatorOpen(true);
  };

  const featuredPools = pools.slice(0, 3);

  const handleNavClick = (item: (typeof NAV_ITEMS)[number]) => {
    if (item === 'Stage') transitionToState(1);
    if (item === 'Pools') transitionToState(2);
    if (item === 'Simulator') setSimulatorOpen(true);
    if (item === 'API Proof' || item === 'CMC Key') setInspectorOpen(true);
  };

  const glyphIcons = [
    { icon: Scales, label: 'Impermanent Loss Math', action: () => setSimulatorOpen(true) },
    { icon: ChartLineUp, label: 'Historical OHLCV Replay', action: () => setSimulatorOpen(true) },
    { icon: Coins, label: 'Live DEX Pools', action: () => transitionToState(2) },
    { icon: Gauge, label: 'Concentrated Liquidity', action: () => setSimulatorOpen(true) },
    { icon: Database, label: 'CMC DEX v4 API', action: () => setInspectorOpen(true) },
    { icon: ShieldCheck, label: 'Verifiable Responses', action: () => setInspectorOpen(true) },
    { icon: Cpu, label: 'Zero Slippage Audit', action: () => setSimulatorOpen(true) },
  ];

  return (
    <>
      <div
        ref={stageRef}
        className={`fg-stage ${isPre ? 'pre' : ''} ${stageState === 2 ? 'is-s2' : ''} ${
          reducedMotion ? 'rm' : ''
        }`}
      >
        {/* 1. Background 3D Architectural Liquidity Vault Canvas */}
        <div ref={sceneWrapRef} className="fg-scene-wrap">
          <ArchitecturalSceneCanvas
            cameraProgressRef={cameraProgressRef}
            reducedMotion={reducedMotion}
          />
        </div>

        {/* 2. Atmospheric Alabaster Edge Shade */}
        <div className="fg-shade" />

        {/* 3. Foreground 3-Layer Sandwich: Giant "LIQUID" Word Behind Split Monoliths */}
        <div ref={fgLayerRef} className="fg-layer">
          <div className="fg-word" aria-hidden="true">
            {DISPLAY_WORD.map((char, idx) => (
              <span
                key={idx}
                ref={(el) => {
                  wordLetterRefs.current[idx] = el;
                }}
              >
                {char}
              </span>
            ))}
          </div>
          <ForegroundMonoliths leftRef={monolithLRef} rightRef={monolithRRef} />
        </div>

        {/* 4. Stationary Top Header */}
        <header className="fg-header">
          <button
            type="button"
            className="fg-logo"
            onClick={() => transitionToState(1)}
          >
            <svg width="24" height="24" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <rect width="64" height="64" rx="14" fill="#0B1320" />
              <path d="M18 44L32 16L46 44H38.5L32 30.5L25.5 44H18Z" fill="#F3F5F8" />
              <circle cx="32" cy="44" r="4.5" fill="#1B56B8" />
            </svg>
            <span>LP Reality Check</span>
          </button>

          <nav aria-label="Primary">
            <ul className="fg-nav">
              {NAV_ITEMS.map((item, idx) => (
                <li key={item}>
                  <button
                    type="button"
                    ref={(el) => {
                      navBtnRefs.current[idx] = el;
                    }}
                    className={
                      (item === 'Stage' && stageState === 1) ||
                      (item === 'Pools' && stageState === 2)
                        ? 'is-active'
                        : ''
                    }
                    onClick={() => handleNavClick(item)}
                  >
                    {item}
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          <div className="fg-header-actions">
            <button
              type="button"
              className="fg-status-pill"
              onClick={() => setInspectorOpen(true)}
              title="Open CoinMarketCap Live API Inspector"
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: '50%',
                  background: poolsLive || globalMetrics.isLive ? '#0D9488' : '#D97706',
                }}
              />
              {apiHealth.mode === 'pro' ? 'CMC PRO' : 'KEYLESS'} · {traces.length} calls
            </button>

            <button
              ref={menuBtnRef}
              type="button"
              className="fg-menu-btn"
              onClick={() => setInspectorOpen(true)}
              aria-label="Open API settings and trace drawer"
            >
              <span />
              <span />
            </button>
          </div>
        </header>

        {/* 5. Stationary Left Vertical Glyph Column (7 Phosphor Icons) */}
        <aside ref={glyphColRef} className="fg-glyphs" aria-label="Quick tools">
          {glyphIcons.map(({ icon: Icon, label, action }) => (
            <button
              key={label}
              type="button"
              className="fg-glyph-item"
              onClick={action}
              title={label}
              aria-label={label}
            >
              <Icon size={17} weight="duotone" />
            </button>
          ))}
        </aside>

        {/* 6. State 1 (Hero) UI */}
        <main className="fg-ui">
          <section className="fg-hero-copy">
            <h1 className="fg-hero-title fg-mask">
              <span ref={heroTitleSpanRef}>
                Did your LP fees
                <br />
                actually beat HODL
              </span>
            </h1>

            <p className="fg-hero-body fg-mask">
              <span ref={heroBodySpanRef}>
                Replay any decentralized liquidity pool against real CoinMarketCap historical data.
                Measure exact Impermanent Loss against collected trading fees before deploying capital.
              </span>
            </p>

            <div ref={heroCtaRowRef} className="fg-hero-cta-row">
              <button
                type="button"
                className="fg-btn-primary"
                onClick={() => setSimulatorOpen(true)}
              >
                Launch LP Replay
                <ArrowUpRight size={16} weight="bold" />
              </button>
              <button
                type="button"
                className="fg-status-pill"
                onClick={() => setInspectorOpen(true)}
              >
                <Key size={13} />
                {apiHealth.mode === 'pro' ? 'API Key Connected' : 'Connect CMC Key'}
              </button>
            </div>
          </section>

          {/* Top-Right Live Replay Preview Card (Forge Gate Video Card Slot) */}
          <button
            ref={previewCardRef}
            type="button"
            className="fg-preview-card text-left"
            onClick={() => openPoolInSimulator(selectedPool)}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono-data text-[10px] font-semibold uppercase tracking-wider text-[#1B56B8]">
                Live Pool Replay
              </span>
              <span
                ref={playIconRef}
                className="fg-play-icon grid h-7 w-7 place-items-center rounded-full bg-[#0B1320] text-white"
              >
                <Play size={12} weight="fill" />
              </span>
            </div>
            <div className="mt-2 text-sm font-semibold text-[#0B1320]">{selectedPool.name}</div>
            <div className="text-[11px] text-slate-500">
              {selectedPool.dexName} · {selectedPool.networkName}
            </div>
            <div className="font-mono-data mt-3 flex items-baseline justify-between border-t border-slate-200 pt-2 text-xs">
              <span className="font-semibold text-teal-700">
                {selectedPool.estimatedApr.toFixed(1)}% Est. APR
              </span>
              <span className="text-slate-500">{formatUsd(selectedPool.liquidityUsd, true)} TVL</span>
            </div>
          </button>

          {/* Bottom 4 Numbered Captions (Live CMC Market Metrics) */}
          <div className="fg-captions">
            <div className="fg-caption-item">
              <div
                ref={(el) => {
                  captionInnerRefs.current[0] = el;
                }}
                className="fg-caption-inner"
              >
                <div className="fg-caption-num">{formatUsd(globalMetrics.defiVolume24h, true)}</div>
                <div className="fg-caption-label">01 · Global 24h DeFi volume via CMC</div>
              </div>
            </div>

            <div className="fg-caption-item">
              <div
                ref={(el) => {
                  captionInnerRefs.current[1] = el;
                }}
                className="fg-caption-inner"
              >
                <div className="fg-caption-num">{formatUsd(globalMetrics.defiMarketCap, true)}</div>
                <div className="fg-caption-label">02 · Live DeFi sector market cap</div>
              </div>
            </div>

            <div className="fg-caption-item">
              <div
                ref={(el) => {
                  captionInnerRefs.current[2] = el;
                }}
                className="fg-caption-inner"
              >
                <div className="fg-caption-num">
                  {globalMetrics.fearGreedValue} · {globalMetrics.fearGreedLabel}
                </div>
                <div className="fg-caption-label">03 · CMC Fear &amp; Greed regime</div>
              </div>
            </div>

            <div className="fg-caption-item">
              <div
                ref={(el) => {
                  captionInnerRefs.current[3] = el;
                }}
                className="fg-caption-inner"
              >
                <div className="fg-caption-num">{pools.length} Pools</div>
                <div className="fg-caption-label">04 · Live DEX liquidity pairs indexed</div>
              </div>
            </div>
          </div>
        </main>

        {/* 7. State 2 (Section 2: 55-Keyframe Exponential-Settle Pool Showcase) */}
        <section className="fg-s2" aria-label="Featured DEX Pools">
          <div className="fg-s2-left">
            <h2 ref={s2TitleRef} className="fg-s2-title">
              High APR hides
              <br />
              divergent loss
            </h2>
            <p ref={s2BodyRef} className="fg-s2-body">
              Select any live decentralized pool to simulate full range or concentrated liquidity
              against real CoinMarketCap OHLCV candles. Inspect exact fee income, days in range,
              and net alpha versus 50/50 HODL.
            </p>
            <button
              ref={s2ArrowRef}
              type="button"
              className="fg-s2-arrow"
              onClick={() => setSimulatorOpen(true)}
            >
              Open Full Simulator
              <ArrowUpRight size={18} weight="bold" className="text-[#1B56B8]" />
            </button>
          </div>

          <div className="fg-s2-cards">
            {featuredPools.map((pool, idx) => (
              <button
                key={pool.id}
                ref={(el) => {
                  s2CardRefs.current[idx] = el;
                }}
                type="button"
                className="fg-pool-card"
                onClick={() => openPoolInSimulator(pool)}
              >
                {/* Subtle geometric architectural art layer that zooms 1.05x on hover (.9s ease-out) */}
                <div className="fg-pool-card-art" aria-hidden="true">
                  <svg
                    viewBox="0 0 240 280"
                    preserveAspectRatio="none"
                    style={{ width: '100%', height: '100%' }}
                  >
                    <rect width="240" height="280" fill="#FFFFFF" />
                    <path
                      d={
                        idx === 0
                          ? 'M0 210 Q 90 120 240 165 L 240 280 L 0 280 Z'
                          : idx === 1
                            ? 'M0 190 Q 120 110 240 140 L 240 280 L 0 280 Z'
                            : 'M0 220 Q 110 155 240 120 L 240 280 L 0 280 Z'
                      }
                      fill={idx === 1 ? '#E6F4F1' : '#EBF2FC'}
                    />
                    <path
                      d={
                        idx === 0
                          ? 'M0 210 Q 90 120 240 165'
                          : idx === 1
                            ? 'M0 190 Q 120 110 240 140'
                            : 'M0 220 Q 110 155 240 120'
                      }
                      fill="none"
                      stroke={idx === 1 ? '#0D9488' : '#1B56B8'}
                      strokeWidth="2"
                      strokeOpacity="0.45"
                    />
                  </svg>
                </div>

                <div className="fg-pool-card-content">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono-data rounded-md bg-[#F3F5F8] px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {pool.networkName}
                      </span>
                      <Flame
                        size={16}
                        weight="duotone"
                        className={idx === 1 ? 'text-teal-600' : 'text-[#1B56B8]'}
                      />
                    </div>
                    <div className="mt-3 text-base font-semibold text-[#0B1320]">{pool.name}</div>
                    <div className="text-xs text-slate-500">{pool.dexName}</div>
                  </div>

                  <div>
                    <div className="font-mono-data text-2xl font-semibold text-[#1B56B8]">
                      {pool.estimatedApr.toFixed(1)}%
                    </div>
                    <div className="text-[11px] font-medium text-slate-500">
                      Est. Fee APR · TVL {formatUsd(pool.liquidityUsd, true)}
                    </div>
                    <div className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#0B1320]">
                      Replay Pool
                      <ArrowUpRight size={14} />
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Bottom Scroll Cue */}
        <button
          type="button"
          className="fg-scroll-cue"
          onClick={() => transitionToState(stageState === 1 ? 2 : 1)}
        >
          <ArrowDown
            size={12}
            style={{
              transform: stageState === 2 ? 'rotate(180deg)' : 'none',
              transition: 'transform 0.4s ease',
            }}
          />
          {stageState === 1 ? 'Scroll to inspect live pools' : 'Scroll up for Hero stage'}
        </button>
      </div>

      {/* Interactive LP Reality Check Workbench */}
      <SimulatorWorkbench
        open={simulatorOpen}
        onClose={() => setSimulatorOpen(false)}
        pools={pools}
        selectedPool={selectedPool}
        onSelectPool={setSelectedPool}
        onPoolsLoaded={(nextPools, live) => {
          setPools(nextPools);
          setPoolsLive(live);
        }}
        onOpenInspector={() => setInspectorOpen(true)}
      />

      {/* Live CoinMarketCap API Proof & Key Settings Drawer */}
      <ApiInspectorDrawer
        open={inspectorOpen}
        onClose={() => setInspectorOpen(false)}
        traces={traces}
        apiMode={apiHealth.mode}
        hasEnvKey={apiHealth.hasEnvKey}
        onKeyUpdated={loadLiveData}
      />
    </>
  );
}
