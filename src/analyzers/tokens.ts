import { estimateCacheSavingsUsd, estimateTurnCostUsd } from '../pricing.js';
import { sanitizePreview } from '../redactor.js';
import type {
  DailyActivity,
  ModelBreakdown,
  NormalizedSession,
  SessionCostSummary,
  TokenMetrics,
} from '../types.js';
import { classifyIntent } from './requests.js';

export function analyzeTokens(
  sessions: NormalizedSession[],
  redact: boolean,
): TokenMetrics {
  let totalInputTokens = 0;
  let totalCacheReadTokens = 0;
  let totalOutputTokens = 0;
  let estimatedCostUsd = 0;
  let estimatedCacheSavingsUsd = 0;
  let totalPrompts = 0;
  let estimatedTurnsCount = 0;
  let exactTurnsCount = 0;

  const modelMap = new Map<
    string,
    {
      turns: number;
      inputTokens: number;
      cacheReadTokens: number;
      outputTokens: number;
      estimatedCostUsd: number;
    }
  >();

  const agentMap: Record<string, { sessions: number; totalTokens: number; estimatedCostUsd: number }> = {};
  const dailyMap = new Map<string, DailyActivity>();
  const sessionSummaries: SessionCostSummary[] = [];

  for (const session of sessions) {
    let sInput = 0;
    let sCache = 0;
    let sOutput = 0;
    let sCost = 0;
    let sUserPrompts = 0;
    let sAssistantSteps = 0;
    let firstUserPrompt = '';

    const dayKey = (session.startedAt || '').slice(0, 10) || 'unknown';
    const dayEntry = dailyMap.get(dayKey) ?? {
      date: dayKey,
      sessions: 0,
      prompts: 0,
      totalTokens: 0,
      estimatedCostUsd: 0,
    };
    dayEntry.sessions += 1;

    for (const turn of session.turns) {
      if (turn.role === 'user') {
        sUserPrompts += 1;
        totalPrompts += 1;
        dayEntry.prompts += 1;
        if (!firstUserPrompt && turn.content.trim()) {
          firstUserPrompt = turn.content;
        }
      } else {
        sAssistantSteps += 1;
        if (turn.tokens) {
          const { inputTokens, cacheReadTokens, outputTokens, estimated } = turn.tokens;
          if (estimated) estimatedTurnsCount += 1;
          else exactTurnsCount += 1;

          const modelName = turn.model || 'unknown';
          const cost = estimateTurnCostUsd(modelName, inputTokens, cacheReadTokens, outputTokens);
          const savings = estimateCacheSavingsUsd(modelName, cacheReadTokens);

          sInput += inputTokens;
          sCache += cacheReadTokens;
          sOutput += outputTokens;
          sCost += cost;

          totalInputTokens += inputTokens;
          totalCacheReadTokens += cacheReadTokens;
          totalOutputTokens += outputTokens;
          estimatedCostUsd += cost;
          estimatedCacheSavingsUsd += savings;

          const m = modelMap.get(modelName) ?? {
            turns: 0,
            inputTokens: 0,
            cacheReadTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
          };
          m.turns += 1;
          m.inputTokens += inputTokens;
          m.cacheReadTokens += cacheReadTokens;
          m.outputTokens += outputTokens;
          m.estimatedCostUsd += cost;
          modelMap.set(modelName, m);
        }
      }
    }

    const sTotal = sInput + sCache + sOutput;
    dayEntry.totalTokens += sTotal;
    dayEntry.estimatedCostUsd += sCost;
    dailyMap.set(dayKey, dayEntry);

    if (!agentMap[session.agent]) {
      agentMap[session.agent] = { sessions: 0, totalTokens: 0, estimatedCostUsd: 0 };
    }
    agentMap[session.agent].sessions += 1;
    agentMap[session.agent].totalTokens += sTotal;
    agentMap[session.agent].estimatedCostUsd += sCost;

    const sCacheDenom = sInput + sCache;
    sessionSummaries.push({
      id: session.id,
      agent: session.agent,
      startedAt: session.startedAt,
      userPrompts: sUserPrompts,
      assistantSteps: sAssistantSteps,
      totalTokens: sTotal,
      inputTokens: sInput,
      cacheReadTokens: sCache,
      outputTokens: sOutput,
      estimatedCostUsd: Number(sCost.toFixed(4)),
      cacheHitRatio: sCacheDenom > 0 ? Number((sCache / sCacheDenom).toFixed(4)) : 0,
      primaryIntent: classifyIntent(firstUserPrompt),
      firstPromptPreview: sanitizePreview(firstUserPrompt || '(empty prompt)', redact, 100),
    });
  }

  const totalTokens = totalInputTokens + totalCacheReadTokens + totalOutputTokens;
  const cacheDenom = totalInputTokens + totalCacheReadTokens;
  const cacheHitRatio = cacheDenom > 0 ? totalCacheReadTokens / cacheDenom : 0;

  const byModel: ModelBreakdown[] = Array.from(modelMap.entries())
    .map(([model, stats]) => {
      const mTotal = stats.inputTokens + stats.cacheReadTokens + stats.outputTokens;
      const mDenom = stats.inputTokens + stats.cacheReadTokens;
      return {
        model,
        turns: stats.turns,
        inputTokens: stats.inputTokens,
        cacheReadTokens: stats.cacheReadTokens,
        outputTokens: stats.outputTokens,
        totalTokens: mTotal,
        cacheHitRatio: mDenom > 0 ? Number((stats.cacheReadTokens / mDenom).toFixed(4)) : 0,
        estimatedCostUsd: Number(stats.estimatedCostUsd.toFixed(4)),
      };
    })
    .sort((a, b) => b.totalTokens - a.totalTokens);

  const topExpensiveSessions = [...sessionSummaries]
    .sort((a, b) => b.estimatedCostUsd - a.estimatedCostUsd || b.totalTokens - a.totalTokens)
    .slice(0, 10);

  const dailyActivity = Array.from(dailyMap.values())
    .filter((d) => d.date !== 'unknown')
    .map((d) => ({ ...d, estimatedCostUsd: Number(d.estimatedCostUsd.toFixed(4)) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  for (const key of Object.keys(agentMap)) {
    agentMap[key].estimatedCostUsd = Number(agentMap[key].estimatedCostUsd.toFixed(4));
  }

  return {
    totalInputTokens,
    totalCacheReadTokens,
    totalOutputTokens,
    totalTokens,
    cacheHitRatio: Number(cacheHitRatio.toFixed(4)),
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(4)),
    estimatedCacheSavingsUsd: Number(estimatedCacheSavingsUsd.toFixed(4)),
    avgTokensPerSession: sessions.length > 0 ? Math.round(totalTokens / sessions.length) : 0,
    avgTokensPerPrompt: totalPrompts > 0 ? Math.round(totalTokens / totalPrompts) : 0,
    estimatedTurnsCount,
    exactTurnsCount,
    byModel,
    byAgent: agentMap,
    topExpensiveSessions,
    dailyActivity,
  };
}
