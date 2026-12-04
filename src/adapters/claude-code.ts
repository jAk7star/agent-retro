import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentAdapter, NormalizedSession, NormalizedTurn } from '../types.js';
import { extractSlashCommands } from './antigravity.js';

interface ClaudeCodeLine {
  type?: string;
  sessionId?: string;
  timestamp?: string;
  message?: {
    role?: string;
    model?: string;
    content?: unknown;
    usage?: {
      input_tokens?: number;
      cache_read_input_tokens?: number;
      cache_creation_input_tokens?: number;
      output_tokens?: number;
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

function extractClaudeContent(content: unknown): { text: string; toolCalls: string[] } {
  if (typeof content === 'string') return { text: content, toolCalls: [] };
  if (!Array.isArray(content)) return { text: '', toolCalls: [] };

  const texts: string[] = [];
  const toolCalls: string[] = [];
  for (const block of content) {
    if (!block || typeof block !== 'object') continue;
    const b = block as { type?: string; text?: string; name?: string };
    if (b.type === 'text' && typeof b.text === 'string') {
      texts.push(b.text);
    } else if (b.type === 'tool_use' && typeof b.name === 'string') {
      toolCalls.push(b.name);
    }
  }
  return { text: texts.join('\n'), toolCalls };
}

export class ClaudeCodeAdapter implements AgentAdapter {
  readonly name = 'claude-code' as const;
  readonly displayName = 'Claude Code';

  defaultPaths(): string[] {
    return [path.join(os.homedir(), '.claude', 'projects')];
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

    for (const line of lines) {
      let obj: ClaudeCodeLine;
      try {
        obj = JSON.parse(line) as ClaudeCodeLine;
      } catch {
        continue;
      }

      if (obj.sessionId) sessionId = obj.sessionId;
      const ts = obj.timestamp || new Date().toISOString();
      if (!firstTs || ts < firstTs) firstTs = ts;
      if (!lastTs || ts > lastTs) lastTs = ts;

      const msg = obj.message;
      if (!msg || (msg.role !== 'user' && msg.role !== 'assistant')) continue;

      const { text, toolCalls } = extractClaudeContent(msg.content);
      if (msg.role === 'user') {
        if (!text.trim()) continue;
        turns.push({
          role: 'user',
          timestamp: ts,
          content: text,
          toolCalls: [],
          slashCommands: extractSlashCommands(text),
        });
      } else {
        const usage = msg.usage;
        const inputTokens =
          Number(usage?.input_tokens ?? 0) + Number(usage?.cache_creation_input_tokens ?? 0);
        const cacheReadTokens = Number(usage?.cache_read_input_tokens ?? 0);
        const outputTokens = Number(usage?.output_tokens ?? 0);
        const hasTokens = inputTokens > 0 || cacheReadTokens > 0 || outputTokens > 0;

        if (!hasTokens && toolCalls.length === 0 && !text.trim()) continue;

        turns.push({
          role: 'assistant',
          timestamp: ts,
          content: text,
          model: msg.model || 'claude-sonnet',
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
      id: sessionId,
      agent: this.name,
      startedAt: firstTs,
      endedAt: lastTs,
      turns,
    };
  }
}
