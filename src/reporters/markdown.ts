import type { RetroReport } from '../types.js';

function fmtNum(n: number): string {
  return n.toLocaleString('en-US');
}

function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function fmtPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

export function renderMarkdownReport(report: RetroReport): string {
  const { meta, tokens, vocabulary, requests, coaching, overallScore } = report;

  const lines: string[] = [
    `# Agent Retrospective Report`,
    ``,
    `> Generated: ${meta.generatedAt} | Mode: \`${meta.mode}\` | Redacted: \`${meta.redacted}\` | Period: **${meta.dateRange.from} → ${meta.dateRange.to}** (${meta.dateRange.daysCovered} days)`,
    ``,
    `## Executive Scorecard`,
    ``,
    `| Dimension | Score |`,
    `| --- | ---: |`,
    `| **Composite Score** | **${overallScore.composite} / 100** |`,
    `| Token Efficiency | ${overallScore.tokenEfficiency} / 100 |`,
    `| Prompt Clarity & Specificity | ${overallScore.promptClarity} / 100 |`,
    `| Workflow Discipline | ${overallScore.workflowDiscipline} / 100 |`,
    ``,
    `---`,
    ``,
    `## 1. Token Economics & Cache Efficiency`,
    ``,
    `- **Sessions analyzed:** ${fmtNum(meta.totalSessions)} (${meta.agentsDetected.join(', ')})`,
    `- **Total tokens:** ${fmtTokens(tokens.totalTokens)} (Fresh Input: ${fmtTokens(tokens.totalInputTokens)} | Cache Read: ${fmtTokens(tokens.totalCacheReadTokens)} | Output: ${fmtTokens(tokens.totalOutputTokens)})`,
    `- **Prompt cache hit ratio:** ${fmtPct(tokens.cacheHitRatio)} (estimated cache savings: **$${tokens.estimatedCacheSavingsUsd.toFixed(2)}**)`,
    `- **Estimated API equivalent cost:** **$${tokens.estimatedCostUsd.toFixed(2)}**`,
    `- **Average tokens / session:** ${fmtTokens(tokens.avgTokensPerSession)} | **Average tokens / prompt:** ${fmtTokens(tokens.avgTokensPerPrompt)}`,
    ``,
    `### Breakdown by Model`,
    ``,
    `| Model | Turns | Total Tokens | Cache Hit | Est. Cost (USD) |`,
    `| --- | ---: | ---: | ---: | ---: |`,
    ...tokens.byModel.slice(0, 8).map(
      (m) =>
        `| \`${m.model}\` | ${fmtNum(m.turns)} | ${fmtTokens(m.totalTokens)} | ${fmtPct(m.cacheHitRatio)} | $${m.estimatedCostUsd.toFixed(2)} |`,
    ),
    ``,
    `---`,
    ``,
    `## 2. Vocabulary & Communication Profile`,
    ``,
    `- **Total prompts:** ${fmtNum(vocabulary.totalPrompts)} | **Total words:** ${fmtNum(vocabulary.totalWords)} | **Unique content words:** ${fmtNum(vocabulary.uniqueWords)}`,
    `- **Lexical richness (Guiraud's Root-TTR):** ${vocabulary.rootTtr} | **Specificity score:** ${vocabulary.specificityScore}/100`,
    `- **Prompt length:** Avg ${vocabulary.avgWordsPerPrompt} words | Median ${vocabulary.medianWordsPerPrompt} words`,
    `- **Micro prompts (≤8 words):** ${fmtPct(vocabulary.shortPromptRatio)} | **Detailed prompts (≥40 words):** ${fmtPct(vocabulary.detailedPromptRatio)}`,
    `- **Language mix:** PT-BR ${fmtPct(vocabulary.languageMix.portugueseRatio)} | EN ${fmtPct(vocabulary.languageMix.englishRatio)} | Mixed/Code-switched ${fmtPct(vocabulary.languageMix.mixedPromptRatio)}`,
    `- **Top technical vocabulary:** ${vocabulary.topTechnicalTerms.slice(0, 10).map((t) => `\`${t.term}\` (${t.count})`).join(', ') || '_none detected_'}`,
    `- **Most frequent vague/filler terms:** ${vocabulary.topVagueTerms.slice(0, 8).map((t) => `\`${t.term}\` (${t.count})`).join(', ') || '_none detected_'}`,
    ``,
    `---`,
    ``,
    `## 3. Request Taxonomy & Workflow Habits`,
    ``,
    `- **Avg prompts / session:** ${requests.avgPromptsPerSession} | **Marathon sessions (≥15 prompts or ≥80 steps):** ${requests.longSessionCount}`,
    `- **Rework / correction rate:** ${fmtPct(requests.reworkRate)} (${requests.reworkPromptCount} prompts)`,
    ``,
    `| Intent Category | Prompts | Share | Avg Words |`,
    `| --- | ---: | ---: | ---: |`,
    ...requests.intentDistribution.map(
      (i) => `| ${i.label} | ${fmtNum(i.count)} | ${fmtPct(i.share)} | ${i.avgPromptWords} |`,
    ),
    ``,
    `---`,
    ``,
    `## 4. Constructive Coaching & Action Plan`,
    ``,
    ...coaching.flatMap((c) => {
      const badge = c.severity === 'high' ? 'HIGH LEVERAGE' : c.severity === 'medium' ? 'OPPORTUNITY' : 'STRENGTH';
      return [
        `### [${badge}] ${c.title}`,
        `- **Evidence:** ${c.evidence}`,
        `- **Recommendation:** ${c.recommendation}`,
        `- **Expected Impact:** ${c.potentialImpact}`,
        ``,
      ];
    }),
  ];

  return lines.join('\n');
}
