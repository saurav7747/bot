import crypto from 'node:crypto';
import EventEmitter from 'node:events';
import mineflayer from 'mineflayer';
import type { Bot } from 'mineflayer';
import { loadConfig, saveConfig, validateConfigUpdate } from './configStore.ts';
import {
  isOfflineHostingMessage,
  isPermanentRejectionMessage,
  sanitizeText,
} from './logSanitizer.ts';
import { probeMinecraftServer } from './serverProbe.ts';
import { TpsTracker } from './tpsTracker.ts';
import { checkVersionSupport } from './versionSupport.ts';
import type {
  AppStatePayload,
  BotConfig,
  BotConnectionState,
  BotErrorInfo,
  BotStatusSnapshot,
  LogEntry,
  LogLevel,
  ServerProbeResult,
  TelemetryPoint,
} from './types.ts';

const MAX_LOGS = 250;
const MAX_TELEMETRY = 40;
const MONITOR_INTERVAL_MS = 4000;

const STATE_LABELS: Record<BotConnectionState, string> = {
  stopped: 'Stopped',
  connecting: 'Connecting',
  connected: 'Connected',
  disconnecting: 'Disconnecting',
  cooldown: 'Cooldown',
  reconnecting: 'Reconnecting',
  overloaded_paused: 'Paused (High Load)',
  waiting_recovery: 'Waiting for Recovery',
  error: 'Error',
};

export class BotManager extends EventEmitter {
  private config: BotConfig;
  private bot: Bot | null = null;
  private state: BotConnectionState = 'stopped';
  private isTransitioning = false;
  private manualStopRequested = true;
  private shuttingDown = false;
  private connectedAt: string | null = null;
  private lastDisconnectedAt: string | null = null;
  private lastDisconnectReason: string | null = null;
  private serverVersion: string | null = null;
  private pingMs: number | null = null;
  private lagStrikes = 0;
  private reconnectAttempt = 0;
  private nextRetryAt: number | null = null;
  private cooldownUntil: number | null = null;
  private recoveryGoodChecks = 0;
  private lastError: BotErrorInfo | null = null;
  private lastProbe: ServerProbeResult | null = null;
  private playersOnline: number | null = null;
  private playersMax: number | null = null;
  private logs: LogEntry[] = [];
  private telemetry: TelemetryPoint[] = [];
  private tpsTracker = new TpsTracker();

  private monitorTimer: NodeJS.Timeout | null = null;
  private retryTimer: NodeJS.Timeout | null = null;
  private cooldownTimer: NodeJS.Timeout | null = null;
  private recoveryTimer: NodeJS.Timeout | null = null;
  private connectTimeoutTimer: NodeJS.Timeout | null = null;
  private currentSessionToken = 0;

  constructor() {
    super();
    this.config = loadConfig();
    this.addLog('info', 'system', 'CraftGuard Bot Manager ready. Configure your offline-mode Java server and press Start Bot.');
    if (!this.config.host) {
      this.addLog('info', 'policy', 'No artificial anti-AFK activity is ever performed. Stopped hosting servers are never restarted or woken automatically.');
    }
  }

  getStatePayload(): AppStatePayload {
    return {
      status: this.getStatusSnapshot(),
      config: { ...this.config },
      logs: [...this.logs],
      telemetry: [...this.telemetry],
      serverTime: new Date().toISOString(),
    };
  }

  getStatusSnapshot(): BotStatusSnapshot {
    const tps = this.tpsTracker.getTps();
    return {
      state: this.state,
      stateLabel: STATE_LABELS[this.state],
      connectedAt: this.connectedAt,
      lastDisconnectedAt: this.lastDisconnectedAt,
      lastDisconnectReason: this.lastDisconnectReason,
      username: this.bot ? this.config.username : null,
      serverVersion: this.serverVersion,
      pingMs: this.pingMs,
      tps,
      tpsAvailable: tps !== null,
      lagStrikes: this.lagStrikes,
      reconnectAttempt: this.reconnectAttempt,
      nextRetryAt: this.nextRetryAt ? new Date(this.nextRetryAt).toISOString() : null,
      cooldownUntil: this.cooldownUntil ? new Date(this.cooldownUntil).toISOString() : null,
      recoveryGoodChecks: this.recoveryGoodChecks,
      lastError: this.lastError ? { ...this.lastError } : null,
      playersOnline: this.playersOnline,
      playersMax: this.playersMax,
      activeBotPresent: this.bot !== null,
      lastProbe: this.lastProbe ? { ...this.lastProbe } : null,
    };
  }

