import { describe, expect, it } from 'vitest';
import { redactText, sanitizePreview } from '../src/redactor.js';

describe('redactor', () => {
  it('masks API keys, emails, JWTs, and local user paths', () => {
    const raw =
      'Check C:\\Users\\Alice\\project with key sk-proj-1234567890abcdef123456 and email alice@example.com plus token eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U';
    const out = redactText(raw);
    expect(out).not.toContain('Alice');
    expect(out).not.toContain('sk-proj-1234567890abcdef123456');
    expect(out).not.toContain('alice@example.com');
    expect(out).not.toContain('eyJhbGciOiJIUzI1NiJ9');
    expect(out).toContain('C:\\Users\\[USER]');
    expect(out).toContain('[REDACTED_API_KEY]');
    expect(out).toContain('[REDACTED_EMAIL]');
    expect(out).toContain('[REDACTED_JWT]');
  });

  it('truncates long previews cleanly', () => {
    const preview = sanitizePreview('a'.repeat(200), true, 40);
    expect(preview.length).toBe(40);
    expect(preview.endsWith('…')).toBe(true);
  });
});
