export type BotConnectionState =
  | 'stopped'
  | 'connecting'
  | 'connected'
  | 'disconnecting'
  | 'cooldown'
  | 'reconnecting'
  | 'overloaded_paused'
  | 'waiting_recovery'
  | 'error';

export type LogLevel = 'info' | 'warn' | 'error' | 'success';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  source: 'bot' | 'monitor' | 'system' | 'policy';
  message: string;
}

export interface BotConfig {
  host: string;
  port: number;
  username: string;
  version: string;
  autoReconnect: boolean;
  highLoadProtection: boolean;
  serverPermitsAutomation: boolean;
  baseBackoffSec: number;
  maxBackoffSec: number;
  maxReconnectAttempts: number;
  disconnectCooldownSec: number;
  maxPingMs: number;
  minTps: number;
  lagStrikesThreshold: number;
  recoveryCheckIntervalSec: number;
  recoveryConsecutiveChecks: number;
}

export interface TelemetryPoint {
  timestamp: number;
  ping: number | null;
  tps: number | null;
}

export interface BotErrorInfo {
  code: string;
  title: string;
  detail: string;
  canAutoRetry: boolean;
  timestamp: string;
}

export interface ServerProbeResult {
  online: boolean;
  host: string;
  port: number;
  latencyMs: number | null;
  versionName: string | null;
  protocol: number | null;
  playersOnline: number | null;
  playersMax: number | null;
  motd: string | null;
  hostingNotice: string | null;
  error: string | null;
  checkedAt: string;
}

export interface BotStatusSnapshot {
  state: BotConnectionState;
  stateLabel: string;
  connectedAt: string | null;
  lastDisconnectedAt: string | null;
  lastDisconnectReason: string | null;
  username: string | null;
  serverVersion: string | null;
  pingMs: number | null;
  tps: number | null;
  tpsAvailable: boolean;
  lagStrikes: number;
  reconnectAttempt: number;
  nextRetryAt: string | null;
  cooldownUntil: string | null;
  recoveryGoodChecks: number;
  lastError: BotErrorInfo | null;
  playersOnline: number | null;
  playersMax: number | null;
  activeBotPresent: boolean;
  lastProbe: ServerProbeResult | null;
}

export interface AppStatePayload {
  status: BotStatusSnapshot;
  config: BotConfig;
  logs: LogEntry[];
  telemetry: TelemetryPoint[];
  serverTime: string;
}

export type ViewTab = 'overview' | 'logs' | 'settings' | 'guide';