  updateConfig(partial: Partial<BotConfig>): BotConfig {
    const updated = validateConfigUpdate(partial, this.config);
    this.config = updated;
    saveConfig(updated);
    this.addLog('info', 'system', `Configuration saved (${updated.host || 'no host set'}:${updated.port}, user: ${updated.username}, version: ${updated.version}).`);

    if (!updated.autoReconnect || !updated.serverPermitsAutomation) {
      this.clearRetryTimer();
      this.clearRecoveryTimer();
      if (this.state === 'reconnecting' || this.state === 'waiting_recovery') {
        this.setState(this.cooldownUntil && this.cooldownUntil > Date.now() ? 'cooldown' : 'stopped');
      }
      if (!updated.serverPermitsAutomation && partial.serverPermitsAutomation === false) {
        this.addLog('info', 'policy', 'Auto-reconnect paused because automated connections are marked as not permitted by the server.');
      }
    }

    if (!updated.highLoadProtection && this.lagStrikes > 0) {
      this.lagStrikes = 0;
    }

    this.emit('config', { ...this.config });
    this.emitStatus();
    return { ...this.config };
  }

  clearLogs(): void {
    this.logs = [];
    this.addLog('info', 'system', 'Logs cleared.');
    this.emit('logs_reset', [...this.logs]);
  }

  async checkServer(): Promise<ServerProbeResult> {
    if (!this.config.host) {
      throw new Error('Please enter a Minecraft server IP or domain in Settings first.');
    }
    this.addLog('info', 'monitor', `Checking server status for ${this.config.host}:${this.config.port}...`);
    const result = await probeMinecraftServer(this.config.host, this.config.port, this.config.version);
    this.lastProbe = result;
    if (result.online) {
      const playersText = result.playersOnline !== null && result.playersMax !== null
        ? `${result.playersOnline}/${result.playersMax} players`
        : 'player count unavailable';
      this.addLog('success', 'monitor', `Server online (${result.latencyMs ?? '?'} ms, ${result.versionName ?? 'unknown version'}, ${playersText}).`);
    } else {
      this.addLog('warn', 'monitor', `Server offline or unreachable: ${result.error ?? 'No response'}`);
    }
    if (result.hostingNotice) {
      this.addLog('warn', 'policy', result.hostingNotice);
    }
    this.emitStatus();
    return result;
  }

