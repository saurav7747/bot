import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Search, Trash2 } from 'lucide-react';
import type { LogEntry, LogLevel } from '../types';

interface LogsViewProps {
  logs: LogEntry[];
  onClear: () => void;
}

type LevelFilter = 'all' | LogLevel;

const FILTERS: Array<{ id: LevelFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'info', label: 'Info' },
  { id: 'success', label: 'Success' },
  { id: 'warn', label: 'Warnings' },
  { id: 'error', label: 'Errors' },
];

function getLevelStyle(level: LogLevel): string {
  if (level === 'error') return 'text-red-400';
  if (level === 'warn') return 'text-amber-300';
  if (level === 'success') return 'text-emerald-400';
  return 'text-sky-300';
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return '--:--:--';
  }
}

export function LogsView({ logs, onClear }: LogsViewProps) {
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [query, setQuery] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [copied, setCopied] = useState(false);
  const endRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((entry) => {
      if (filter !== 'all' && entry.level !== filter) return false;
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        entry.source.toLowerCase().includes(q)
      );
    });
  }, [logs, filter, query]);

  useEffect(() => {
    if (autoScroll) {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [filtered.length, autoScroll]);

  const handleCopy = async () => {
    const text = filtered
      .map((l) => `[${formatTime(l.timestamp)}] [${l.level.toUpperCase()}] [${l.source}] ${l.message}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in some embedded contexts
    }
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="flex flex-col gap-3 border-b border-slate-200 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`h-9 cursor-pointer rounded-md px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-56 sm:flex-none">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search logs..."
              aria-label="Search logs"
              className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <button
            type="button"
            onClick={() => setAutoScroll((v) => !v)}
            className={`h-10 cursor-pointer rounded-lg border px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              autoScroll
                ? 'border-emerald-800 bg-emerald-50 text-emerald-900'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            Auto-scroll {autoScroll ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={handleCopy}
            disabled={filtered.length === 0}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
            {copied ? 'Copied' : 'Copy'}
          </button>

          <button
            type="button"
            onClick={onClear}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
      </div>

      <div className="log-scroll h-[56vh] min-h-[320px] overflow-y-auto bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100 sm:h-[62vh]">
        {filtered.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
            <p className="text-sm font-medium text-slate-300">No matching logs</p>
            <p className="mt-1 text-xs text-slate-500">
              Try changing the level filter or clearing your search text.
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            {filtered.map((entry) => (
              <div key={entry.id} className="grid grid-cols-1 gap-0.5 border-b border-slate-800/70 pb-1.5 sm:grid-cols-[76px_64px_64px_1fr] sm:gap-3">
                <span className="tabular-nums text-slate-500">{formatTime(entry.timestamp)}</span>
                <span className={`font-semibold uppercase ${getLevelStyle(entry.level)}`}>
                  {entry.level}
                </span>
                <span className="text-slate-400">{entry.source}</span>
                <span className="break-words text-slate-100">{entry.message}</span>
              </div>
            ))}
            <div ref={endRef} />
          </div>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
        <span className="tabular-nums">
          Showing {filtered.length} of {logs.length} log entries
        </span>
        <span>Sensitive patterns are redacted automatically</span>
      </div>
    </section>
  );
}
