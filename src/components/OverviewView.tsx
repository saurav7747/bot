import { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Clock,
  Play,
  RefreshCw,
  Square,
  Wifi,
} from 'lucide-react';
import type {
  BotConfig,
  BotConnectionState,
  BotStatusSnapshot,
  LogEntry,
  TelemetryPoint,
  ViewTab,
} from '../types';
import { SwitchRow } from './SwitchRow';
import { TelemetryChart } from './TelemetryChart';

interface OverviewViewProps {
  status: BotStatusSnapshot;
  config: BotConfig;
  logs: LogEntry[];
  telemetry: TelemetryPoint[];
  busyAction: string | null;
  onStart: () => void;
  onStop: () => void;
  onReconnect: () => void;
  onCheckServer: () => void;
  onToggle: (key: 'autoReconnect' | 'highLoadProtection' | 'serverPermitsAutomation', value: boolean) => void;
  onNavigate: (tab: ViewTab) => void;
}

function formatSecondsRemaining(isoTime: string | null, nowMs: number): number {
  if (!isoTime) return 0;
  const target = new Date(isoTime).getTime();
  return Math.max(0, Math.ceil((target - nowMs) / 1000));
}

function formatUptime(connectedAt: string | null, nowMs: number): string {
  if (!connectedAt) return '—';
  const elapsed = Math.max(0, Math.floor((nowMs - new Date(connectedAt).getTime()) / 1000));
  const hrs = Math.floor(elapsed / 3600);
  const mins = Math.floor((elapsed % 3600) / 60);
  const secs = elapsed % 60;
  if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

function getStateTextColor(state: BotConnectionState): string {
  if (state === 'connected') return 'text-emerald-700';
  if (state === 'error') return 'text-red-700';
  if (state === 'cooldown' || state === 'reconnecting' || state === 'overloaded_paused' || state === 'waiting_recovery' || state === 'connecting' || state === 'disconnecting') {
    return 'text-amber-700';
  }
  return 'text-slate-700';
}

function getLogLevelColor(level: LogEntry['level']): string {
  if (level === 'error') return 'text-red-400';
  if (level === 'warn') return 'text-amber-300';
  if (level === 'success') return 'text-emerald-400';
  return 'text-slate-300';
}

function formatTimeShort(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return '--:--:--';
  }
}

