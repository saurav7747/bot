import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Save } from 'lucide-react';
import type { BotConfig } from '../types';
import { SwitchRow } from './SwitchRow';

interface SettingsViewProps {
  config: BotConfig;
  busyAction: string | null;
  onSave: (next: Partial<BotConfig>) => Promise<{ ok: boolean; error?: string }>;
}

const SUPPORTED_VERSIONS = [
  { value: 'auto', label: 'Auto-detect (Recommended)' },
  { value: '26.1.2', label: '26.1.2 (Latest supported)' },
  { value: '26.1.1', label: '26.1.1' },
  { value: '26.1', label: '26.1' },
  { value: '1.21.11', label: '1.21.11' },
  { value: '1.21.9', label: '1.21.9' },
  { value: '1.21.8', label: '1.21.8' },
  { value: '1.21.6', label: '1.21.6' },
  { value: '1.21.5', label: '1.21.5' },
  { value: '1.21.4', label: '1.21.4' },
  { value: '1.21.3', label: '1.21.3' },
  { value: '1.21.1', label: '1.21.1' },
  { value: '1.20.6', label: '1.20.6' },
  { value: '1.20.4', label: '1.20.4' },
  { value: '1.20.2', label: '1.20.2' },
  { value: '1.20.1', label: '1.20.1' },
  { value: '1.19.4', label: '1.19.4' },
  { value: '1.19.3', label: '1.19.3' },
  { value: '1.19.2', label: '1.19.2' },
  { value: '1.18.2', label: '1.18.2' },
  { value: '1.17.1', label: '1.17.1' },
  { value: '1.16.5', label: '1.16.5' },
  { value: '1.12.2', label: '1.12.2' },
  { value: '1.8.8', label: '1.8.8' },
];

const PROBE_ONLY_VERSIONS = [
  { value: '26.4', label: '26.4 (Check Server only — Mineflayer update pending)' },
  { value: '26.3', label: '26.3 (Check Server only — Mineflayer update pending)' },
  { value: '26.2', label: '26.2 (Check Server only — Mineflayer update pending)' },
];

const PROBE_ONLY_SET = new Set(PROBE_ONLY_VERSIONS.map((v) => v.value));

