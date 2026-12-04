import { describe, expect, it } from 'vitest';
import { buildRetroReport } from '../src/analyzers/index.js';
import { classifyIntent, isReworkPrompt } from '../src/analyzers/requests.js';
import { generateDemoSessions } from '../src/demo/generator.js';
import { renderHtmlDashboard } from '../src/reporters/html.js';
import { renderMarkdownReport } from '../src/reporters/markdown.js';

describe('Analyzers & Reporters', () => {
  it('classifies bilingual intents and rework prompts accurately', () => {
    expect(classifyIntent('Corrige o erro 500 no endpoint de login')).toBe('debugging');
    expect(classifyIntent('Refactor the adapter architecture for better modularity')).toBe('refactor-architecture');
    expect(classifyIntent('Ajusta o layout do hero card em Tailwind e dark mode')).toBe('ui-design');
    expect(isReworkPrompt('Não era isso, ainda está dando erro no build')).toBe(true);
    expect(isReworkPrompt('Please add a new Vitest unit test for redaction')).toBe(false);
  });

  it('produces deterministic demo reports and valid HTML/Markdown outputs', () => {
    const sessions = generateDemoSessions(30);
    const report = buildRetroReport(sessions, { mode: 'demo', redact: true });

    expect(report.meta.totalSessions).toBe(30);
    expect(report.tokens.totalTokens).toBeGreaterThan(0);
    expect(report.tokens.cacheHitRatio).toBeGreaterThan(0.5);
    expect(report.overallScore.composite).toBeGreaterThanOrEqual(0);
    expect(report.overallScore.composite).toBeLessThanOrEqual(100);
    expect(report.coaching.length).toBeGreaterThan(0);

    const md = renderMarkdownReport(report);
    expect(md).toContain('# Agent Retrospective Report');
    expect(md).toContain('## 1. Token Economics & Cache Efficiency');

    const html = renderHtmlDashboard(report);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('agent-retro');
  });
});