export function OverviewView({
  status,
  config,
  logs,
  telemetry,
  busyAction,
  onStart,
  onStop,
  onReconnect,
  onCheckServer,
  onToggle,
  onNavigate,
}: OverviewViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const cooldownSec = formatSecondsRemaining(status.cooldownUntil, nowMs);
  const nextRetrySec = formatSecondsRemaining(status.nextRetryAt, nowMs);
  const isBusy = busyAction !== null;
  const isActive = status.state === 'connected' || status.state === 'connecting' || status.state === 'reconnecting';
  const canStart = !isActive && !status.activeBotPresent && cooldownSec === 0 && !isBusy;
  const canStop = (status.activeBotPresent || status.state !== 'stopped') && !isBusy;
  const canReconnect = !isBusy && config.host.length > 0;
  const recentLogs = logs.slice(-6).reverse();

  return (
    <div className="space-y-6">
      {/* First-run prompt when server IP is not configured */}
      {!config.host && (
        <section className="rounded-xl border border-slate-300 bg-white p-5">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Set up your Minecraft server first</h2>
              <p className="mt-1 text-sm text-slate-600">
                Enter your offline-mode Java server IP, port, and bot username in Settings to get started.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 whitespace-nowrap"
            >
              Open Settings
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Primary Control Surface */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
              <span>Offline-mode Java Edition</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{config.version === 'auto' ? 'Auto version' : config.version}</span>
              {status.serverVersion && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">Detected {status.serverVersion}</span>
                </>
              )}
            </div>
            <h2 className="mt-1.5 truncate text-2xl font-bold tracking-tight text-slate-900">
              {config.host ? `${config.host}:${config.port}` : 'No server configured'}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Username: <span className="font-mono font-medium text-slate-900">{config.username}</span>
              {status.state === 'connected' && (
                <>
                  <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                  <span className="tabular-nums text-slate-600">Uptime {formatUptime(status.connectedAt, nowMs)}</span>
                </>
              )}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
            <button
              type="button"
              onClick={onStart}
              disabled={!canStart}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'start' ? 'Starting...' : 'Start Bot'}
            </button>

            <button
              type="button"
              onClick={onStop}
              disabled={!canStop}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Square className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'stop' ? 'Stopping...' : 'Stop Bot'}
            </button>

            <button
              type="button"
              onClick={onReconnect}
              disabled={!canReconnect}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-4 w-4 ${busyAction === 'reconnect' ? 'animate-spin' : ''}`} aria-hidden="true" />
              Reconnect
            </button>

            <button
              type="button"
              onClick={onCheckServer}
              disabled={!config.host || isBusy}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-4 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
            >
              <Wifi className="h-4 w-4" aria-hidden="true" />
              {busyAction === 'check' ? 'Checking...' : 'Check Server'}
            </button>
          </div>
        </div>

        {/* Cooldown / Backoff countdown notice */}
        {(cooldownSec > 0 || nextRetrySec > 0) && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-4 text-sm text-amber-800">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Clock className="h-4 w-4" aria-hidden="true" />
              {nextRetrySec > 0
                ? `Next reconnect attempt in ${nextRetrySec}s (exponential backoff)`
                : `Disconnect cooldown active: ${cooldownSec}s remaining`}
            </span>
          </div>
        )}

        {/* Clear inline error display */}
        {status.lastError && (
          <div
            role="alert"
            className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
              <div>
                <div className="font-semibold">{status.lastError.title}</div>
                <p className="mt-0.5 text-red-800">{status.lastError.detail}</p>
              </div>
            </div>
          </div>
        )}

        {/* Last probe summary */}
        {status.lastProbe && (
          <div className="mt-4 border-t border-slate-100 pt-4 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-medium text-slate-800">
                Last server check: {status.lastProbe.online ? 'Online' : 'Offline'}
              </span>
              {status.lastProbe.latencyMs !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{status.lastProbe.latencyMs} ms</span>
                </>
              )}
              {status.lastProbe.versionName && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{status.lastProbe.versionName}</span>
                </>
              )}
              {status.lastProbe.playersOnline !== null && status.lastProbe.playersMax !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {status.lastProbe.playersOnline}/{status.lastProbe.playersMax} players
                  </span>
                </>
              )}
            </div>
            {status.lastProbe.hostingNotice && (
              <p className="mt-1.5 text-amber-800">{status.lastProbe.hostingNotice}</p>
            )}
          </div>
        )}
      </section>

      {/* 4-column Tabular Metric Strip */}
      <section className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
        <div className="border-r border-slate-200 p-4 sm:border-r-0 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Bot Status</div>
          <div className={`mt-1.5 text-lg font-bold tracking-tight ${getStateTextColor(status.state)}`}>
            {status.stateLabel}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {status.playersOnline !== null ? `${status.playersOnline} online` : 'Passive mode'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Server Ping</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {status.pingMs !== null ? `${status.pingMs} ms` : '—'}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            Limit {config.maxPingMs} ms
          </div>
        </div>

        <div className="border-r border-slate-200 p-4 sm:border-r-0 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Server TPS</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {status.tps !== null ? status.tps.toFixed(1) : '—'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {status.tpsAvailable ? `Min ${config.minTps.toFixed(1)} / 20.0` : 'Unavailable'}
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">Reconnects</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {status.reconnectAttempt} / {config.maxReconnectAttempts}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            Lag strikes {status.lagStrikes}/{config.lagStrikesThreshold}
          </div>
        </div>
      </section>

      {/* Two-column Chart + Switches */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-slate-500" aria-hidden="true" />
              <h3 className="text-base font-semibold text-slate-900">Live Ping and TPS</h3>
            </div>
            <span className="text-xs text-slate-500">Sampled every 4s</span>
          </div>
          <TelemetryChart points={telemetry} maxPingMs={config.maxPingMs} minTps={config.minTps} />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <h3 className="mb-4 text-base font-semibold text-slate-900">Safety Controls</h3>
          <div className="divide-y divide-slate-100">
            <SwitchRow
              id="switch-auto-reconnect"
              label="Auto Reconnect"
              description="Reconnect with exponential backoff after unexpected network drops (limited attempts)."
              checked={config.autoReconnect}
              disabled={busyAction === 'toggle:autoReconnect'}
              onChange={(val) => onToggle('autoReconnect', val)}
            />
            <SwitchRow
              id="switch-high-load"
              label="High Load Protection"
              description={`Disconnect automatically if ping exceeds ${config.maxPingMs} ms or TPS drops below ${config.minTps.toFixed(1)} for ${config.lagStrikesThreshold} checks.`}
              checked={config.highLoadProtection}
              disabled={busyAction === 'toggle:highLoadProtection'}
              onChange={(val) => onToggle('highLoadProtection', val)}
            />
            <SwitchRow
              id="switch-permits-automation"
              label="Server Permits Automation"
              description="Keep OFF for Aternos or hosts that forbid bots. Auto-reconnect only runs when this is ON."
              checked={config.serverPermitsAutomation}
              disabled={busyAction === 'toggle:serverPermitsAutomation'}
              onChange={(val) => onToggle('serverPermitsAutomation', val)}
            />
          </div>
        </section>
      </div>

      {/* Recent Logs Preview */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-900">Recent Logs</h3>
          <button
            type="button"
            onClick={() => onNavigate('logs')}
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-md px-2 text-xs font-medium text-emerald-800 hover:bg-emerald-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 whitespace-nowrap"
          >
            Open full console
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="bg-slate-900 px-4 py-3 font-mono text-xs leading-relaxed text-slate-200">
          {recentLogs.length === 0 ? (
            <p className="py-4 text-center text-slate-400">No events logged yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {recentLogs.map((entry) => (
                <li key={entry.id} className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
                  <span className="shrink-0 tabular-nums text-slate-500">
                    {formatTimeShort(entry.timestamp)}
                  </span>
                  <span className={`shrink-0 uppercase ${getLogLevelColor(entry.level)} sm:w-14`}>
                    {entry.level}
                  </span>
                  <span className="break-words text-slate-100">{entry.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Quiet Policy Note */}
      <p className="text-xs leading-relaxed text-slate-500">
        Hosting policy guarantee: CraftGuard performs zero artificial movement, jumping, or chat to bypass inactivity timers, and never attempts to restart or wake stopped hosting servers such as Aternos.
      </p>
    </div>
  );
}
