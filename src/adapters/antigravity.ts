import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { AgentAdapter, NormalizedSession, NormalizedTurn } from '../types.js';

interface AgyTranscriptLine {
  step_index?: number;
  source?: string;
  type?: string;
  status?: string;
  created_at?: string;
  content?: unknown;
  model?: string;
  input_tokens?: number;
  cache_read_tokens?: number;
  output_tokens?: number;
  tool_calls?: Array<{ name?: string; tool_name?: string; function?: { name?: string } }>;
}

const SLASH_CMD_RE = /(?:^|\s)(\/[a-z][a-z0-9_-]{1,24})\b/gi;

export function extractSlashCommands(text: string): string[] {
  const matches = new Set<string>();
  let m: RegExpExecArray | null;
  const re = new RegExp(SLASH_CMD_RE.source, 'gi');
  while ((m = re.exec(text)) !== null) {
    const cmd = m[1].toLowerCase();
    // Ignore common file path segments like /src, /dist, /api, /home
    if (!['/src', '/dist', '/api', '/home', '/users', '/tmp', '/var', '/etc', '/bin', '/dev', '/app', '/lib'].includes(cmd)) {
      matches.add(cmd);
    }
  }
  return Array.from(matches);
}

function extractText(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((item) => {
        if (typeof item === 'string') return item;
        if (item && typeof item === 'object' && 'text' in item && typeof item.text === 'string') {
          return item.text;
        }
        return '';
      })
      .filter(Boolean)
      .join('\n');
  }
  if (content && typeof content === 'object' && 'text' in content && typeof (content as { text?: unknown }).text === 'string') {
    return (content as { text: string }).text;
  }
  return '';
}

export class AntigravityAdapter implements AgentAdapter {
  readonly name = 'antigravity' as const;
  readonly displayName = 'Google Antigravity';

  defaultPaths(): string[] {
    return [path.join(os.homedir(), '.gemini', 'antigravity', 'brain')];
  }

  async discover(customRoot?: string): Promise<string[]> {
    const roots = customRoot ? [customRoot] : this.defaultPaths();
    const found: string[] = [];

    for (const root of roots) {
      let entries: import('node:fs').Dirent[];
      try {
        entries = await fs.readdir(root, { withFileTypes: true });
      } catch {
        continue;
      }

      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const candidate = path.join(root, entry.name, '.system_generated', 'logs', 'transcript.jsonl');
        try {
          await fs.access(candidate);
          found.push(candidate);
        } catch {
          // Skip conversations without transcript.jsonl
        }
      }
    }

    return found;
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
    let firstTs = '';
    let lastTs = '';

    for (const line of lines) {
      let obj: AgyTranscriptLine;
      try {
        obj = JSON.parse(line) as AgyTranscriptLine;
      } catch {
        continue;
      }

      const ts = obj.created_at || new Date().toISOString();
      if (!firstTs || ts < firstTs) firstTs = ts;
      if (!lastTs || ts > lastTs) lastTs = ts;

      const isUser = obj.type === 'USER_INPUT' || obj.source === 'USER_EXPLICIT';
      const isModel = obj.source === 'MODEL' || obj.type === 'PLANNER_RESPONSE';

      if (isUser) {
        const text = extractText(obj.content);
        if (!text.trim()) continue;
        turns.push({
          role: 'user',
          timestamp: ts,
          content: text,
          toolCalls: [],
          slashCommands: extractSlashCommands(text),
        });
      } else if (isModel) {
        const inputTokens = Number(obj.input_tokens ?? 0);
        const cacheReadTokens = Number(obj.cache_read_tokens ?? 0);
        const outputTokens = Number(obj.output_tokens ?? 0);
        const hasTokens = inputTokens > 0 || cacheReadTokens > 0 || outputTokens > 0;
        const toolCalls = Array.isArray(obj.tool_calls)
          ? obj.tool_calls
              .map((tc) => tc?.name || tc?.tool_name || tc?.function?.name || '')
              .filter(Boolean)
          : [];
        const text = extractText(obj.content);

        if (!hasTokens && toolCalls.length === 0 && !text.trim()) continue;

        turns.push({
          role: 'assistant',
          timestamp: ts,
          content: text,
          model: obj.model || undefined,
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

    // Extract conversation UUID from .../<uuid>/.system_generated/logs/transcript.jsonl
    const parts = path.normalize(filePath).split(path.sep);
    const sysIdx = parts.lastIndexOf('.system_generated');
    const id = sysIdx > 0 ? parts[sysIdx - 1] : path.basename(path.dirname(filePath));

    return {
      id,
      agent: this.name,
      startedAt: firstTs,
      endedAt: lastTs,
      turns,
    };
  }
}
