import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentAdapter, NormalizedSession, NormalizedTurn } from '../types.js';
import { extractSlashCommands } from './antigravity.js';

interface CodexLine {
  timestamp?: string;
  type?: string;
  payload?: {
    id?: string;
    session_id?: string;
    type?: string;
    role?: string;
    model?: string;
    name?: string;
    content?: Array<{ type?: string; text?: string }>;
    info?: {
      last_token_usage?: {
        input_tokens?: number;
        cached_input_tokens?: number;
        output_tokens?: number;
      };
      total_token_usage?: {
        input_tokens?: number;
        cached_input_tokens?: number;
        output_tokens?: number;
      };
    };
  };
}

async function walkJsonl(dir: string): Promise<string[]> {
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
      results.push(...(await walkJsonl(full)));
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      results.push(full);
    }
  }
  return results;
}

export class CodexAdapter implements AgentAdapter {
  readonly name = 'codex' as const;
  readonly displayName = 'OpenAI Codex CLI';

  defaultPaths(): string[] {
    return [path.join(os.homedir(), '.codex', 'sessions')];
  }

  async discover(customRoot?: string): Promise<string[]> {
    const roots = customRoot ? [customRoot] : this.defaultPaths();
    const files: string[] = [];
    for (const root of roots) {
      files.push(...(await walkJsonl(root)));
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

    const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return null;

    const turns: NormalizedTurn[] = [];
    let sessionId = path.basename(filePath, '.jsonl');
    let firstTs = '';
    let lastTs = '';
    let currentModel = 'codex';

    for (const line of lines) {
      let obj: CodexLine;
      try {
        obj = JSON.parse(line) as CodexLine;
      } catch {
        continue;
      }

      const ts = obj.timestamp || new Date().toISOString();
      if (!firstTs || ts < firstTs) firstTs = ts;
      if (!lastTs || ts > lastTs) lastTs = ts;

      if (obj.type === 'session_meta' && obj.payload) {
        if (obj.payload.session_id || obj.payload.id) {
          sessionId = obj.payload.session_id || obj.payload.id || sessionId;
        }
        if (obj.payload.model) currentModel = obj.payload.model;
      } else if (obj.type === 'response_item' && obj.payload) {
        const p = obj.payload;
        if (p.type === 'message' && (p.role === 'user' || p.role === 'assistant')) {
          const text = Array.isArray(p.content)
            ? p.content.map((c) => c?.text || '').filter(Boolean).join('\n')
            : '';
          if (!text.trim()) continue;
          turns.push({
            role: p.role,
            timestamp: ts,
            content: text,
            model: p.role === 'assistant' ? currentModel : undefined,
            tokens:
              p.role === 'assistant'
                ? {
                    inputTokens: 0,
                    cacheReadTokens: 0,
                    outputTokens: Math.ceil(text.length / 4),
                    estimated: true,
                  }
                : undefined,
            toolCalls: [],
            slashCommands: p.role === 'user' ? extractSlashCommands(text) : [],
          });
        } else if (p.type === 'function_call' && p.name) {
          turns.push({
            role: 'assistant',
            timestamp: ts,
            content: '',
            model: currentModel,
            toolCalls: [p.name],
            slashCommands: [],
          });
        }
      } else if (obj.type === 'event_msg' && obj.payload?.type === 'token_count') {
        const usage = obj.payload.info?.last_token_usage;
        if (usage) {
          turns.push({
            role: 'assistant',
            timestamp: ts,
            content: '',
            model: currentModel,
            tokens: {
              inputTokens: Number(usage.input_tokens ?? 0),
              cacheReadTokens: Number(usage.cached_input_tokens ?? 0),
              outputTokens: Number(usage.output_tokens ?? 0),
              estimated: false,
            },
            toolCalls: [],
            slashCommands: [],
          });
        }
      }
    }

    if (turns.length === 0) return null;

    return {
      id: sessionId,
      agent: this.name,
      startedAt: firstTs,
      endedAt: lastTs,
      turns,
    };
  }
}
