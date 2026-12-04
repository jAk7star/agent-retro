import type { AgentSource, NormalizedSession, NormalizedTurn } from '../types.js';
import { extractSlashCommands } from '../adapters/antigravity.js';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DEMO_PROMPTS: Array<{ text: string; tools: string[] }> = [
  {
    text: '/plan Design a local-first TypeScript adapter registry for Antigravity, Codex, and Claude Code transcripts with strict Zod validation and unit tests.',
    tools: ['read_file', 'write_file', 'run_command'],
  },
  {
    text: 'Corrige o erro de CORS no endpoint `/api/v1/webhooks` e adiciona um teste unitário no Vitest garantindo status 200 e payload assinado.',
    tools: ['read_file', 'edit_file', 'run_command'],
  },
  {
    text: 'Refactor the checkout state machine in `src/store/cart.ts` to eliminate race conditions during concurrent coupon updates.',
    tools: ['read_file', 'edit_file', 'run_command'],
  },
  {
    text: 'Melhora o layout da landing page em mobile usando Tailwind e deixa o hero card com contraste alto em dark mode.',
    tools: ['read_file', 'edit_file', 'invoke_subagent'],
  },
  {
    text: 'arruma isso aí que ainda está quebrado',
    tools: ['read_file', 'edit_file'],
  },
  {
    text: 'Implement streaming SSE response parsing in `src/services/stream.ts` with exponential backoff retry and clean abort signal handling.',
    tools: ['write_file', 'run_command'],
  },
  {
    text: 'Não era isso, ainda está dando erro 500 na migration do Postgres. Verifica o schema e tenta de novo.',
    tools: ['read_file', 'edit_file', 'run_command'],
  },
  {
    text: 'Audit bundle size and Core Web Vitals for the Next.js dashboard route, focusing on lazy-loading heavy chart components.',
    tools: ['read_file', 'run_command'],
  },
  {
    text: 'Cria um workflow de CI no GitHub Actions com cache de npm, typecheck, Vitest e deploy preview na Vercel.',
    tools: ['write_file', 'run_command'],
  },
  {
    text: '/compact Summarize our progress and let us move to the accessibility audit on the modal dialog.',
    tools: ['read_file', 'edit_file'],
  },
  {
    text: 'Explica como funciona o cache_read_tokens nos modelos Gemini e Claude e como reduzir o custo por sessão.',
    tools: ['search_web'],
  },
  {
    text: 'faz ficar mais bonito esse botão',
    tools: ['edit_file'],
  },
];

const MODELS_BY_AGENT: Record<Exclude<AgentSource, 'demo'>, string[]> = {
  antigravity: ['gemini-4-neon-medium', 'gemini-3-pro', 'gemini-3-flash'],
  codex: ['gpt-5-codex', 'o3'],
  'claude-code': ['claude-4-sonnet', 'claude-4-opus'],
  'gemini-cli': ['gemini-2.5-pro', 'gemini-2.5-flash'],
};

export function generateDemoSessions(count = 42): NormalizedSession[] {
  const rand = mulberry32(20261204);
  const agents: Array<Exclude<AgentSource, 'demo'>> = [
    'antigravity',
    'antigravity',
    'antigravity',
    'claude-code',
    'codex',
    'gemini-cli',
  ];

  const baseMs = Date.UTC(2026, 10, 5, 12, 0, 0);
  const sessions: NormalizedSession[] = [];

  for (let i = 0; i < count; i++) {
    const agent = agents[Math.floor(rand() * agents.length)];
    const models = MODELS_BY_AGENT[agent];
    const model = models[Math.floor(rand() * models.length)];

    const dayOffset = Math.floor((i / count) * 29);
    const startMs = baseMs + dayOffset * 86_400_000 + Math.floor(rand() * 36_000_000);
    const isMarathon = i % 9 === 0;
    const promptCount = isMarathon ? 16 + Math.floor(rand() * 6) : 2 + Math.floor(rand() * 7);

    const turns: NormalizedTurn[] = [];
    let cursorMs = startMs;
    let contextAccum = 6_000 + Math.floor(rand() * 8_000);

    for (let p = 0; p < promptCount; p++) {
      const template = DEMO_PROMPTS[Math.floor(rand() * DEMO_PROMPTS.length)];
      cursorMs += 45_000 + Math.floor(rand() * 90_000);
      turns.push({
        role: 'user',
        timestamp: new Date(cursorMs).toISOString(),
        content: template.text,
        toolCalls: [],
        slashCommands: extractSlashCommands(template.text),
      });

      const steps = 1 + Math.floor(rand() * (isMarathon ? 5 : 3));
      for (let s = 0; s < steps; s++) {
        cursorMs += 6_000 + Math.floor(rand() * 12_000);
        const cacheRatio = p === 0 && s === 0 ? 0.1 : 0.72 + rand() * 0.2;
        const freshInput = Math.round(contextAccum * (1 - cacheRatio));
        const cacheRead = Math.round(contextAccum * cacheRatio);
        const output = 350 + Math.floor(rand() * 1_600);
        contextAccum += Math.round(output * 1.4 + 1_200);

        turns.push({
          role: 'assistant',
          timestamp: new Date(cursorMs).toISOString(),
          content: 'Completed step and verified output.',
          model,
          tokens: {
            inputTokens: freshInput,
            cacheReadTokens: cacheRead,
            outputTokens: output,
            estimated: false,
          },
          toolCalls: template.tools.slice(0, 1 + Math.floor(rand() * template.tools.length)),
          slashCommands: [],
        });
      }
    }

    sessions.push({
      id: `demo-session-${String(i + 1).padStart(3, '0')}`,
      agent,
      startedAt: new Date(startMs).toISOString(),
      endedAt: new Date(cursorMs).toISOString(),
      turns,
    });
  }

  return sessions.sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}