  async startBot(source: 'manual' | 'auto_reconnect' | 'recovery' = 'manual'): Promise<{ ok: boolean; message: string }> {
    if (this.shuttingDown) {
      return { ok: false, message: 'Server is shutting down.' };
    }

    // Strict duplicate connection guard
    if (this.isTransitioning || this.bot !== null || this.state === 'connected' || this.state === 'connecting') {
      const msg = 'A bot connection is already active or connecting. Duplicate connection prevented.';
      this.addLog('warn', 'system', msg);
      return { ok: false, message: msg };
    }

    if (!this.config.host) {
      const msg = 'Configure your Minecraft server IP or domain in Settings before starting the bot.';
      this.setError('MISSING_HOST', 'Server address required', msg, false);
      return { ok: false, message: msg };
    }

    // Enforce cooldown before manual/auto starts if active
    const now = Date.now();
    if (this.cooldownUntil && this.cooldownUntil > now) {
      const waitSec = Math.ceil((this.cooldownUntil - now) / 1000);
      const msg = `Cooldown active. Please wait ${waitSec}s before connecting again.`;
      this.addLog('warn', 'monitor', msg);
      return { ok: false, message: msg };
    }

    if (source === 'manual') {
      this.manualStopRequested = false;
      this.reconnectAttempt = 0;
      this.lastError = null;
      this.recoveryGoodChecks = 0;
      this.clearRetryTimer();
      this.clearRecoveryTimer();
    }

    // Perform a lightweight read-only check before joining to avoid repeatedly poking stopped/offline hosts
    this.isTransitioning = true;
    this.setState(source === 'manual' ? 'connecting' : 'reconnecting');

    if (source !== 'recovery') {
      const probe = await probeMinecraftServer(this.config.host, this.config.port, this.config.version);
      this.lastProbe = probe;
      if (!probe.online) {
        this.isTransitioning = false;
        const reason = probe.error || 'Server is offline or unreachable.';
        this.setError('SERVER_OFFLINE', 'Server is offline', `${reason} CraftGuard will not attempt to wake or restart a stopped server.`, false);
        this.addLog('error', 'monitor', `Pre-connect check failed: ${reason}`);
        if (probe.hostingNotice) {
          this.addLog('warn', 'policy', probe.hostingNotice);
        }
        return { ok: false, message: reason };
      }
      if (probe.playersOnline !== null) this.playersOnline = probe.playersOnline;
      if (probe.playersMax !== null) this.playersMax = probe.playersMax;
    }

    if (this.manualStopRequested && source !== 'manual') {
      this.isTransitioning = false;
      this.setState('stopped');
      return { ok: false, message: 'Start cancelled because Stop Bot was requested.' };
    }

    if (this.config.version === 'auto' && this.lastProbe?.versionName) {
      const match = this.lastProbe.versionName.match(/\b(26\.\d+(?:\.\d+)?)\b/);
      if (match) {
        const autoCheck = checkVersionSupport(match[1]);
        if (!autoCheck.supportedByMineflayer) {
          this.isTransitioning = false;
          const msg = `Detected server version ${autoCheck.version} (protocol ${this.lastProbe.protocol ?? autoCheck.protocol ?? '?'}), which is not yet supported by Mineflayer (latest supported: ${autoCheck.latestSupported}). Install ViaVersion/ViaBackwards on your server to allow ${autoCheck.latestSupported} / 1.21.11 clients, or wait for a Mineflayer update.`;
          this.setError('VERSION_UNSUPPORTED', `Version ${autoCheck.version} not yet supported`, msg, false);
          this.addLog('error', 'bot', msg);
          return { ok: false, message: msg };
        }
      }
    }

    const versionCheck = checkVersionSupport(this.config.version);
    if (!versionCheck.supportedByMineflayer) {
      this.isTransitioning = false;
      const protocolNote = versionCheck.protocol ? ` (protocol ${versionCheck.protocol})` : '';
      const msg = `Minecraft Java ${versionCheck.version}${protocolNote} is not yet supported by Mineflayer (latest supported: ${versionCheck.latestSupported}). You can still use Check Server, or install ViaVersion/ViaBackwards on your server to allow ${versionCheck.latestSupported} / 1.21.11 clients.`;
      this.setError('VERSION_UNSUPPORTED', `Version ${versionCheck.version} not yet supported`, msg, false);
      this.addLog('error', 'bot', msg);
      return { ok: false, message: msg };
    }

    const sessionToken = ++this.currentSessionToken;
    this.lagStrikes = 0;
    this.tpsTracker.reset();
    this.pingMs = null;

    this.addLog(
      'info',
      'bot',
      `Connecting to ${this.config.host}:${this.config.port} as "${this.config.username}" (offline mode, version: ${this.config.version})...`,
    );

    try {
      const botOptions: mineflayer.BotOptions = {
        host: this.config.host,
        port: this.config.port,
        username: this.config.username,
        auth: 'offline',
        hideErrors: true,
        checkTimeoutInterval: 25000,
        closeTimeout: 10000,
      };
      if (this.config.version && this.config.version !== 'auto') {
        botOptions.version = this.config.version;
      }

      const bot = mineflayer.createBot(botOptions);
      this.bot = bot;
      this.attachBotListeners(bot, sessionToken);

      this.clearConnectTimeout();
      this.connectTimeoutTimer = setTimeout(() => {
        if (this.currentSessionToken !== sessionToken || this.state !== 'connecting' && this.state !== 'reconnecting') {
          return;
        }
        this.addLog('error', 'bot', 'Connection handshake timed out after 30 seconds.');
        this.setError('CONNECT_TIMEOUT', 'Connection timed out', 'The server accepted the socket but did not finish joining in time. Check your Minecraft version setting and server load.', true);
        this.teardownBot('Connection timeout', true, false);
      }, 30000);

      this.isTransitioning = false;
      this.emitStatus();
      return { ok: true, message: 'Connecting to server...' };
    } catch (err) {
      this.isTransitioning = false;
      this.bot = null;
      const mapped = this.classifyError(err);
      this.setError(mapped.code, mapped.title, mapped.detail, mapped.canAutoRetry);
      this.addLog('error', 'bot', `${mapped.title}: ${mapped.detail}`);
      return { ok: false, message: mapped.detail };
    }
  }

