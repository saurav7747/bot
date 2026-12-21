import fs from 'node:fs';
import path from 'node:path';
import type { BotConfig } from './types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CONFIG_FILE = path.resolve(DATA_DIR, 'config.json');

export const DEFAULT_CONFIG: BotConfig = {
  host: '',
  port: 25565,
  username: 'CraftGuardBot',
  version: 'auto',
  autoReconnect: true,
  highLoadProtection: true,
  serverPermitsAutomation: false,
  baseBackoffSec: 15,
  maxBackoffSec: 300,
  maxReconnectAttempts: 5,
  disconnectCooldownSec: 20,
  maxPingMs: 450,
  minTps: 14,
  lagStrikesThreshold: 3,
  recoveryCheckIntervalSec: 30,
  recoveryConsecutiveChecks: 2,
};

const HOSTNAME_REGEX = /^(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const IPV6_REGEX = /^\[?[0-9a-fA-F:]+\]?$/;
const USERNAME_REGEX = /^[a-zA-Z0-9_]{3,16}$/;
const VERSION_REGEX = /^(?:auto|26\.\d{1,2}(?:\.\d{1,2})?|1\.(?:8|9|1\d|2[01])(?:\.\d{1,2})?)$/;

function ensureSafeConfigPath(): string {
  const normalizedBase = path.resolve(DATA_DIR) + path.sep;
  const resolved = path.resolve(CONFIG_FILE);
  if (!resolved.startsWith(normalizedBase)) {
    throw new Error('Invalid config path.');
  }
  return resolved;
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function clampFloat(value: unknown, fallback: number, min: number, max: number): number {
  const num = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num * 10) / 10));
}

export function validateHost(rawHost: string): string {
  const cleaned = rawHost.trim().replace(/^minecraft:\/\//i, '').replace(/\/+$/, '');
  if (!cleaned) return '';
  if (cleaned.includes('://') || cleaned.includes('/') || cleaned.includes('?') || cleaned.includes('#') || cleaned.includes('@') || /\s/.test(cleaned)) {
    throw new Error('Enter only the server IP or domain name (example: play.myserver.com or 127.0.0.1), without http:// or paths.');
  }
  if (cleaned.length > 253) {
    throw new Error('Server address is too long.');
  }
  const hostOnly = cleaned.startsWith('[') && cleaned.endsWith(']') ? cleaned.slice(1, -1) : cleaned;
  if (!HOSTNAME_REGEX.test(hostOnly) && !IPV6_REGEX.test(hostOnly)) {
    throw new Error('Invalid server IP or domain name format.');
  }
  return hostOnly;
}

export function validateConfigUpdate(input: Partial<BotConfig>, current: BotConfig): BotConfig {
  const mergedHost = input.host !== undefined ? validateHost(String(input.host)) : current.host;

  const rawUsername = input.username !== undefined ? String(input.username).trim() : current.username;
  if (!USERNAME_REGEX.test(rawUsername)) {
    throw new Error('Minecraft username must be 3 to 16 characters using only letters, numbers, and underscores (_).');
  }

  const rawVersion = input.version !== undefined ? String(input.version).trim() : current.version;
  if (!VERSION_REGEX.test(rawVersion)) {
    throw new Error('Select "auto" or a valid Minecraft Java version (for example: 26.1.2, 26.3, or 1.21.11).');
  }

  const baseBackoffSec = clampInt(input.baseBackoffSec ?? current.baseBackoffSec, current.baseBackoffSec, 5, 300);
  const maxBackoffSec = clampInt(input.maxBackoffSec ?? current.maxBackoffSec, current.maxBackoffSec, baseBackoffSec, 1800);

  return {
    host: mergedHost,
    port: clampInt(input.port ?? current.port, current.port, 1, 65535),
    username: rawUsername,
    version: rawVersion,
    autoReconnect: typeof input.autoReconnect === 'boolean' ? input.autoReconnect : current.autoReconnect,
    highLoadProtection: typeof input.highLoadProtection === 'boolean' ? input.highLoadProtection : current.highLoadProtection,
    serverPermitsAutomation: typeof input.serverPermitsAutomation === 'boolean' ? input.serverPermitsAutomation : current.serverPermitsAutomation,
    baseBackoffSec,
    maxBackoffSec,
    maxReconnectAttempts: clampInt(input.maxReconnectAttempts ?? current.maxReconnectAttempts, current.maxReconnectAttempts, 1, 20),
    disconnectCooldownSec: clampInt(input.disconnectCooldownSec ?? current.disconnectCooldownSec, current.disconnectCooldownSec, 5, 600),
    maxPingMs: clampInt(input.maxPingMs ?? current.maxPingMs, current.maxPingMs, 100, 5000),
    minTps: clampFloat(input.minTps ?? current.minTps, current.minTps, 2, 19.5),
    lagStrikesThreshold: clampInt(input.lagStrikesThreshold ?? current.lagStrikesThreshold, current.lagStrikesThreshold, 2, 10),
    recoveryCheckIntervalSec: clampInt(input.recoveryCheckIntervalSec ?? current.recoveryCheckIntervalSec, current.recoveryCheckIntervalSec, 10, 300),
    recoveryConsecutiveChecks: clampInt(input.recoveryConsecutiveChecks ?? current.recoveryConsecutiveChecks, current.recoveryConsecutiveChecks, 1, 5),
  };
}

export function loadConfig(): BotConfig {
  try {
    const filePath = ensureSafeConfigPath();
    if (!fs.existsSync(filePath)) {
      return { ...DEFAULT_CONFIG };
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<BotConfig>;
    return validateConfigUpdate(parsed, DEFAULT_CONFIG);
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export function saveConfig(config: BotConfig): void {
  const filePath = ensureSafeConfigPath();
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(config, null, 2), 'utf-8');
}
