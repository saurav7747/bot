import mc from 'minecraft-protocol';
import { isOfflineHostingMessage, sanitizeText } from './logSanitizer.ts';
import type { ServerProbeResult } from './types.ts';
import { isVersionSupportedByMineflayer } from './versionSupport.ts';

export async function probeMinecraftServer(host: string, port: number, version?: string): Promise<ServerProbeResult> {
  const checkedAt = new Date().toISOString();
  if (!host.trim()) {
    return {
      online: false,
      host,
      port,
      latencyMs: null,
      versionName: null,
      protocol: null,
      playersOnline: null,
      playersMax: null,
      motd: null,
      hostingNotice: null,
      error: 'Enter a server IP or domain first.',
      checkedAt,
    };
  }

  try {
    const pingVersion = version && version !== 'auto' && isVersionSupportedByMineflayer(version)
      ? version
      : undefined;

    const response = await new Promise<Record<string, unknown>>((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error('ETIMEDOUT: Server did not respond within 6 seconds.'));
      }, 6000);

      mc.ping(
        {
          host,
          port,
          version: pingVersion,
        },
        (err: Error | null, res: unknown) => {
          clearTimeout(timer);
          if (err) return reject(err);
          resolve((res ?? {}) as Record<string, unknown>);
        },
      );
    });

    const motd = sanitizeText(response.description ?? '');
    const versionObj = (response.version ?? {}) as Record<string, unknown>;
    const playersObj = (response.players ?? {}) as Record<string, unknown>;
    const latencyRaw = typeof response.latency === 'number' && Number.isFinite(response.latency)
      ? Math.round(response.latency)
      : null;

    const offlineBanner = isOfflineHostingMessage(motd);
    const hostingNotice = offlineBanner
      ? 'This host reports the server is stopped or offline. CraftGuard will never try to wake or restart a stopped server.'
      : host.toLowerCase().includes('aternos')
        ? 'Aternos detected: keep automation limited to manual checks only. Do not bypass inactivity restrictions.'
        : null;

    return {
      online: !offlineBanner,
      host,
      port,
      latencyMs: latencyRaw,
      versionName: typeof versionObj.name === 'string' ? sanitizeText(versionObj.name) : null,
      protocol: typeof versionObj.protocol === 'number' ? versionObj.protocol : null,
      playersOnline: typeof playersObj.online === 'number' ? playersObj.online : null,
      playersMax: typeof playersObj.max === 'number' ? playersObj.max : null,
      motd: motd || null,
      hostingNotice,
      error: offlineBanner ? 'Server host returned an offline status banner.' : null,
      checkedAt,
    };
  } catch (err) {
    const rawMsg = sanitizeText(err);
    let friendly = 'Server could not be reached.';
    if (/ECONNREFUSED/i.test(rawMsg)) {
      friendly = 'Connection refused. The server is likely offline or the port is wrong.';
    } else if (/ENOTFOUND|EAI_AGAIN/i.test(rawMsg)) {
      friendly = 'Server address not found. Check the IP or domain spelling.';
    } else if (/ETIMEDOUT|timed out/i.test(rawMsg)) {
      friendly = 'Connection timed out. The server is offline, asleep, or blocked by a firewall.';
    } else if (/EHOSTUNREACH|ENETUNREACH/i.test(rawMsg)) {
      friendly = 'Network route unavailable. Check the server address and try again.';
    } else if (rawMsg) {
      friendly = rawMsg;
    }

    return {
      online: false,
      host,
      port,
      latencyMs: null,
      versionName: null,
      protocol: null,
      playersOnline: null,
      playersMax: null,
      motd: null,
      hostingNotice: host.toLowerCase().includes('aternos')
        ? 'Aternos detected: stopped servers must be started manually in Aternos.'
        : null,
      error: friendly,
      checkedAt,
    };
  }
}