  async stopBot(reason = 'Stopped by user'): Promise<{ ok: boolean; message: string }> {
    this.manualStopRequested = true;
    this.clearRetryTimer();
    this.clearRecoveryTimer();
    this.clearConnectTimeout();

    if (!this.bot && this.state === 'stopped') {
      return { ok: true, message: 'Bot is already stopped.' };
    }

    if (this.bot) {
      this.setState('disconnecting');
      this.addLog('info', 'bot', `Disconnecting gracefully (${reason})...`);
      await this.teardownBot(reason, false, true);
      return { ok: true, message: 'Bot disconnected gracefully.' };
    }

    this.setState('stopped');
    this.addLog('info', 'bot', `Bot stopped (${reason}). Pending reconnects cancelled.`);
    return { ok: true, message: 'Bot stopped.' };
  }

  async reconnectBot(): Promise<{ ok: boolean; message: string }> {
    if (this.isTransitioning) {
      return { ok: false, message: 'A connection change is already in progress. Please wait.' };
    }
    this.manualStopRequested = false;
    this.clearRetryTimer();
    this.clearRecoveryTimer();
    this.reconnectAttempt = 0;

    if (this.bot) {
      this.setState('disconnecting');
      this.addLog('info', 'bot', 'Manual reconnect requested. Disconnecting cleanly first...');
      await this.teardownBot('Manual reconnect', false, false);
    }

    // Apply disconnect cooldown before reconnecting so we never hammer servers
    const waitMs = Math.max(0, (this.cooldownUntil ?? 0) - Date.now());
    if (waitMs > 0) {
      const waitSec = Math.ceil(waitMs / 1000);
      this.setState('cooldown');
      this.addLog('info', 'monitor', `Cooling down for ${waitSec}s before reconnecting...`);
      this.nextRetryAt = Date.now() + waitMs;
      this.retryTimer = setTimeout(() => {
        this.nextRetryAt = null;
        if (!this.manualStopRequested && !this.shuttingDown) {
          void this.startBot('manual');
        }
      }, waitMs);
      this.emitStatus();
      return { ok: true, message: `Cooling down for ${waitSec}s before reconnecting.` };
    }

    return this.startBot('manual');
  }

  async shutdown(): Promise<void> {
    if (this.shuttingDown) return;
    this.shuttingDown = true;
    this.manualStopRequested = true;
    this.clearMonitorTimer();
    this.clearRetryTimer();
    this.clearCooldownTimer();
    this.clearRecoveryTimer();
    this.clearConnectTimeout();

    if (this.bot) {
      this.addLog('info', 'system', 'Graceful shutdown: disconnecting bot cleanly...');
      await this.teardownBot('Application shutdown', false, false);
    }
  }

  private attachBotListeners(bot: Bot, sessionToken: number): void {
    bot.once('login', () => {
      if (this.currentSessionToken !== sessionToken) return;
      this.serverVersion = bot.version || this.config.version;
      this.addLog('info', 'bot', `Logged in to server (detected version: ${this.serverVersion}). Waiting for spawn...`);
      this.emitStatus();
    });

    bot.once('spawn', () => {
      if (this.currentSessionToken !== sessionToken) return;
      this.clearConnectTimeout();
      this.connectedAt = new Date().toISOString();
      this.reconnectAttempt = 0;
      this.lagStrikes = 0;
      this.recoveryGoodChecks = 0;
      this.lastError = null;
      this.nextRetryAt = null;
      this.cooldownUntil = null;
      this.serverVersion = bot.version || this.config.version;
      this.setState('connected');
      this.addLog('success', 'bot', `Connected as "${this.config.username}" on ${this.config.host}:${this.config.port}. Monitoring ping and TPS passively (no fake activity).`);
      this.updatePlayerCounts(bot);
      this.startMonitorTimer(sessionToken);
      this.emitStatus();
    });

    // Listen to server time updates strictly for passive TPS measurement
    bot.on('time', () => {
      if (this.currentSessionToken !== sessionToken) return;
      const timeObj = bot.time as unknown as Record<string, unknown> | undefined;
      if (!timeObj) return;
      const age = timeObj.bigAge ?? timeObj.age;
      this.tpsTracker.recordAge(age);
    });

    bot.on('playerJoined', () => {
      if (this.currentSessionToken !== sessionToken) return;
      this.updatePlayerCounts(bot);
    });

    bot.on('playerLeft', () => {
      if (this.currentSessionToken !== sessionToken) return;
      this.updatePlayerCounts(bot);
    });

    bot.on('kicked', (reason: unknown, loggedIn: boolean) => {
      if (this.currentSessionToken !== sessionToken) return;
      const cleanReason = sanitizeText(reason) || 'Kicked by server without a message.';
      this.lastDisconnectReason = cleanReason;
      this.addLog('error', 'bot', `Kicked (${loggedIn ? 'in-game' : 'login'}): ${cleanReason}`);

      if (isOfflineHostingMessage(cleanReason)) {
        this.setError('HOSTING_OFFLINE', 'Server is offline', `${cleanReason} CraftGuard stopped retrying and will not wake a stopped server.`, false);
      } else if (isPermanentRejectionMessage(cleanReason)) {
        this.setError('CONNECTION_REJECTED', 'Server rejected connection', `${cleanReason} Auto-reconnect stopped to respect server rules.`, false);
      } else {
        this.setError('KICKED', 'Disconnected by server', cleanReason, true);
      }
    });

    bot.on('error', (err: Error) => {
      if (this.currentSessionToken !== sessionToken) return;
      const mapped = this.classifyError(err);
      this.addLog('error', 'bot', `${mapped.title}: ${mapped.detail}`);
      this.setError(mapped.code, mapped.title, mapped.detail, mapped.canAutoRetry);
    });

    bot.once('end', (reason: string) => {
      if (this.currentSessionToken !== sessionToken) return;
      this.handleUnexpectedEnd(sanitizeText(reason) || 'Connection ended');
    });
  }