export function SettingsView({ config, busyAction, onSave }: SettingsViewProps) {
  const [draft, setDraft] = useState<BotConfig>(config);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(config);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);
    const result = await onSave(draft);
    if (!result.ok) {
      setErrorMsg(result.error || 'Could not save settings.');
    } else {
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Server Connection */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Minecraft Server (Offline Mode)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Works with offline-mode (cracked / TLauncher-compatible) Java Edition servers. No Microsoft password is ever asked or stored.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="cfg-host" className="block text-sm font-medium text-slate-800">
              Server IP or Domain
            </label>
            <input
              id="cfg-host"
              type="text"
              value={draft.host}
              onChange={(e) => setDraft({ ...draft, host: e.target.value })}
              placeholder="play.example.com or 127.0.0.1"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
            <p className="mt-1 text-xs text-slate-500">Enter only the hostname or IP without http:// or trailing slashes.</p>
          </div>

          <div>
            <label htmlFor="cfg-port" className="block text-sm font-medium text-slate-800">
              Server Port
            </label>
            <input
              id="cfg-port"
              type="number"
              min={1}
              max={65535}
              value={draft.port}
              onChange={(e) => setDraft({ ...draft, port: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
            <p className="mt-1 text-xs text-slate-500">Default Java Edition port is 25565.</p>
          </div>

          <div>
            <label htmlFor="cfg-username" className="block text-sm font-medium text-slate-800">
              Bot Username
            </label>
            <input
              id="cfg-username"
              type="text"
              value={draft.username}
              onChange={(e) => setDraft({ ...draft, username: e.target.value })}
              maxLength={16}
              placeholder="CraftGuardBot"
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
            <p className="mt-1 text-xs text-slate-500">3–16 characters: letters, numbers, and underscores only.</p>
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="cfg-version" className="block text-sm font-medium text-slate-800">
              Minecraft Java Version
            </label>
            <select
              id="cfg-version"
              value={draft.version}
              onChange={(e) => setDraft({ ...draft, version: e.target.value })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            >
              <optgroup label="Bot Supported (Mineflayer)">
                {SUPPORTED_VERSIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Newer Releases (Check Server only)">
                {PROBE_ONLY_VERSIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </optgroup>
            </select>
            {PROBE_ONLY_SET.has(draft.version) ? (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                Mineflayer 4.39.1 abhi sirf <strong>26.1.2</strong> tak bot join support karta hai (26.2 / 26.3 / 26.4 ke protocol packets abhi add nahi hue hain). <strong>Check Server</strong> kaam karega. Bot join karne ke liye server par <strong>ViaVersion / ViaBackwards</strong> laga kar <strong>26.1.2</strong> ya <strong>1.21.11</strong> chunein, ya Mineflayer update ka intezaar karein.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Latest Mineflayer bot-supported version is 26.1.2. If you see a version mismatch error, pick your server&apos;s exact version.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Reconnect & Cooldown */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Reconnect Backoff and Cooldown</h2>
        <p className="mt-1 text-sm text-slate-600">
          Each retry waits twice as long as the previous one (exponential backoff) to avoid stressing your server.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="cfg-base-backoff" className="block text-sm font-medium text-slate-800">
              First Retry (sec)
            </label>
            <input
              id="cfg-base-backoff"
              type="number"
              min={5}
              max={300}
              value={draft.baseBackoffSec}
              onChange={(e) => setDraft({ ...draft, baseBackoffSec: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-max-backoff" className="block text-sm font-medium text-slate-800">
              Max Delay (sec)
            </label>
            <input
              id="cfg-max-backoff"
              type="number"
              min={10}
              max={1800}
              value={draft.maxBackoffSec}
              onChange={(e) => setDraft({ ...draft, maxBackoffSec: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-max-attempts" className="block text-sm font-medium text-slate-800">
              Max Attempts
            </label>
            <input
              id="cfg-max-attempts"
              type="number"
              min={1}
              max={20}
              value={draft.maxReconnectAttempts}
              onChange={(e) => setDraft({ ...draft, maxReconnectAttempts: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-cooldown" className="block text-sm font-medium text-slate-800">
              Disconnect Cooldown (sec)
            </label>
            <input
              id="cfg-cooldown"
              type="number"
              min={5}
              max={600}
              value={draft.disconnectCooldownSec}
              onChange={(e) => setDraft({ ...draft, disconnectCooldownSec: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>
        </div>
      </section>

      {/* High Load Thresholds */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">High Load Protection Thresholds</h2>
        <p className="mt-1 text-sm text-slate-600">
          When latency stays too high or TPS drops too low across multiple checks, the bot disconnects cleanly until the server recovers.
        </p>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="cfg-max-ping" className="block text-sm font-medium text-slate-800">
              Max Allowed Ping (ms)
            </label>
            <input
              id="cfg-max-ping"
              type="number"
              min={100}
              max={5000}
              value={draft.maxPingMs}
              onChange={(e) => setDraft({ ...draft, maxPingMs: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-min-tps" className="block text-sm font-medium text-slate-800">
              Minimum Allowed TPS
            </label>
            <input
              id="cfg-min-tps"
              type="number"
              step={0.5}
              min={2}
              max={19.5}
              value={draft.minTps}
              onChange={(e) => setDraft({ ...draft, minTps: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-lag-strikes" className="block text-sm font-medium text-slate-800">
              Lag Checks Before Disconnect
            </label>
            <input
              id="cfg-lag-strikes"
              type="number"
              min={2}
              max={10}
              value={draft.lagStrikesThreshold}
              onChange={(e) => setDraft({ ...draft, lagStrikesThreshold: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-recovery-interval" className="block text-sm font-medium text-slate-800">
              Recovery Check Interval (sec)
            </label>
            <input
              id="cfg-recovery-interval"
              type="number"
              min={10}
              max={300}
              value={draft.recoveryCheckIntervalSec}
              onChange={(e) => setDraft({ ...draft, recoveryCheckIntervalSec: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          <div>
            <label htmlFor="cfg-recovery-checks" className="block text-sm font-medium text-slate-800">
              Healthy Checks to Reconnect
            </label>
            <input
              id="cfg-recovery-checks"
              type="number"
              min={1}
              max={5}
              value={draft.recoveryConsecutiveChecks}
              onChange={(e) => setDraft({ ...draft, recoveryConsecutiveChecks: Number(e.target.value) })}
              className="mt-1.5 h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>
        </div>
      </section>

      {/* Policy Switches */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="mb-3 text-base font-semibold text-slate-900">Automation Switches</h2>
        <div className="divide-y divide-slate-100">
          <SwitchRow
            id="cfg-auto-reconnect"
            label="Auto Reconnect"
            description="Automatically retry after unexpected network disconnections."
            checked={draft.autoReconnect}
            onChange={(val) => setDraft({ ...draft, autoReconnect: val })}
          />
          <SwitchRow
            id="cfg-high-load"
            label="High Load Protection"
            description="Disconnect automatically when ping or TPS crosses your safety thresholds."
            checked={draft.highLoadProtection}
            onChange={(val) => setDraft({ ...draft, highLoadProtection: val })}
          />
          <SwitchRow
            id="cfg-permits-auto"
            label="Server Permits Automated Connections"
            description="Only enable this if your server owner allows bots. Leave OFF for Aternos or restricted public servers."
            checked={draft.serverPermitsAutomation}
            onChange={(val) => setDraft({ ...draft, serverPermitsAutomation: val })}
          />
        </div>
      </section>

      {errorMsg && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
          {errorMsg}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
        <div className="text-sm text-slate-600">
          {savedNotice
            ? 'All changes saved to server configuration.'
            : isDirty
              ? 'You have unsaved changes.'
              : 'Configuration is up to date.'}
        </div>
        <button
          type="submit"
          disabled={!isDirty || busyAction === 'save'}
          className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg bg-emerald-800 px-5 text-sm font-medium text-white transition-colors hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 focus-visible:ring-offset-2 whitespace-nowrap"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {busyAction === 'save' ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>
  );
}
