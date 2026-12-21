/**
 * Measures real Minecraft server TPS (ticks per second) from incoming server
 * `time` packets using world-age deltas over wall-clock time.
 * Never fabricates synthetic TPS values: returns null until enough real samples arrive.
 */
export class TpsTracker {
  private lastAge: bigint | null = null;
  private lastWallMs: number | null = null;
  private samples: number[] = [];
  private readonly maxSamples = 6;
  private currentTps: number | null = null;

  reset(): void {
    this.lastAge = null;
    this.lastWallMs = null;
    this.samples = [];
    this.currentTps = null;
  }

  recordAge(ageInput: unknown): void {
    const now = Date.now();
    const age = this.toBigInt(ageInput);
    if (age === null) return;

    if (this.lastAge !== null && this.lastWallMs !== null) {
      const tickDelta = Number(age - this.lastAge);
      const elapsedSec = (now - this.lastWallMs) / 1000;

      // Normal Minecraft time packets arrive about every 1 second (20 ticks).
      // Ignore resets, negative jumps, or absurd spikes caused by reconnects/lag pauses > 15s.
      if (tickDelta > 0 && tickDelta <= 300 && elapsedSec >= 0.4 && elapsedSec <= 15) {
        const estimated = Math.min(20, Math.max(0, tickDelta / elapsedSec));
        this.samples.push(estimated);
        if (this.samples.length > this.maxSamples) {
          this.samples.shift();
        }
        const sum = this.samples.reduce((acc, v) => acc + v, 0);
        this.currentTps = Math.round((sum / this.samples.length) * 10) / 10;
      }
    }

    this.lastAge = age;
    this.lastWallMs = now;
  }

  getTps(): number | null {
    if (this.currentTps === null || this.lastWallMs === null) return null;
    // If no time update arrived in the last 15 seconds, mark as unavailable/stale
    if (Date.now() - this.lastWallMs > 15000) return null;
    return this.currentTps;
  }

  hasSamples(): boolean {
    return this.getTps() !== null;
  }

  private toBigInt(value: unknown): bigint | null {
    try {
      if (typeof value === 'bigint') return value;
      if (typeof value === 'number' && Number.isFinite(value)) return BigInt(Math.floor(value));
      if (Array.isArray(value) && value.length === 2) {
        // node-minecraft-protocol legacy [high, low] int64 representation
        const high = BigInt(value[0]);
        const low = BigInt(value[1] >>> 0);
        return (high << 32n) | low;
      }
      if (typeof value === 'string' && /^-?\d+$/.test(value)) return BigInt(value);
    } catch {
      return null;
    }
    return null;
  }
}
