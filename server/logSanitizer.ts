const ANSI_REGEX = /\u001b\[[0-9;]*m/g;
const MC_FORMAT_REGEX = /§[0-9a-fk-or]/gi;

const SENSITIVE_PATTERNS: Array<[RegExp, string]> = [
  [/(\/(?:login|register|l|reg|changepassword)\s+)(\S+)/gi, '$1[redacted]'],
  [/((?:password|passwd|pwd|secret|token|apikey|api_key|access_token|auth_token|bearer)\s*[:=]\s*)(["']?)[^\s"',;}]+(["']?)/gi, '$1$2[redacted]$3'],
  [/(Bearer\s+)[A-Za-z0-9._\-]{12,}/gi, '$1[redacted]'],
  [/(eyJ[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{10,}\.[A-Za-z0-9_\-]{6,})/g, '[redacted-jwt]'],
];

export function sanitizeText(input: unknown): string {
  const raw = extractReadableText(input);
  let cleaned = raw
    .replace(ANSI_REGEX, '')
    .replace(MC_FORMAT_REGEX, '')
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [pattern, replacement] of SENSITIVE_PATTERNS) {
    cleaned = cleaned.replace(pattern, replacement);
  }

  if (cleaned.length > 600) {
    return `${cleaned.slice(0, 597)}...`;
  }
  return cleaned;
}

export function extractReadableText(value: unknown, depth = 0): string {
  if (depth > 6 || value === null || value === undefined) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        return extractReadableText(parsed, depth + 1);
      } catch {
        return value;
      }
    }
    return value;
  }
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value instanceof Error) return value.message || String(value);
  if (Array.isArray(value)) {
    return value.map((item) => extractReadableText(item, depth + 1)).filter(Boolean).join(' ');
  }
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    const parts: string[] = [];
    if (typeof obj.text === 'string') parts.push(obj.text);
    if (typeof obj.translate === 'string') parts.push(obj.translate);
    if (Array.isArray(obj.with)) parts.push(extractReadableText(obj.with, depth + 1));
    if (Array.isArray(obj.extra)) parts.push(extractReadableText(obj.extra, depth + 1));
    if (obj.value && typeof obj.value === 'object') parts.push(extractReadableText(obj.value, depth + 1));
    if (parts.length > 0) return parts.join(' ');
    try {
      return JSON.stringify(obj);
    } catch {
      return '[unreadable object]';
    }
  }
  return String(value);
}

export function isOfflineHostingMessage(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('server is offline') ||
    lower.includes('this server is offline') ||
    lower.includes('server is currently offline') ||
    lower.includes('server not found') ||
    lower.includes('start this server') ||
    lower.includes('aternos.org') ||
    lower.includes('falixnodes') && lower.includes('offline') ||
    lower.includes('hibernating') ||
    lower.includes('server is stopped') ||
    lower.includes('is currently stopped')
  );
}

export function isPermanentRejectionMessage(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('banned') ||
    lower.includes('not white-listed') ||
    lower.includes('not whitelisted') ||
    lower.includes('whitelist') ||
    lower.includes('invalid session') ||
    lower.includes('failed to verify username') ||
    lower.includes('online-mode') ||
    lower.includes('bot') && (lower.includes('not allowed') || lower.includes('forbidden') || lower.includes('blocked') || lower.includes('disallowed')) ||
    lower.includes('automated') && (lower.includes('not allowed') || lower.includes('prohibited')) ||
    lower.includes('duplicate_login') ||
    lower.includes('logged in from another location')
  );
}
