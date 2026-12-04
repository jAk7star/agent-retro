import type { NormalizedSession, RetroReport } from '../types.js';
import { generateCoaching } from './coaching.js';
import { analyzeRequests } from './requests.js';
import { analyzeTokens } from './tokens.js';
import { analyzeVocabulary } from './vocabulary.js';

export interface BuildReportOptions {
  mode: 'local' | 'demo';
  redact: boolean;
  version?: string;
}

export function buildRetroReport(
  sessions: NormalizedSession[],
  options: BuildReportOptions,
): RetroReport {
  const tokens = analyzeTokens(sessions, options.redact);
  const vocabulary = analyzeVocabulary(sessions);
  const requests = analyzeRequests(sessions);
  const { coaching, overallScore } = generateCoaching(
    sessions.length,
    tokens,
    vocabulary,
    requests,
  );

  const dates = sessions
    .map((s) => s.startedAt)
    .filter(Boolean)
    .sort();
  const from = dates[0] ? dates[0].slice(0, 10) : new Date().toISOString().slice(0, 10);
  const to = dates[dates.length - 1]
    ? dates[dates.length - 1].slice(0, 10)
    : from;
  const daysCovered = Math.max(
    1,
    Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1,
  );

  const totalTurns = sessions.reduce((sum, s) => sum + s.turns.length, 0);
  const agentsDetected = Array.from(new Set(sessions.map((s) => s.agent)));

  return {
    meta: {
      generatedAt: new Date().toISOString(),
      version: options.version ?? '1.0.0',
      mode: options.mode,
      redacted: options.redact,
      dateRange: { from, to, daysCovered },
      totalSessions: sessions.length,
      totalTurns,
      agentsDetected,
    },
    tokens,
    vocabulary,
    requests,
    coaching,
    overallScore,
  };
}
