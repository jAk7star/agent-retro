export type AgentSource = 'antigravity' | 'codex' | 'gemini-cli' | 'claude-code' | 'demo';

export type IntentCategory =
  | 'feature-build'
  | 'debugging'
  | 'refactor-architecture'
  | 'ui-design'
  | 'planning-review'
  | 'testing-qa'
  | 'devops-deploy'
  | 'exploration-docs'
  | 'other';

export interface TokenUsage {
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  estimated: boolean;
}

export interface NormalizedTurn {
  role: 'user' | 'assistant';
  timestamp: string;
  content: string;
  model?: string;
  tokens?: TokenUsage;
  toolCalls: string[];
  slashCommands: string[];
}

export interface NormalizedSession {
  id: string;
  agent: AgentSource;
  startedAt: string;
  endedAt: string;
  title?: string;
  turns: NormalizedTurn[];
}

export interface AgentAdapter {
  readonly name: Exclude<AgentSource, 'demo'>;
  readonly displayName: string;
  defaultPaths(): string[];
  discover(customRoot?: string): Promise<string[]>;
  parseFile(filePath: string): Promise<NormalizedSession | null>;
}

export interface ModelBreakdown {
  model: string;
  turns: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  totalTokens: number;
  cacheHitRatio: number;
  estimatedCostUsd: number;
}

export interface SessionCostSummary {
  id: string;
  agent: AgentSource;
  startedAt: string;
  userPrompts: number;
  assistantSteps: number;
  totalTokens: number;
  inputTokens: number;
  cacheReadTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  cacheHitRatio: number;
  primaryIntent: IntentCategory;
  firstPromptPreview: string;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  sessions: number;
  prompts: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface TokenMetrics {
  totalInputTokens: number;
  totalCacheReadTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  cacheHitRatio: number;
  estimatedCostUsd: number;
  estimatedCacheSavingsUsd: number;
  avgTokensPerSession: number;
  avgTokensPerPrompt: number;
  estimatedTurnsCount: number;
  exactTurnsCount: number;
  byModel: ModelBreakdown[];
  byAgent: Record<string, { sessions: number; totalTokens: number; estimatedCostUsd: number }>;
  topExpensiveSessions: SessionCostSummary[];
  dailyActivity: DailyActivity[];
}

export interface TermFrequency {
  term: string;
  count: number;
  category?: 'technical' | 'vague' | 'action' | 'general';
}

export interface VocabularyMetrics {
  totalPrompts: number;
  totalWords: number;
  uniqueWords: number;
  typeTokenRatio: number; // unique / total (on normalized sample)
  rootTtr: number; // Guiraud's R: unique / sqrt(total) — length-normalized lexical richness
  avgWordsPerPrompt: number;
  medianWordsPerPrompt: number;
  shortPromptRatio: number; // prompts <= 8 words
  detailedPromptRatio: number; // prompts >= 40 words
  languageMix: {
    portugueseRatio: number;
    englishRatio: number;
    mixedPromptRatio: number;
  };
  specificityScore: number; // 0-100
  topTerms: TermFrequency[];
  topTechnicalTerms: TermFrequency[];
  topVagueTerms: TermFrequency[];
  vaguePromptRate: number;
  slashCommandsUsed: TermFrequency[];
}

export interface IntentDistributionItem {
  category: IntentCategory;
  label: string;
  count: number;
  share: number;
  avgPromptWords: number;
}

export interface RequestMetrics {
  intentDistribution: IntentDistributionItem[];
  reworkPromptCount: number;
  reworkRate: number; // share of prompts indicating correction / retry / "não, faz X"
  avgPromptsPerSession: number;
  longSessionCount: number; // sessions with >= 15 user prompts or >= 80 assistant steps
  topToolsUsed: TermFrequency[];
  promptLengthBuckets: {
    micro: number; // 1-8 words
    short: number; // 9-25 words
    medium: number; // 26-75 words
    detailed: number; // 76+ words
  };
}

export type CoachingSeverity = 'high' | 'medium' | 'positive';

export interface CoachingInsight {
  id: string;
  area: 'tokens' | 'vocabulary' | 'requests' | 'workflow';
  severity: CoachingSeverity;
  title: string;
  evidence: string;
  recommendation: string;
  potentialImpact: string;
}

export interface RetroReport {
  meta: {
    generatedAt: string;
    version: string;
    mode: 'local' | 'demo';
    redacted: boolean;
    dateRange: {
      from: string;
      to: string;
      daysCovered: number;
    };
    totalSessions: number;
    totalTurns: number;
    agentsDetected: string[];
  };
  tokens: TokenMetrics;
  vocabulary: VocabularyMetrics;
  requests: RequestMetrics;
  coaching: CoachingInsight[];
  overallScore: {
    composite: number; // 0-100
    tokenEfficiency: number;
    promptClarity: number;
    workflowDiscipline: number;
  };
}
