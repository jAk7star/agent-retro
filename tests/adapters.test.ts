import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AntigravityAdapter } from '../src/adapters/antigravity.js';
import { ClaudeCodeAdapter } from '../src/adapters/claude-code.js';
import { CodexAdapter } from '../src/adapters/codex.js';
import { GeminiCliAdapter } from '../src/adapters/gemini-cli.js';

let tmpDir: string;

beforeAll(async () => {
  tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'agent-retro-test-'));
});

afterAll(async () => {
  await fs.rm(tmpDir, { recursive: true, force: true });
});

describe('Agent Adapters', () => {
  it('parses Antigravity transcript.jsonl with exact token metrics', async () => {
    const logDir = path.join(tmpDir, 'agy', 'conv-123', '.system_generated', 'logs');
    await fs.mkdir(logDir, { recursive: true });
    const file = path.join(logDir, 'transcript.jsonl');
    await fs.writeFile(
      file,
      [
        JSON.stringify({
          source: 'USER_EXPLICIT',
          type: 'USER_INPUT',
          created_at: '2026-12-01T10:00:00Z',
          content: '/plan Refactor the TypeScript API adapter',
        }),
        JSON.stringify({
          source: 'MODEL',
          type: 'PLANNER_RESPONSE',
          created_at: '2026-12-01T10:00:10Z',
          model: 'gemini-4-neon-medium',
          input_tokens: 4000,
          cache_read_tokens: 16000,
          output_tokens: 600,
          tool_calls: [{ name: 'read_file' }],
        }),
      ].join('\n'),
      'utf8',
    );

    const adapter = new AntigravityAdapter();
    const files = await adapter.discover(path.join(tmpDir, 'agy'));
    expect(files).toHaveLength(1);

    const session = await adapter.parseFile(files[0]);
    expect(session).not.toBeNull();
    expect(session!.id).toBe('conv-123');
    expect(session!.turns).toHaveLength(2);
    expect(session!.turns[0].slashCommands).toContain('/plan');
    expect(session!.turns[1].tokens?.cacheReadTokens).toBe(16000);
    expect(session!.turns[1].toolCalls).toEqual(['read_file']);
  });

  it('parses Gemini CLI session JSON', async () => {
    const dir = path.join(tmpDir, 'gemini', 'proj1', 'chats');
    await fs.mkdir(dir, { recursive: true });
    const file = path.join(dir, 'session-2026-12-01.json');
    await fs.writeFile(
      file,
      JSON.stringify({
        sessionId: 'gem-1',
        startTime: '2026-12-01T12:00:00Z',
        lastUpdated: '2026-12-01T12:05:00Z',
        messages: [
          { type: 'user', timestamp: '2026-12-01T12:00:00Z', content: 'Fix SQL query bug' },
          {
            type: 'gemini',
            timestamp: '2026-12-01T12:01:00Z',
            model: 'gemini-2.5-pro',
            content: 'Fixed.',
            tokens: { input: 1000, cached: 3000, output: 200 },
          },
        ],
      }),
      'utf8',
    );

    const adapter = new GeminiCliAdapter();
    const files = await adapter.discover(path.join(tmpDir, 'gemini'));
    expect(files).toHaveLength(1);
    const session = await adapter.parseFile(files[0]);
    expect(session?.id).toBe('gem-1');
    expect(session?.turns[1].tokens?.cacheReadTokens).toBe(3000);
  });

  it('parses Codex JSONL and Claude Code JSONL', async () => {
    const codexFile = path.join(tmpDir, 'codex.jsonl');
    await fs.writeFile(
      codexFile,
      [
        JSON.stringify({ timestamp: '2026-12-01T14:00:00Z', type: 'session_meta', payload: { session_id: 'cx-1', model: 'gpt-5-codex' } }),
        JSON.stringify({ timestamp: '2026-12-01T14:00:01Z', type: 'response_item', payload: { type: 'message', role: 'user', content: [{ type: 'input_text', text: 'Write unit tests' }] } }),
        JSON.stringify({ timestamp: '2026-12-01T14:00:05Z', type: 'event_msg', payload: { type: 'token_count', info: { last_token_usage: { input_tokens: 500, cached_input_tokens: 2000, output_tokens: 300 } } } }),
      ].join('\n'),
      'utf8',
    );
    const codexSession = await new CodexAdapter().parseFile(codexFile);
    expect(codexSession?.id).toBe('cx-1');
    expect(codexSession?.turns.some((t) => t.tokens?.cacheReadTokens === 2000)).toBe(true);

    const claudeFile = path.join(tmpDir, 'claude.jsonl');
    await fs.writeFile(
      claudeFile,
      [
        JSON.stringify({ sessionId: 'cc-1', timestamp: '2026-12-01T15:00:00Z', message: { role: 'user', content: 'Refactor auth middleware' } }),
        JSON.stringify({ sessionId: 'cc-1', timestamp: '2026-12-01T15:00:10Z', message: { role: 'assistant', model: 'claude-4-sonnet', content: [{ type: 'tool_use', name: 'Edit' }], usage: { input_tokens: 800, cache_read_input_tokens: 5000, output_tokens: 400 } } }),
      ].join('\n'),
      'utf8',
    );
    const claudeSession = await new ClaudeCodeAdapter().parseFile(claudeFile);
    expect(claudeSession?.id).toBe('cc-1');
    expect(claudeSession?.turns[1].toolCalls).toEqual(['Edit']);
  });
});