  private handleUnexpectedEnd(reason: string): void {
    this.clearConnectTimeout();
    this.clearMonitorTimer();
    this.bot = null;
    this.connectedAt = null;
    this.pingMs = null;
    this.tpsTracker.reset();
    this.playersOnline = null;
    this.playersMax = null;
    this.lastDisconnectedAt = new Date().toISOString();
    this.lastDisconnectReason = this.lastDisconnectReason || reason;

    const wasOverloaded = this.state === 'overloaded_paused';
    const wasManual = this.manualStopRequested;

    if (wasManual || this.shuttingDown) {
      this.startCooldownTimer(false);
      this.setState(this.cooldownUntil && this.cooldownUntil > Date.now() ? 'cooldown' : 'stopped');
      this.emitStatus();
      return;
    }

    if (wasOverloaded) {
      this.addLog('warn', 'monitor', `Disconnected due to high server load (${reason}).`);
      this.startCooldownTimer(false);
      this.scheduleRecoveryWatcher();
      this.emitStatus();
      return;
    }

    this.addLog('warn', 'bot', `Disconnected: ${reason}`);

    // Do not retry if the error is clearly offline-host, version mismatch, ban, whitelist, or online-mode
    const errorBlocked = this.lastError !== null && !this.lastError.canAutoRetry;
    if (errorBlocked) {
      this.addLog('warn', 'policy', 'Auto-reconnect stopped because this error requires manual action or the server is offline/restricted.');
      this.startCooldownTimer(false);
      this.setState('error');
      this.emitStatus();
      return;
    }

    if (!this.config.autoReconnect) {
      this.addLog('info', 'system', 'Auto-reconnect is OFF. Staying disconnected.');
      this.startCooldownTimer(false);
      this.setState(this.cooldownUntil && this.cooldownUntil > Date.now() ? 'cooldown' : 'stopped');
      this.emitStatus();
      return;
    }

    if (!this.config.serverPermitsAutomation) {
      this.addLog('warn', 'policy', 'Auto-reconnect skipped because "Server permits automated connections" is OFF.');
      this.startCooldownTimer(false);
      this.setState(this.cooldownUntil && this.cooldownUntil > Date.now() ? 'cooldown' : 'stopped');
      this.emitStatus();
      return;
    }

    this.scheduleExponentialBackoffReconnect();
  }

