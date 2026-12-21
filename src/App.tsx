import { useState } from 'react';
import { BookOpen, LayoutDashboard, ScrollText, Settings, X } from 'lucide-react';
import { GuideView } from './components/GuideView';
import { LogsView } from './components/LogsView';
import { OverviewView } from './components/OverviewView';
import { SettingsView } from './components/SettingsView';
import { useBotStream } from './hooks/useBotStream';
import type { ViewTab } from './types';

const NAV_ITEMS: Array<{ id: ViewTab; label: string; shortLabel: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'logs', label: 'Console Logs', shortLabel: 'Logs', icon: ScrollText },
  { id: 'settings', label: 'Settings', shortLabel: 'Settings', icon: Settings },
  { id: 'guide', label: 'Setup Guide', shortLabel: 'Guide', icon: BookOpen },
];

const PAGE_TITLES: Record<ViewTab, string> = {
  overview: 'Overview',
  logs: 'Console Logs',
  settings: 'Settings',
  guide: 'Setup Guide',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<ViewTab>('overview');
  const {
    status,
    config,
    logs,
    telemetry,
    streamConnected,
    loading,
    busyAction,
    notice,
    dismissNotice,
    startBot,
    stopBot,
    reconnectBot,
    toggleSetting,
    saveConfig,
    checkServer,
    clearLogs,
  } = useBotStream();

  return (
    <div className="min-h-screen bg-[#f6f7f9] text-slate-900">
      <div className="flex min-h-screen">
        {/* Desktop Sidebar */}
        <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
          <div className="flex h-16 items-center border-b border-slate-200 px-6">
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
              CraftGuard
            </span>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-700 ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-slate-200 px-5 py-4 text-xs text-slate-500">
            <div>{streamConnected ? 'Dashboard stream active' : 'Reconnecting stream...'}</div>
            <div className="mt-0.5 text-slate-400">Offline-mode Java bot</div>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact Top Header (52px on mobile, 64px on desktop) */}
          <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-sm sm:px-6 lg:h-16 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap lg:hidden">
                CraftGuard
              </span>
              <span className="text-slate-300 lg:hidden" aria-hidden="true">/</span>
              <h1 className="truncate text-base font-semibold text-slate-900 lg:text-lg">
                {PAGE_TITLES[activeTab]}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-3 text-xs text-slate-600 sm:text-sm">
              {status && (
                <span className="font-medium text-slate-700 whitespace-nowrap">
                  {status.stateLabel}
                </span>
              )}
              {status?.pingMs !== null && status?.pingMs !== undefined && (
                <>
                  <span className="hidden text-slate-300 sm:inline" aria-hidden="true">·</span>
                  <span className="hidden font-mono tabular-nums text-slate-600 sm:inline whitespace-nowrap">
                    {status.pingMs} ms
                  </span>
                </>
              )}
            </div>
          </header>

          {/* Main Content */}
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 pb-24 sm:px-6 lg:px-8 lg:py-7 lg:pb-10">
            {/* Inline Action Notice */}
            {notice && (
              <div
                role="status"
                className={`mb-5 flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${
                  notice.kind === 'error'
                    ? 'border-red-200 bg-red-50 text-red-900'
                    : notice.kind === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-white text-slate-800'
                }`}
              >
                <span>{notice.text}</span>
                <button
                  type="button"
                  onClick={dismissNotice}
                  aria-label="Dismiss notification"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md hover:bg-black/5"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {loading || !status || !config ? (
              <div className="space-y-4">
                <div className="h-36 animate-pulse rounded-xl border border-slate-200 bg-white" />
                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
                  <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
                  <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
                  <div className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
                </div>
              </div>
            ) : activeTab === 'overview' ? (
              <OverviewView
                status={status}
                config={config}
                logs={logs}
                telemetry={telemetry}
                busyAction={busyAction}
                onStart={() => void startBot()}
                onStop={() => void stopBot()}
                onReconnect={() => void reconnectBot()}
                onCheckServer={() => void checkServer()}
                onToggle={(key, value) => void toggleSetting(key, value)}
                onNavigate={setActiveTab}
              />
            ) : activeTab === 'logs' ? (
              <LogsView logs={logs} onClear={() => void clearLogs()} />
            ) : activeTab === 'settings' ? (
              <SettingsView config={config} busyAction={busyAction} onSave={saveConfig} />
            ) : (
              <GuideView />
            )}
          </main>
        </div>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (56px height, total sticky mobile chrome = 108px <= 15%) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 pb-safe backdrop-blur-md lg:hidden"
      >
        <div className="grid h-14 grid-cols-4">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[44px] cursor-pointer flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                  isActive ? 'text-emerald-800' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
