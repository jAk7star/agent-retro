import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentAdapter, NormalizedSession, NormalizedTurn } from '../types.js';
import { extractSlashCommands } from './antigravity.js';

interface GeminiCliMessage {
  id?: string;
  timestamp?: string;
  type?: string;
  content?: unknown;
  model?: string;
  tokens?: {
    input?: number;
    output?: number;
    cached?: number;
    thoughts?: number;
    tool?: number;
    total?: number;
  };
  toolCalls?: Array<{ name?: string }>;
}

interface GeminiCliSession {
  sessionId?: string;
  startTime?: string;
  lastUpdated?: string;
  messages?: GeminiCliMessage[];
}

async function walkSessionJson(dir: string): Promise<string[]> {
  const results: string[] = [];
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return results;
  }

  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkSessionJson(full)));
    } else if (entry.isFile() && entry.name.startsWith('session-') && entry.name.endsWith('.json')) {
      results.push(full);
    }
  }
  return results;
}

function normalizeContent(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part;
        if (part && typeof part === 'object' && 'text' in part && typeof (part as { text?: unknown }).text === 'string') {
          return (part as { text: string }).text;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  return '';
}

export class GeminiCliAdapter implements AgentAdapter {
  readonly name = 'gemini-cli' as const;
  readonly displayName = 'Gemini CLI';

  defaultPaths(): string[] {
    return [path.join(os.homedir(), '.gemini', 'tmp')];
  }

  async discover(customRoot?: string): Promise<string[]> {
    const roots = customRoot ? [customRoot] : this.defaultPaths();
    const files: string[] = [];
    for (const root of roots) {
      files.push(...(await walkSessionJson(root)));
    }
    return files;
  }

  async parseFile(filePath: string): Promise<NormalizedSession | null> {
    let raw: string;
    try {
      raw = await fs.readFile(filePath, 'utf8');
    } catch {
      return null;
    }

    let doc: GeminiCliSession;
    try {
      doc = JSON.parse(raw) as GeminiCliSession;
    } catch {
      return null;
    }

    if (!Array.isArray(doc.messages) || doc.messages.length === 0) return null;

    const turns: NormalizedTurn[] = [];
    for (const msg of doc.messages) {
      const ts = msg.timestamp || doc.startTime || new Date().toISOString();
      const text = normalizeContent(msg.content);

      if (msg.type === 'user') {
        if (!text.trim()) continue;
        turns.push({
          role: 'user',
          timestamp: ts,
          content: text,
          toolCalls: [],
          slashCommands: extractSlashCommands(text),
        });
      } else if (msg.type === 'gemini' || msg.type === 'assistant') {
        const inputTokens = Number(msg.tokens?.input ?? 0);
        const cacheReadTokens = Number(msg.tokens?.cached ?? 0);
        const outputTokens = Number(msg.tokens?.output ?? 0) + Number(msg.tokens?.thoughts ?? 0);
        const hasTokens = inputTokens > 0 || cacheReadTokens > 0 || outputTokens > 0;
        const toolCalls = Array.isArray(msg.toolCalls)
          ? msg.toolCalls.map((t) => t?.name || '').filter(Boolean)
          : [];

        turns.push({
          role: 'assistant',
          timestamp: ts,
          content: text,
          model: msg.model || 'gemini-cli',
          tokens: hasTokens
            ? {
                inputTokens,
                cacheReadTokens,
                outputTokens,
                estimated: false,
              }
            : undefined,
          toolCalls,
          slashCommands: [],
        });
      }
    }

    if (turns.length === 0) return null;

    return {
      id: doc.sessionId || path.basename(filePath, '.json'),
      agent: this.name,
      startedAt: doc.startTime || turns[0].timestamp,
      endedAt: doc.lastUpdated || turns[turns.length - 1].timestamp,
      turns,
    };
  }
}