  private async teardownBot(reason: string, scheduleRetry: boolean, applyCooldown: boolean): Promise<void> {
    this.currentSessionToken++;
    this.clearConnectTimeout();
    this.clearMonitorTimer();

    const activeBot = this.bot;
    this.bot = null;
    this.connectedAt = null;
    this.pingMs = null;
    this.tpsTracker.reset();
    this.playersOnline = null;
    this.playersMax = null;
    this.lastDisconnectedAt = new Date().toISOString();
    this.lastDisconnectReason = reason;

    if (activeBot) {
      try {
        activeBot.removeAllListeners('end');
        activeBot.quit(reason);
      } catch {
        // Ignore quit errors on broken sockets
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
      try {
        activeBot.end(reason);
      } catch {
        // Already ended
      }
    }

    if (applyCooldown && !this.shuttingDown) {
      this.startCooldownTimer(false);
    }

    if (scheduleRetry && !this.manualStopRequested && !this.shuttingDown) {
      if (this.config.autoReconnect && this.config.serverPermitsAutomation) {
        this.scheduleExponentialBackoffReconnect();
        return;
      }
    }

    if (!this.shuttingDown) {
      this.setState(this.cooldownUntil && this.cooldownUntil > Date.now() ? 'cooldown' : 'stopped');
      this.emitStatus();
    }
  }

  private scheduleExponentialBackoffReconnect(): void {
    this.clearRetryTimer();

    if (this.reconnectAttempt >= this.config.maxReconnectAttempts) {
      const msg = `Stopped retrying after ${this.config.maxReconnectAttempts} reconnect attempts. Check the server manually before pressing Start Bot.`;
      this.addLog('error', 'monitor', msg);
      this.setError('MAX_RETRIES', 'Reconnect limit reached', msg, false);
      this.setState('error');
      this.emitStatus();
      return;
    }

    this.reconnectAttempt += 1;
    const rawDelaySec = Math.min(
      this.config.maxBackoffSec,
      this.config.baseBackoffSec * Math.pow(2, this.reconnectAttempt - 1),
    );
    const jitter = Math.floor(Math.random() * Math.min(5, Math.max(1, rawDelaySec * 0.1)));
    const delaySec = Math.max(this.config.disconnectCooldownSec, rawDelaySec + jitter);

    this.cooldownUntil = Date.now() + this.config.disconnectCooldownSec * 1000;
    this.nextRetryAt = Date.now() + delaySec * 1000;
    this.setState('reconnecting');
    this.addLog(
      'info',
      'monitor',
      `Scheduling reconnect attempt ${this.reconnectAttempt}/${this.config.maxReconnectAttempts} in ${delaySec}s (exponential backoff).`,
    );

    this.startCooldownTimer(true);

    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.nextRetryAt = null;
      if (this.manualStopRequested || this.shuttingDown || !this.config.autoReconnect || !this.config.serverPermitsAutomation) {
        this.setState('stopped');
        this.emitStatus();
        return;
      }
      void this.startBot('auto_reconnect');
    }, delaySec * 1000);

