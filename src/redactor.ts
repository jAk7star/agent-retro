/**
 * Privacy-by-design redaction utilities.
 * Strips API keys, JWTs, emails, local user paths, and URLs with credentials
 * before any text preview is written to reports or dashboards.
 */

const REDACTION_RULES: Array<{ pattern: RegExp; replacement: string }> = [
  // OpenAI / Anthropic / Stripe / Google / GitHub / Slack keys
  { pattern: /\b(sk-[a-zA-Z0-9_-]{16,})\b/g, replacement: '[REDACTED_API_KEY]' },
  { pattern: /\b(AIza[0-9A-Za-z_-]{20,})\b/g, replacement: '[REDACTED_GOOGLE_KEY]' },
  { pattern: /\b(gh[pousr]_[A-Za-z0-9_]{20,})\b/g, replacement: '[REDACTED_GH_TOKEN]' },
  { pattern: /\b(xox[baprs]-[0-9A-Za-z-]{10,})\b/g, replacement: '[REDACTED_SLACK_TOKEN]' },
  // Bearer / JWT tokens
  { pattern: /\bBearer\s+[A-Za-z0-9._-]{20,}/gi, replacement: 'Bearer [REDACTED_TOKEN]' },
  { pattern: /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replacement: '[REDACTED_JWT]' },
  // Key-value secret assignments
  {
    pattern: /\b((?:api[_-]?key|secret|token|password|passwd|supabase[_-]?key|service[_-]?role)\s*[:=]\s*['"]?)([^\s'",;]{8,})/gi,
    replacement: '$1[REDACTED_SECRET]',
  },
  // Emails
  { pattern: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, replacement: '[REDACTED_EMAIL]' },
  // URLs with embedded credentials
  { pattern: /(https?:\/\/)([^:@\s]+):([^@\s]+)@/gi, replacement: '$1[REDACTED_CREDS]@' },
  // Windows & POSIX user home directories
  { pattern: /[A-Za-z]:\\Users\\[^\\\s"'`]+/g, replacement: 'C:\\Users\\[USER]' },
  { pattern: /\/(?:Users|home)\/[^/\s"'`]+/g, replacement: '/home/[USER]' },
  // IPv4 addresses (non-localhost)
  { pattern: /\b(?!127\.0\.0\.1\b)(?!0\.0\.0\.0\b)(?:\d{1,3}\.){3}\d{1,3}\b/g, replacement: '[REDACTED_IP]' },
];

export function redactText(input: string): string {
  if (!input) return '';
  let result = input;
  for (const rule of REDACTION_RULES) {
    result = result.replace(rule.pattern, rule.replacement);
  }
  return result;
}

export function sanitizePreview(input: string, redact: boolean, maxLen = 110): string {
  const cleaned = input.replace(/\s+/g, ' ').trim();
  const safe = redact ? redactText(cleaned) : cleaned;
  if (safe.length <= maxLen) return safe;
  return `${safe.slice(0, maxLen - 1)}…`;
}
