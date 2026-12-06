import { useState } from 'react';
import type { SimulationDayPoint } from '../types/cmc';
import { formatPct, formatUsd } from '../lib/ilMath';

interface EquityCurveChartProps {
  daily: SimulationDayPoint[];
  baseSymbol: string;
}

export function EquityCurveChart({ daily, baseSymbol }: EquityCurveChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (daily.length < 2) {
    return (
      <div className="flex h-64 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Select a pool to render the equity replay curve.
      </div>
    );
  }

  const W = 760;
  const H = 290;
  const padL = 62;
  const padR = 18;
  const padT = 20;
  const padB = 34;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const allValues = daily.flatMap((d) => [
    d.lpWithFeesValue,
    d.hodl5050Value,
    d.lpNoFeeValue,
    d.hodl100BaseValue,
  ]);
  const minVal = Math.min(...allValues) * 0.97;
  const maxVal = Math.max(...allValues) * 1.03;
  const span = Math.max(1, maxVal - minVal);

  const xOf = (i: number) => padL + (i / (daily.length - 1)) * plotW;
  const yOf = (v: number) => padT + plotH - ((v - minVal) / span) * plotH;

  const toPath = (getter: (d: SimulationDayPoint) => number) =>
    daily
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(getter(d)).toFixed(1)}`)
      .join(' ');

  const lpNetPath = toPath((d) => d.lpWithFeesValue);
  const hodl50Path = toPath((d) => d.hodl5050Value);
  const lpNoFeePath = toPath((d) => d.lpNoFeeValue);
  const hodl100Path = toPath((d) => d.hodl100BaseValue);

  const activeIdx = hoverIdx !== null ? hoverIdx : daily.length - 1;
  const activePoint = daily[activeIdx];

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    value: minVal + t * span,
    y: yOf(minVal + t * span),
  }));

  const xTickIndices = [0, Math.floor(daily.length * 0.33), Math.floor(daily.length * 0.66), daily.length - 1];

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#1B56B8]" />
            LP + Fees (Net)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#0B1320]" />
            50/50 HODL
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#C83E3B]" />
            LP Before Fees (Pure IL)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#94A3B8]" />
            100% {baseSymbol} HODL
          </span>
        </div>

        <div className="font-mono-data text-xs text-slate-500">
          {activePoint.date} · Spot {formatUsd(activePoint.price)} ·{' '}
          <span className={activePoint.inRange ? 'text-teal-700' : 'text-amber-700'}>
            {activePoint.inRange ? 'In Range' : 'Out of Range'}
          </span>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            const norm = Math.max(0, Math.min(1, (relX - padL) / plotW));
            setHoverIdx(Math.round(norm * (daily.length - 1)));
          }}
        >
          {/* Out of range vertical shading */}
          {daily.map((d, i) => {
            if (d.inRange || i === daily.length - 1) return null;
            const x1 = xOf(i);
            const x2 = xOf(i + 1);
            return (
              <rect
                key={`oor-${i}`}
                x={x1}
                y={padT}
                width={Math.max(1, x2 - x1)}
                height={plotH}
                fill="rgba(217, 119, 6, 0.08)"
              />
            );
          })}

          {/* Horizontal Grid & Y-Axis Labels */}
          {yTicks.map((t, idx) => (
            <g key={idx}>
              <line
                x1={padL}
                y1={t.y}
                x2={W - padR}
                y2={t.y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={t.y + 4}
                textAnchor="end"
                fill="#64748B"
                fontSize="11"
                fontFamily="Geist Mono, monospace"
              >
                {formatUsd(t.value, true)}
              </text>
            </g>
          ))}

          {/* X-Axis Dates */}
          {xTickIndices.map((idx) => (
            <text
              key={`x-${idx}`}
              x={xOf(idx)}
              y={H - 10}
              textAnchor="middle"
              fill="#64748B"
              fontSize="11"
              fontFamily="Geist Mono, monospace"
            >
              {daily[idx].date.slice(5)}
            </text>
          ))}

          {/* 100% Base Asset HODL */}
          <path d={hodl100Path} fill="none" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="4 4" />

          {/* LP Before Fees (Pure IL) */}
          <path d={lpNoFeePath} fill="none" stroke="#C83E3B" strokeWidth="1.75" strokeDasharray="2 3" />

          {/* 50/50 HODL */}
          <path d={hodl50Path} fill="none" stroke="#0B1320" strokeWidth="2.2" />

          {/* LP + Fees (Net) */}
          <path d={lpNetPath} fill="none" stroke="#1B56B8" strokeWidth="2.8" />

          {/* Active Crosshair */}
          <line
            x1={xOf(activeIdx)}
            y1={padT}
            x2={xOf(activeIdx)}
            y2={padT + plotH}
            stroke="#1B56B8"
            strokeOpacity="0.35"
            strokeWidth="1"
            strokeDasharray="3 3"
          />
          <circle cx={xOf(activeIdx)} cy={yOf(activePoint.lpWithFeesValue)} r="4.5" fill="#1B56B8" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx={xOf(activeIdx)} cy={yOf(activePoint.hodl5050Value)} r="4" fill="#0B1320" stroke="#FFFFFF" strokeWidth="1.5" />
          <circle cx={xOf(activeIdx)} cy={yOf(activePoint.lpNoFeeValue)} r="3.5" fill="#C83E3B" stroke="#FFFFFF" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Live Hover Readout Strip */}
      <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-100 pt-3 sm:grid-cols-4">
        <div>
          <div className="text-[11px] font-medium text-slate-500">LP + Fees</div>
          <div className="font-mono-data text-sm font-semibold text-[#1B56B8]">
            {formatUsd(activePoint.lpWithFeesValue)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500">50/50 HODL</div>
          <div className="font-mono-data text-sm font-semibold text-[#0B1320]">
            {formatUsd(activePoint.hodl5050Value)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500">Cumulative Fees</div>
          <div className="font-mono-data text-sm font-semibold text-teal-700">
            +{formatUsd(activePoint.cumulativeFees)}
          </div>
        </div>
        <div>
          <div className="text-[11px] font-medium text-slate-500">Impermanent Loss</div>
          <div className="font-mono-data text-sm font-semibold text-[#C83E3B]">
            {formatUsd(activePoint.ilUsd)} ({formatPct(activePoint.ilPct)})
          </div>
        </div>
      </div>
    </div>
  );
}
