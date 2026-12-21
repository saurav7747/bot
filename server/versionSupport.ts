import mcData from 'minecraft-data';
import mineflayer from 'mineflayer';

export interface VersionCheckResult {
  version: string;
  knownInMcData: boolean;
  supportedByMineflayer: boolean;
  protocol: number | null;
  latestSupported: string;
}

const KNOWN_RELEASES = mcData.versions.pc
  .filter((v) => /^(?:26\.\d+(?:\.\d+)?|1\.\d+(?:\.\d+)?)$/.test(v.minecraftVersion))
  .map((v) => v.minecraftVersion);

export function getLatestSupportedVersion(): string {
  const tested = mineflayer.testedVersions;
  return tested[tested.length - 1] || '26.1';
}

export function isVersionSupportedByMineflayer(version: string): boolean {
  if (!version || version === 'auto') return true;
  try {
    return Boolean(mcData(version));
  } catch {
    return false;
  }
}

export function checkVersionSupport(version: string): VersionCheckResult {
  const clean = version.trim();
  const latestSupported = getLatestSupportedVersion();
  if (!clean || clean === 'auto') {
    return {
      version: 'auto',
      knownInMcData: true,
      supportedByMineflayer: true,
      protocol: null,
      latestSupported,
    };
  }

  const entry = mcData.versions.pc.find((v) => v.minecraftVersion === clean);
  const supported = isVersionSupportedByMineflayer(clean);
  return {
    version: clean,
    knownInMcData: Boolean(entry),
    supportedByMineflayer: supported,
    protocol: entry ? entry.version : null,
    latestSupported,
  };
}

export function getKnownModernVersions(): string[] {
  return KNOWN_RELEASES.slice(0, 40);
}
