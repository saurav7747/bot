import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AppStatePayload,
  BotConfig,
  BotStatusSnapshot,
  LogEntry,
  ServerProbeResult,
  TelemetryPoint,
} from '../types';

export interface NoticeMessage {
  kind: 'info' | 'success' | 'error';
  text: string;
}

export function useBotStream() {
  const [status, setStatus] = useState<BotStatusSnapshot | null>(null);
  const [config, setConfig] = useState<BotConfig | null>(null);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeMessage | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((kind: NoticeMessage['kind'], text: string) => {
    setNotice({ kind, text });
    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
    }, 5500);
  }, []);

  const applyFullState = useCallback((data: AppStatePayload) => {
    setStatus(data.status);
    setConfig(data.config);
    setLogs(data.logs);
    setTelemetry(data.telemetry);
    setLoading(false);
  }, []);

  useEffect(() => {
    let closed = false;
    let source: EventSource | null = null;
    let reconnectTimer: number | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch('/api/state', { cache: 'no-store' });
        if (!res.ok) return;
        const data = (await res.json()) as AppStatePayload;
        if (!closed) applyFullState(data);
      } catch {
        // SSE reconnect will recover
      }
    };

    const connectSse = () => {
      if (closed) return;
      source = new EventSource('/api/events');

      source.addEventListener('open', () => {
        if (!closed) setStreamConnected(true);
      });

      source.addEventListener('init', (event) => {
        if (closed) return;
        const data = JSON.parse((event as MessageEvent).data) as AppStatePayload;
        applyFullState(data);
        setStreamConnected(true);
      });

      source.addEventListener('status', (event) => {
        if (closed) return;
        const nextStatus = JSON.parse((event as MessageEvent).data) as BotStatusSnapshot;
        setStatus(nextStatus);
      });

      source.addEventListener('config', (event) => {
        if (closed) return;
        const nextConfig = JSON.parse((event as MessageEvent).data) as BotConfig;
        setConfig(nextConfig);
      });

      source.addEventListener('log', (event) => {
        if (closed) return;
        const entry = JSON.parse((event as MessageEvent).data) as LogEntry;
        setLogs((prev) => {
          if (prev.some((item) => item.id === entry.id)) return prev;
          const next = [...prev, entry];
          return next.length > 250 ? next.slice(next.length - 250) : next;
        });
      });

      source.addEventListener('logs_reset', (event) => {
        if (closed) return;
        const nextLogs = JSON.parse((event as MessageEvent).data) as LogEntry[];
        setLogs(nextLogs);
      });

      source.addEventListener('telemetry', (event) => {
        if (closed) return;
        const point = JSON.parse((event as MessageEvent).data) as TelemetryPoint;
        setTelemetry((prev) => {
          const next = [...prev, point];
          return next.length > 40 ? next.slice(next.length - 40) : next;
        });
      });

      source.onerror = () => {
        if (closed) return;
        setStreamConnected(false);
        source?.close();
        if (reconnectTimer) window.clearTimeout(reconnectTimer);
        reconnectTimer = window.setTimeout(connectSse, 3000);
      };
    };

    void loadInitial();
    connectSse();

    return () => {
      closed = true;
      source?.close();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [applyFullState]);

  const startBot = useCallback(async () => {
    setBusyAction('start');
    try {
      const res = await fetch('/api/bot/start', { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        showNotice('error', data.message || 'Could not start the bot.');
      } else {
        showNotice('info', data.message || 'Connecting to server...');
      }
    } catch {
      showNotice('error', 'Failed to reach the dashboard backend.');
    } finally {
      setBusyAction(null);
    }
  }, [showNotice]);

  const stopBot = useCallback(async () => {
    setBusyAction('stop');
    try {
      const res = await fetch('/api/bot/stop', { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        showNotice('error', data.message || 'Could not stop the bot.');
      } else {
        showNotice('success', data.message || 'Bot stopped.');
      }
    } catch {
      showNotice('error', 'Failed to reach the dashboard backend.');
    } finally {
      setBusyAction(null);
    }
  }, [showNotice]);

  const reconnectBot = useCallback(async () => {
    setBusyAction('reconnect');
    try {
      const res = await fetch('/api/bot/reconnect', { method: 'POST' });
      const data = (await res.json()) as { ok: boolean; message?: string };
      if (!res.ok || !data.ok) {
        showNotice('error', data.message || 'Could not reconnect.');
      } else {
        showNotice('info', data.message || 'Reconnecting...');
      }
    } catch {
      showNotice('error', 'Failed to reach the dashboard backend.');
    } finally {
      setBusyAction(null);
    }
  }, [showNotice]);

  const toggleSetting = useCallback(
    async (key: 'autoReconnect' | 'highLoadProtection' | 'serverPermitsAutomation', value: boolean) => {
      setBusyAction(`toggle:${key}`);
      try {
        const res = await fetch('/api/bot/toggle', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value }),
        });
        const data = (await res.json()) as { ok?: boolean; config?: BotConfig; error?: string };
        if (!res.ok || !data.config) {
          showNotice('error', data.error || 'Could not update setting.');
          return;
        }
        setConfig(data.config);
      } catch {
        showNotice('error', 'Failed to reach the dashboard backend.');
      } finally {
        setBusyAction(null);
      }
    },
    [showNotice],
  );

  const saveConfig = useCallback(
    async (partial: Partial<BotConfig>): Promise<{ ok: boolean; error?: string }> => {
      setBusyAction('save');
      try {
        const res = await fetch('/api/config', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partial),
        });
        const data = (await res.json()) as { ok?: boolean; config?: BotConfig; error?: string };
        if (!res.ok || !data.config) {
          const msg = data.error || 'Could not save settings.';
          showNotice('error', msg);
          return { ok: false, error: msg };
        }
        setConfig(data.config);
        showNotice('success', 'Settings saved.');
        return { ok: true };
      } catch {
        const msg = 'Failed to reach the dashboard backend.';
        showNotice('error', msg);
        return { ok: false, error: msg };
      } finally {
        setBusyAction(null);
      }
    },
    [showNotice],
  );

  const checkServer = useCallback(async (): Promise<ServerProbeResult | null> => {
    setBusyAction('check');
    try {
      const res = await fetch('/api/server/check', { method: 'POST' });
      const data = (await res.json()) as { ok?: boolean; result?: ServerProbeResult; error?: string };
      if (!res.ok || !data.result) {
        showNotice('error', data.error || 'Could not check server status.');
        return null;
      }
      if (data.result.online) {
        showNotice('success', `Server is online (${data.result.latencyMs ?? '?'} ms).`);
      } else {
        showNotice('error', data.result.error || 'Server is offline.');
      }
      return data.result;
    } catch {
      showNotice('error', 'Failed to check server status.');
      return null;
    } finally {
      setBusyAction(null);
    }
  }, [showNotice]);

  const clearLogs = useCallback(async () => {
    try {
      await fetch('/api/logs', { method: 'DELETE' });
    } catch {
      showNotice('error', 'Could not clear logs.');
    }
  }, [showNotice]);

  return {
    status,
    config,
    logs,
    telemetry,
    streamConnected,
    loading,
    busyAction,
    notice,
    dismissNotice: () => setNotice(null),
    startBot,
    stopBot,
    reconnectBot,
    toggleSetting,
    saveConfig,
    checkServer,
    clearLogs,
  };
}
