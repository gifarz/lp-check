import { useEffect, useState } from 'react';
import { Code, Key, X, CheckCircle, WarningCircle, TerminalWindow } from '@phosphor-icons/react';
import type { ApiTraceEntry } from '../types/cmc';
import { getSavedCmcKey, saveCmcKey } from '../lib/cmcClient';

interface ApiInspectorDrawerProps {
  open: boolean;
  onClose: () => void;
  traces: ApiTraceEntry[];
  apiMode: 'pro' | 'keyless';
  hasEnvKey: boolean;
  onKeyUpdated: () => void;
}

export function ApiInspectorDrawer({
  open,
  onClose,
  traces,
  apiMode,
  hasEnvKey,
  onKeyUpdated,
}: ApiInspectorDrawerProps) {
  const [keyInput, setKeyInput] = useState(() => getSavedCmcKey());
  const [savedMsg, setSavedMsg] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());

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

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    saveCmcKey(keyInput);
    setSavedMsg(keyInput.trim() ? 'API key saved locally. Re-fetching live CMC data.' : 'Cleared local key.');
    onKeyUpdated();
    window.setTimeout(() => setSavedMsg(''), 3500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="CoinMarketCap Live API Inspector"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <TerminalWindow size={20} weight="duotone" className="text-[#1B56B8]" />
            <div>
              <h2 className="text-base font-semibold text-[#0B1320]">
                CoinMarketCap Live API Inspector
              </h2>
              <p className="text-xs text-slate-500">
                Real endpoint traces, latency, and response proofs
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:border-slate-400 hover:text-slate-900"
            aria-label="Close API Inspector"
          >
            <X size={18} />
          </button>
        </div>

        {/* API Key Config Box */}
        <div className="border-b border-slate-200 bg-[#F3F5F8] px-5 py-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1320]">
              <Key size={15} className="text-[#1B56B8]" />
              CMC API Connection
            </span>
            <span
              className={`font-mono-data rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                apiMode === 'pro'
                  ? 'bg-teal-100 text-teal-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {apiMode === 'pro'
                ? hasEnvKey
                  ? 'PRO API (.env.local)'
                  : 'PRO API (Browser Key)'
                : 'KEYLESS PUBLIC API'}
            </span>
          </div>

          <form onSubmit={handleSave} className="flex gap-2">
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Paste your CMC Startup / Pro API key..."
              className="font-mono-data flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#1B56B8] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#0B1320] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1B56B8]"
            >
              Connect
            </button>
          </form>
          {savedMsg && <p className="mt-1.5 text-xs text-teal-700">{savedMsg}</p>}
          <p className="mt-1.5 text-[11px] text-slate-500">
            Stored only in this browser session and forwarded securely via the <code className="font-mono-data">/api/cmc/*</code> proxy. Never committed to git.
          </p>
        </div>

        {/* Endpoint Trace Log */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Live Request Trace ({traces.length})
            </span>
            <span className="font-mono-data text-[11px] text-slate-400">
              45s local cache active
            </span>
          </div>

          {traces.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-xs text-slate-500">
              No requests recorded yet. Open a pool to see live CMC API calls.
            </div>
          ) : (
            <div className="space-y-2.5">
              {traces.map((t) => {
                const isOk = t.status >= 200 && t.status < 300;
                const isOpen = expandedIds.has(t.id);
                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          {isOk ? (
                            <CheckCircle size={15} weight="fill" className="shrink-0 text-teal-600" />
                          ) : (
                            <WarningCircle size={15} weight="fill" className="shrink-0 text-amber-600" />
                          )}
                          <span className="truncate text-xs font-semibold text-[#0B1320]">
                            {t.summary}
                          </span>
                        </div>
                        <div className="font-mono-data mt-1 truncate text-[11px] text-slate-500">
                          GET {t.endpoint}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <span
                          className={`font-mono-data rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            isOk ? 'bg-teal-50 text-teal-700' : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {t.status || 'ERR'} · {t.mode.toUpperCase()}
                        </span>
                        <span className="font-mono-data text-[10px] text-slate-400">
                          {t.latencyMs}ms {t.cached ? '· cached' : ''}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleExpanded(t.id)}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-[#1B56B8] hover:underline"
                    >
                      <Code size={13} />
                      {isOpen ? 'Hide JSON response' : 'Inspect JSON response'}
                    </button>

                    {isOpen && (
                      <pre className="font-mono-data mt-2 max-h-56 overflow-auto rounded-lg bg-[#0B1320] p-3 text-[11px] leading-relaxed text-slate-100">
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
