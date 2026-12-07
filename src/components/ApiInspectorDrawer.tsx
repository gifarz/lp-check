import { useEffect, useState } from 'react';
import {
  ArrowsClockwise,
  Check,
  CheckCircle,
  Code,
  Copy,
  ShieldCheck,
  TerminalWindow,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type { ApiTraceEntry } from '../types/cmc';

interface ApiInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
  traces: ApiTraceEntry[];
  apiMode: 'pro' | 'keyless';
  hasEnvKey: boolean;
  onRefresh: () => void;
}

export function ApiInspectorDrawer({
  open,
  onClose,
  traces,
  apiMode,
  hasEnvKey,
  onRefresh,
}: ApiInspectorDrawerProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const copyCurl = async (t: ApiTraceEntry) => {
    const cmd =
      t.mode === 'pro'
        ? `curl -sH "X-CMC_PRO_API_KEY: $CMC_API_KEY" -H "Accept: application/json" "${t.endpoint}"`
        : `curl -sH "Accept: application/json" "${t.endpoint}"`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedId(t.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === t.id ? null : prev)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const totalCredits = traces.reduce((acc, t) => acc + (t.creditCount ?? 0), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="CoinMarketCap Live API Inspector"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-white/10 dark:bg-[#1F1F1F]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <TerminalWindow size={20} weight="duotone" className="text-[#1B56B8] dark:text-[#60A5FA]" />
            <div>
              <h2 className="text-base font-semibold text-[#0B1320] dark:text-slate-100">
                CoinMarketCap Live API Inspector
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verifiable endpoint receipts, credit counts, and copyable curl proofs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-slate-400 hover:text-slate-900 dark:border-white/10 dark:text-slate-300 dark:hover:border-white/30 dark:hover:text-white"
            aria-label="Close API Inspector"
          >
            <X size={18} />
          </button>
        </div>

        {/* Server-Side Environment Connection Status (Read-Only) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-[#F3F5F8] px-5 py-3.5 dark:border-white/10 dark:bg-[#181818]">
          <div className="flex items-center gap-2">
            <ShieldCheck size={17} weight="duotone" className="text-[#1B56B8] dark:text-[#60A5FA]" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-[#0B1320] dark:text-slate-100">
                  Server Proxy Connection
                </span>
                <span
                  className={`font-mono-data rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                    apiMode === 'pro'
                      ? 'bg-teal-100 text-teal-800 dark:bg-teal-500/20 dark:text-teal-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                  }`}
                >
                  {hasEnvKey ? 'CMC PRO (.env)' : 'KEYLESS PUBLIC API'}
                </span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                Authenticated server side via <code className="font-mono-data">CMC_API_KEY</code> on <code className="font-mono-data">/api/cmc/*</code>.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1320] transition-colors hover:border-[#1B56B8] hover:text-[#1B56B8] dark:border-white/15 dark:bg-[#272727] dark:text-slate-100 dark:hover:border-[#60A5FA] dark:hover:text-[#60A5FA]"
          >
            <ArrowsClockwise size={14} />
            Refresh
          </button>
        </div>

        {/* Endpoint Trace Log */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Live Request Trace ({traces.length})
            </span>
            <span className="font-mono-data text-[11px] text-slate-400 dark:text-slate-500">
              {totalCredits > 0 ? `${totalCredits} credits used · ` : ''}45s edge cache
            </span>
          </div>

          {traces.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-[#272727] dark:text-slate-400">
              No requests recorded yet. Open a pool to see live CMC API calls.
            </div>
          ) : (
            <div className="space-y-2.5">
              {traces.map((t) => {
                const isOk = t.status >= 200 && t.status < 300;
                const isOpen = expandedIds.has(t.id);
                const isCopied = copiedId === t.id;
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300 dark:border-white/10 dark:bg-[#272727] dark:hover:border-white/20"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isOk ? (
                            <CheckCircle size={15} weight="fill" className="shrink-0 text-teal-600 dark:text-teal-400" />
                          ) : (
                            <WarningCircle size={15} weight="fill" className="shrink-0 text-amber-600 dark:text-amber-400" />
                          )}
                          <span className="truncate text-xs font-semibold text-[#0B1320] dark:text-slate-100">
                            {t.summary}
                          </span>
                        </div>
                        <div className="font-mono-data mt-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
                          GET {t.endpoint}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`font-mono-data rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isOk
                              ? 'bg-teal-50 text-teal-700 dark:bg-teal-500/20 dark:text-teal-300'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300'
                          }`}
                        >
                          {t.status || 'ERR'} · {t.mode.toUpperCase()}
                        </span>
                        <span className="font-mono-data text-[10px] text-slate-400 dark:text-slate-500">
                          {t.latencyMs}ms
                          {typeof t.creditCount === 'number' ? ` · ${t.creditCount} cr` : ''}
                          {t.cached ? ' · cached' : ''}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => toggleExpanded(t.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1B56B8] hover:underline dark:text-[#60A5FA]"
                        >
                          <Code size={13} />
                          {isOpen ? 'Hide JSON' : 'Inspect JSON'}
                        </button>
                        <button
                          type="button"
                          onClick={() => copyCurl(t)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-[#1B56B8] dark:text-slate-300 dark:hover:text-[#60A5FA]"
                        >
                          {isCopied ? <Check size={13} className="text-teal-600" /> : <Copy size={13} />}
                          {isCopied ? 'Copied curl' : 'Copy curl'}
                        </button>
                      </div>
                      {t.cmcTimestamp && (
                        <span className="font-mono-data text-[10px] text-slate-400 dark:text-slate-500">
                          {t.cmcTimestamp.replace('T', ' ').slice(0, 19)}Z
                        </span>
                      )}
                    </div>

                    {isOpen && (
                      <pre className="font-mono-data mt-2 max-h-56 overflow-auto rounded-lg bg-[#0B1320] p-3 text-[11px] leading-relaxed text-slate-100 dark:bg-[#121212]">
                        {JSON.stringify(t.samplePayload, null, 2)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
