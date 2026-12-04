import type { AgentAdapter, AgentSource, NormalizedSession } from '../types.js';
import { AntigravityAdapter } from './antigravity.js';
import { ClaudeCodeAdapter } from './claude-code.js';
import { CodexAdapter } from './codex.js';
import { GeminiCliAdapter } from './gemini-cli.js';

export const ALL_ADAPTERS: AgentAdapter[] = [
  new AntigravityAdapter(),
  new CodexAdapter(),
  new GeminiCliAdapter(),
  new ClaudeCodeAdapter(),
];

export interface LoadSessionsOptions {
  agents?: Array<Exclude<AgentSource, 'demo'>>;
  sinceDays?: number;
  customRoots?: Partial<Record<Exclude<AgentSource, 'demo'>, string>>;
}

export async function loadSessions(options: LoadSessionsOptions = {}): Promise<NormalizedSession[]> {
  const selected = options.agents?.length
    ? ALL_ADAPTERS.filter((a) => options.agents!.includes(a.name))
    : ALL_ADAPTERS;

  const cutoffMs =
    typeof options.sinceDays === 'number' && options.sinceDays > 0
      ? Date.now() - options.sinceDays * 86_400_000
      : 0;

  const sessions: NormalizedSession[] = [];

  for (const adapter of selected) {
    const customRoot = options.customRoots?.[adapter.name];
    const files = await adapter.discover(customRoot);

    // Parse in bounded batches for speed without exhausting file descriptors
    const BATCH = 25;
    for (let i = 0; i < files.length; i += BATCH) {
      const batch = files.slice(i, i + BATCH);
      const parsed = await Promise.all(batch.map((f) => adapter.parseFile(f)));
      for (const session of parsed) {
        if (!session) continue;
        if (cutoffMs > 0) {
          const endMs = Date.parse(session.endedAt || session.startedAt);
          if (!Number.isNaN(endMs) && endMs < cutoffMs) continue;
        }
        sessions.push(session);
      }
    }
  }

  return sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export { AntigravityAdapter, ClaudeCodeAdapter, CodexAdapter, GeminiCliAdapter };
