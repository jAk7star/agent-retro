import type {
  CoachingInsight,
  RequestMetrics,
  RetroReport,
  TokenMetrics,
  VocabularyMetrics,
} from '../types.js';

function pct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function generateCoaching(
  totalSessions: number,
  tokens: TokenMetrics,
  vocabulary: VocabularyMetrics,
  requests: RequestMetrics,
): { coaching: CoachingInsight[]; overallScore: RetroReport['overallScore'] } {
  const insights: CoachingInsight[] = [];

  // 1. Cache efficiency
  if (tokens.cacheHitRatio >= 0.7) {
    insights.push({
      id: 'cache-strong',
      area: 'tokens',
      severity: 'positive',
      title: 'Strong Prompt Cache Efficiency',
      evidence: `Cache hit ratio is ${pct(tokens.cacheHitRatio)}, saving an estimated $${tokens.estimatedCacheSavingsUsd.toFixed(2)} across ${totalSessions} sessions.`,
      recommendation:
        'Keep grouping related edits in focused sessions so the prefix cache stays warm, while starting fresh sessions when switching repositories or unrelated features.',
      potentialImpact: 'Sustains 60-85% lower effective input cost.',
    });
  } else if (tokens.totalTokens > 0) {
    insights.push({
      id: 'cache-low',
      area: 'tokens',
      severity: 'high',
      title: 'Underutilized Prompt Caching',
      evidence: `Cache hit ratio is ${pct(tokens.cacheHitRatio)} across ${(tokens.totalTokens / 1_000_000).toFixed(2)}M tokens.`,
      recommendation:
        'Batch closely related tasks in a single thread instead of opening fragmented micro-sessions, and avoid mutating system instructions mid-session.',
      potentialImpact: 'Can reduce effective input token spend by 30-55%.',
    });
  }

  // 2. Long sessions & context bloat
  const longRatio = totalSessions > 0 ? requests.longSessionCount / totalSessions : 0;
  if (requests.longSessionCount >= 3 && longRatio >= 0.12) {
    const topSession = tokens.topExpensiveSessions[0];
    insights.push({
      id: 'long-sessions',
      area: 'workflow',
      severity: 'high',
      title: 'Context Bloat in Marathon Sessions',
      evidence: `${requests.longSessionCount} sessions (${pct(longRatio)}) exceeded 15 prompts or 80 agent steps${topSession ? ` — the heaviest session alone used ${(topSession.totalTokens / 1_000_000).toFixed(2)}M tokens (~$${topSession.estimatedCostUsd.toFixed(2)})` : ''}.`,
      recommendation:
        'Use `/compact` or start a clean session with a brief handoff summary whenever a feature milestone finishes or context grows past ~12 turns.',
      potentialImpact: 'Cuts per-turn token growth and improves model focus on late turns.',
    });
  }

  // 3. Micro-prompts & vagueness
  if (vocabulary.shortPromptRatio >= 0.45 || vocabulary.vaguePromptRate >= 0.12) {
    const topVague = vocabulary.topVagueTerms.slice(0, 4).map((t) => `"${t.term}"`).join(', ');
    insights.push({
      id: 'prompt-precision',
      area: 'vocabulary',
      severity: vocabulary.vaguePromptRate >= 0.18 ? 'high' : 'medium',
      title: 'High Share of Micro or Ambiguous Prompts',
      evidence: `${pct(vocabulary.shortPromptRatio)} of prompts have ≤8 words and ${pct(vocabulary.vaguePromptRate)} rely on vague phrasing${topVague ? ` (e.g., ${topVague})` : ''}.`,
      recommendation:
        'Include 3 anchors upfront: (1) target file or component, (2) expected behavior/acceptance criterion, and (3) verification command. This prevents multi-turn back-and-forth.',
      potentialImpact: 'Fewer clarification rounds and lower token burn per task.',
    });
  } else if (vocabulary.specificityScore >= 68) {
    insights.push({
      id: 'prompt-precision-strong',
      area: 'vocabulary',
      severity: 'positive',
      title: 'High Technical Specificity in Prompts',
      evidence: `Prompt specificity score is ${vocabulary.specificityScore}/100 with median length ${vocabulary.medianWordsPerPrompt} words and strong technical vocabulary.`,
      recommendation:
        'Preserve this clarity and turn repeated multi-step instructions into reusable Skills or Slash Commands.',
      potentialImpact: 'Faster first-shot accuracy and reproducible workflows.',
    });
  }

  // 4. Rework rate
  if (requests.reworkRate >= 0.08) {
    insights.push({
      id: 'rework-loop',
      area: 'requests',
      severity: requests.reworkRate >= 0.15 ? 'high' : 'medium',
      title: 'Elevated Rework / Correction Loops',
      evidence: `${requests.reworkPromptCount} prompts (${pct(requests.reworkRate)}) signaled corrections, retries, or misaligned output.`,
      recommendation:
        'For complex tasks, align on a short plan first (`/plan` or `/grill-me`) before implementation, and paste exact error traces or screenshots when debugging.',
      potentialImpact: 'Reduces wasted generation turns by 20-35%.',
    });
  } else if (vocabulary.totalPrompts >= 10) {
    insights.push({
      id: 'rework-low',
      area: 'requests',
      severity: 'positive',
      title: 'Low Correction & Rework Rate',
      evidence: `Only ${pct(requests.reworkRate)} of prompts required explicit course-corrections.`,
      recommendation:
        'Your upfront scoping is landing on target. Keep pairing clear acceptance criteria with automated verification.',
      potentialImpact: 'High engineering throughput per token spent.',
    });
  }

  // 5. Bilingual code-switching observation (constructive for global roles)
  if (vocabulary.languageMix.portugueseRatio >= 0.45 && vocabulary.languageMix.englishRatio >= 0.1) {
    insights.push({
      id: 'bilingual-flow',
      area: 'vocabulary',
      severity: 'medium',
      title: 'Bilingual PT-BR / EN Technical Code-Switching',
      evidence: `${pct(vocabulary.languageMix.portugueseRatio)} PT-BR vs ${pct(vocabulary.languageMix.englishRatio)} EN (${pct(vocabulary.languageMix.mixedPromptRatio)} mixed prompts).`,
      recommendation:
        'Writing architecture specs, commit messages, and complex prompts in English can slightly improve token density (~10-15% fewer subword tokens) and serves as daily practice for global engineering roles.',
      potentialImpact: 'Slightly tighter tokenization + sharper English technical fluency.',
    });
  }

  // 6. Slash command / structured workflow adoption
  const totalSlash = vocabulary.slashCommandsUsed.reduce((sum, s) => sum + s.count, 0);
  if (totalSessions >= 10 && totalSlash < 3) {
    insights.push({
      id: 'slash-adoption',
      area: 'workflow',
      severity: 'medium',
      title: 'Low Adoption of Structured Workflows & Slash Commands',
      evidence: `Detected only ${totalSlash} slash-command invocations across ${totalSessions} sessions.`,
      recommendation:
        'Adopt `/plan` for multi-file features, `/compact` to trim long threads, and custom Skills for recurring audits or retrospectives.',
      potentialImpact: 'More predictable agent execution and lower context overhead.',
    });
  }

  // Compute sub-scores (0-100)
  const tokenEfficiency = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        45 +
          tokens.cacheHitRatio * 45 -
          Math.min(longRatio, 0.5) * 35,
      ),
    ),
  );

  const promptClarity = vocabulary.specificityScore;

  const workflowDiscipline = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        75 -
          requests.reworkRate * 140 -
          Math.min(longRatio, 0.5) * 35 +
          Math.min(totalSlash / Math.max(totalSessions, 1), 0.3) * 40,
      ),
    ),
  );

  const composite = Math.round(
    tokenEfficiency * 0.35 + promptClarity * 0.35 + workflowDiscipline * 0.3,
  );

  const severityOrder = { high: 0, medium: 1, positive: 2 };
  insights.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return {
    coaching: insights,
    overallScore: {
      composite,
      tokenEfficiency,
      promptClarity,
      workflowDiscipline,
    },
  };
}