    this.emitStatus();
  }

  private startMonitorTimer(sessionToken: number): void {
    this.clearMonitorTimer();
    this.monitorTimer = setInterval(() => {
      if (this.currentSessionToken !== sessionToken || !this.bot || this.state !== 'connected') {
        this.clearMonitorTimer();
        return;
      }

      const rawPing = this.bot.player?.ping;
      this.pingMs = typeof rawPing === 'number' && Number.isFinite(rawPing) && rawPing >= 0 ? Math.round(rawPing) : null;
      const tps = this.tpsTracker.getTps();

      this.updatePlayerCounts(this.bot);

      const point: TelemetryPoint = {
        timestamp: Date.now(),
        ping: this.pingMs,
        tps,
      };
      this.telemetry.push(point);
      if (this.telemetry.length > MAX_TELEMETRY) {
        this.telemetry.shift();
      }
      this.emit('telemetry', point);

      // Evaluate High Load Protection
      if (this.config.highLoadProtection) {
        const highPing = this.pingMs !== null && this.pingMs > this.config.maxPingMs;
        const lowTps = tps !== null && tps < this.config.minTps;

        if (highPing || lowTps) {
          this.lagStrikes += 1;
          const details: string[] = [];
          if (highPing && this.pingMs !== null) details.push(`ping ${this.pingMs}ms > ${this.config.maxPingMs}ms`);
          if (lowTps && tps !== null) details.push(`TPS ${tps} < ${this.config.minTps}`);
          this.addLog(
            'warn',
            'monitor',
            `High load warning (${this.lagStrikes}/${this.config.lagStrikesThreshold}): ${details.join(', ')}.`,
          );

          if (this.lagStrikes >= this.config.lagStrikesThreshold) {
            void this.triggerHighLoadDisconnect(details.join(', '));
            return;
          }
        } else if (this.lagStrikes > 0) {
          this.lagStrikes = 0;
          this.addLog('info', 'monitor', 'Server latency and TPS returned within safe thresholds.');
        }
      }

      this.emitStatus();
    }, MONITOR_INTERVAL_MS);
  }

  private async triggerHighLoadDisconnect(detail: string): Promise<void> {
    this.clearMonitorTimer();
    this.lagStrikes = 0;
    this.setState('overloaded_paused');
    this.setError(
      'HIGH_LOAD',
      'Disconnected to protect server',
      `Server load exceeded configured limits (${detail}). Waiting for recovery before reconnecting.`,
      true,
    );
    this.addLog('warn', 'monitor', `High Load Protection triggered (${detail}). Disconnecting cleanly.`);

    const activeBot = this.bot;
    this.bot = null;
    this.connectedAt = null;
    this.pingMs = null;
    this.tpsTracker.reset();
    this.lastDisconnectedAt = new Date().toISOString();
    this.lastDisconnectReason = `High Load Protection (${detail})`;

    if (activeBot) {
      try {
        activeBot.removeAllListeners('end');
        activeBot.quit('High load protection');
      } catch {
        // Ignore
      }
      setTimeout(() => {
        try {
          activeBot.end('High load protection');
        } catch {
          // Ignore
        }
      }, 150);
    }

    this.startCooldownTimer(false);
    this.scheduleRecoveryWatcher();
    this.emitStatus();
  }

  private scheduleRecoveryWatcher(): void {
    this.clearRecoveryTimer();
    this.recoveryGoodChecks = 0;

    if (!this.config.autoReconnect || !this.config.serverPermitsAutomation || !this.config.highLoadProtection) {
      this.addLog('info', 'policy', 'High-load pause active. Automatic recovery reconnect is disabled by your current switches.');
      this.setState('overloaded_paused');
      this.emitStatus();
      return;
    }

    this.setState('waiting_recovery');
    const recoveryPingTarget = Math.round(this.config.maxPingMs * 0.75);
    this.addLog(
      'info',
      'monitor',
      `Watching server recovery every ${this.config.recoveryCheckIntervalSec}s (requires ping ≤ ${recoveryPingTarget}ms for ${this.config.recoveryConsecutiveChecks} checks).`,
    );

    const runCheck = async () => {
      if (this.manualStopRequested || this.shuttingDown || this.bot !== null) {
        this.clearRecoveryTimer();
        return;
      }
      if (!this.config.autoReconnect || !this.config.serverPermitsAutomation) {
        this.clearRecoveryTimer();
        this.setState('overloaded_paused');
        this.emitStatus();
        return;
      }

      // Respect disconnect cooldown
      if (this.cooldownUntil && this.cooldownUntil > Date.now()) {
        return;
      }

      const probe = await probeMinecraftServer(this.config.host, this.config.port, this.config.version);
      this.lastProbe = probe;

      if (!probe.online) {
        this.clearRecoveryTimer();
        this.setError(
          'SERVER_OFFLINE',
          'Server went offline',
          'Server stopped responding during recovery watch. Stopped checking so CraftGuard never attempts to wake a stopped server.',
          false,
        );
        this.setState('error');
        this.addLog('error', 'monitor', 'Server appears offline during recovery check. Recovery watch stopped.');
        this.emitStatus();
        return;
      }

      const latency = probe.latencyMs;
      if (latency !== null && latency <= recoveryPingTarget) {
        this.recoveryGoodChecks += 1;
        this.addLog(
          'info',
          'monitor',
          `Recovery check passed (${this.recoveryGoodChecks}/${this.config.recoveryConsecutiveChecks}): ${latency}ms ≤ ${recoveryPingTarget}ms.`,
        );
        if (this.recoveryGoodChecks >= this.config.recoveryConsecutiveChecks) {
          this.clearRecoveryTimer();
          this.addLog('success', 'monitor', 'Server has recovered. Reconnecting now...');
          void this.startBot('recovery');
          return;
        }
      } else {
        this.recoveryGoodChecks = 0;
        this.addLog(
          'warn',
          'monitor',
          `Server still busy (${latency ?? '?'}ms > ${recoveryPingTarget}ms). Continuing cooldown...`,
        );
      }

      this.emitStatus();
    };

    this.recoveryTimer = setInterval(() => {
      void runCheck();
    }, this.config.recoveryCheckIntervalSec * 1000);
    this.emitStatus();
  }

  private startCooldownTimer(keepCurrentState: boolean): void {
    this.clearCooldownTimer();
    const ms = this.config.disconnectCooldownSec * 1000;
    this.cooldownUntil = Date.now() + ms;
    this.cooldownTimer = setTimeout(() => {
      this.cooldownTimer = null;
      this.cooldownUntil = null;
      if (!keepCurrentState && this.state === 'cooldown') {
        this.setState('stopped');
      }
      this.emitStatus();
    }, ms);
  }

  private updatePlayerCounts(bot: Bot): void {
    const names = Object.keys(bot.players ?? {});
    this.playersOnline = names.length > 0 ? names.length : this.playersOnline;
  }

  private classifyError(err: unknown): { code: string; title: string; detail: string; canAutoRetry: boolean } {
    const raw = sanitizeText(err);
    if (/ECONNREFUSED/i.test(raw)) {
      return {
        code: 'ECONNREFUSED',
        title: 'Server refused connection',
        detail: 'The server appears to be offline or the port number is incorrect.',
        canAutoRetry: false,
      };
    }
    if (/ENOTFOUND|EAI_AGAIN/i.test(raw)) {
      return {
        code: 'DNS_NOT_FOUND',
        title: 'Server address not found',
        detail: 'Check the spelling of your server IP or domain name.',
        canAutoRetry: false,
      };
    }
    if (/ETIMEDOUT|timed out/i.test(raw)) {
      return {
        code: 'TIMEOUT',
        title: 'Connection timed out',
        detail: 'The server did not reply. It may be offline, overloaded, or blocking this port.',
        canAutoRetry: true,
      };
    }
    if (/ECONNRESET|socket hang up|pipe/i.test(raw)) {
      return {
        code: 'NETWORK_RESET',
        title: 'Network connection dropped',
        detail: 'The connection was interrupted unexpectedly.',
        canAutoRetry: true,
      };
    }
    if (/version|protocol|unsupported/i.test(raw)) {
      return {
        code: 'VERSION_MISMATCH',
        title: 'Minecraft version mismatch',
        detail: 'Choose the exact Java Edition version used by your server in Settings.',
        canAutoRetry: false,
      };
    }
    if (isOfflineHostingMessage(raw)) {
      return {
        code: 'HOSTING_OFFLINE',
        title: 'Hosting server is stopped',
        detail: `${raw} Start your server manually in your hosting panel first.`,
        canAutoRetry: false,
      };
    }
    if (isPermanentRejectionMessage(raw)) {
      return {
        code: 'CONNECTION_REJECTED',
        title: 'Connection rejected',
        detail: `${raw} Make sure the server uses offline-mode and permits this bot.`,
        canAutoRetry: false,
      };
    }
    return {
      code: 'CONNECTION_ERROR',
      title: 'Connection failed',
      detail: raw || 'Unable to connect to the Minecraft server.',
      canAutoRetry: true,
    };
  }

  private setState(next: BotConnectionState): void {
    this.state = next;
    this.emitStatus();
  }

  private setError(code: string, title: string, detail: string, canAutoRetry: boolean): void {
    this.lastError = {
      code,
      title,
      detail,
      canAutoRetry,
      timestamp: new Date().toISOString(),
    };
    if (!this.bot && !canAutoRetry) {
      this.state = 'error';
    }
    this.emitStatus();
  }

  private addLog(level: LogLevel, source: LogEntry['source'], message: string): void {
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      level,
      source,
      message: sanitizeText(message),
    };
    this.logs.push(entry);
    if (this.logs.length > MAX_LOGS) {
      this.logs.shift();
    }
    this.emit('log', entry);
  }

  private emitStatus(): void {
    this.emit('status', this.getStatusSnapshot());
  }

  private clearMonitorTimer(): void {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }
  }

  private clearRetryTimer(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
    this.nextRetryAt = null;
  }

  private clearCooldownTimer(): void {
    if (this.cooldownTimer) {
      clearTimeout(this.cooldownTimer);
      this.cooldownTimer = null;
    }
  }

  private clearRecoveryTimer(): void {
    if (this.recoveryTimer) {
      clearInterval(this.recoveryTimer);
      this.recoveryTimer = null;
    }
  }

  private clearConnectTimeout(): void {
    if (this.connectTimeoutTimer) {
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = null;
    }
  }
}
