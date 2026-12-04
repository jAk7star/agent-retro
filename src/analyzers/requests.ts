import type {
  IntentCategory,
  IntentDistributionItem,
  NormalizedSession,
  RequestMetrics,
  TermFrequency,
} from '../types.js';

export const INTENT_LABELS: Record<IntentCategory, string> = {
  'feature-build': 'Feature & Implementation',
  debugging: 'Debugging & Bugfixes',
  'refactor-architecture': 'Refactor & Architecture',
  'ui-design': 'UI, Styling & Motion',
  'planning-review': 'Planning, Audit & Review',
  'testing-qa': 'Testing & QA',
  'devops-deploy': 'DevOps, Git & Deploy',
  'exploration-docs': 'Research, Docs & Q&A',
  other: 'General / Other',
};

const INTENT_RULES: Array<{ category: IntentCategory; patterns: RegExp[] }> = [
  {
    category: 'debugging',
    patterns: [
      /\b(erro|erros|bug|bugs|fix|corrig\w*|quebr\w*|falh\w*|failing|crash|exception|stack\s?trace|debug\w*|nao\s+funciona|não\s+funciona|problema|issue|broken|undefined|null|404|500|cors)\b/i,
    ],
  },
  {
    category: 'ui-design',
    patterns: [
      /\b(ui|ux|css|tailwind|layout|design|estilo|cor|cores|fonte|anima[cç][aã]o|motion|shader|responsiv\w*|mobile|bot[aã]o|button|card|modal|sidebar|landing|visual|figma|canva|glassmorphism|dark\s?mode|hero)\b/i,
    ],
  },
  {
    category: 'testing-qa',
    patterns: [
      /\b(test\w*|vitest|jest|playwright|e2e|qa|audit\w*|verific\w*|validat\w*|valida[cç][aã]o|assert\w*|coverage|spec|harness)\b/i,
    ],
  },
  {
    category: 'devops-deploy',
    patterns: [
      /\b(deploy\w*|vercel|firebase|docker|git|github|commit|push|pull|branch|merge|pr|ci\/cd|pipeline|env|secret|domain|dns|build|npm|pnpm|publish|release)\b/i,
    ],
  },
  {
    category: 'refactor-architecture',
    patterns: [
      /\b(refator\w*|refactor\w*|arquitet\w*|architect\w*|estrutur\w*|modular\w*|limp\w*|clean\w*|otimiz\w*|optimiz\w*|performance|migra\w*|pattern|adapter|schema|desacopl\w*)\b/i,
    ],
  },
  {
    category: 'planning-review',
    patterns: [
      /\b(plan\w*|planej\w*|retrospectiv\w*|review|revis\w*|roadmap|prd|spec|grill-me|estrat[eé]gi\w*|prioriz\w*|compar\w*|avali\w*|analis\w*)\b/i,
    ],
  },
  {
    category: 'exploration-docs',
    patterns: [
      /\b(explic\w*|explain|como\s+funciona|how\s+does|o\s+que\s+[eé]|what\s+is|readme|doc\w*|pesquis\w*|research|entend\w*|resum\w*|summar\w*)\b/i,
    ],
  },
  {
    category: 'feature-build',
    patterns: [
      /\b(cri\w*|create|implement\w*|adicion\w*|add|build|constru\w*|desenvolv\w*|nov[oa]\s+|new\s+|integr\w*|gera\w*|generate|skill|feature|endpoint|component\w*|dashboard)\b/i,
    ],
  },
];

const REWORK_PATTERNS: RegExp[] = [
  /\b(n[aã]o\s+era\s+isso|n[aã]o\s+funcionou|ainda\s+(?:est[aá]|ta|t[aá])\s+(?:com\s+erro|quebrad|errad|falhand)|continua\s+(?:com\s+erro|errad|falhand)|deu\s+erro\s+de\s+novo|tenta\s+de\s+novo|faz\s+diferente|volta\s+atr[aá]s|desfaz|reverte)\b/i,
  /\b(that'?s\s+not\s+what|still\s+(?:broken|failing|wrong|not\s+working)|didn'?t\s+work|try\s+again|revert|undo|wrong\s+file|no,\s+actually|instead\s+of\s+that)\b/i,
];

export function classifyIntent(text: string): IntentCategory {
  if (!text || !text.trim()) return 'other';
  let bestCategory: IntentCategory = 'other';
  let bestScore = 0;

  for (const rule of INTENT_RULES) {
    let score = 0;
    for (const pattern of rule.patterns) {
      const globalRe = new RegExp(pattern.source, 'gi');
      const matches = text.match(globalRe);
      if (matches) score += matches.length;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCategory = rule.category;
    }
  }

  return bestCategory;
}

export function isReworkPrompt(text: string): boolean {
  return REWORK_PATTERNS.some((re) => re.test(text));
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function analyzeRequests(sessions: NormalizedSession[]): RequestMetrics {
  const intentStats = new Map<IntentCategory, { count: number; totalWords: number }>();
  const toolCounts = new Map<string, number>();

  let totalUserPrompts = 0;
  let reworkPromptCount = 0;
  let longSessionCount = 0;

  const buckets = {
    micro: 0,
    short: 0,
    medium: 0,
    detailed: 0,
  };

  for (const session of sessions) {
    let sessionUserPrompts = 0;
    let sessionAssistantSteps = 0;

    for (const turn of session.turns) {
      if (turn.role === 'user') {
        const text = turn.content.trim();
        if (!text) continue;
        sessionUserPrompts += 1;
        totalUserPrompts += 1;

        const words = countWords(text);
        if (words <= 8) buckets.micro += 1;
        else if (words <= 25) buckets.short += 1;
        else if (words <= 75) buckets.medium += 1;
        else buckets.detailed += 1;

        const intent = classifyIntent(text);
        const cur = intentStats.get(intent) ?? { count: 0, totalWords: 0 };
        cur.count += 1;
        cur.totalWords += words;
        intentStats.set(intent, cur);

        if (sessionUserPrompts > 1 && isReworkPrompt(text)) {
          reworkPromptCount += 1;
        }
      } else {
        sessionAssistantSteps += 1;
        for (const tool of turn.toolCalls) {
          toolCounts.set(tool, (toolCounts.get(tool) ?? 0) + 1);
        }
      }
    }

    if (sessionUserPrompts >= 15 || sessionAssistantSteps >= 80) {
      longSessionCount += 1;
    }
  }

  const intentDistribution: IntentDistributionItem[] = Array.from(intentStats.entries())
    .map(([category, stats]) => ({
      category,
      label: INTENT_LABELS[category],
      count: stats.count,
      share: totalUserPrompts > 0 ? Number((stats.count / totalUserPrompts).toFixed(4)) : 0,
      avgPromptWords: stats.count > 0 ? Number((stats.totalWords / stats.count).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.count - a.count);

  const topToolsUsed: TermFrequency[] = Array.from(toolCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([term, count]) => ({ term, count, category: 'action' }));

  return {
    intentDistribution,
    reworkPromptCount,
    reworkRate: totalUserPrompts > 0 ? Number((reworkPromptCount / totalUserPrompts).toFixed(4)) : 0,
    avgPromptsPerSession:
      sessions.length > 0 ? Number((totalUserPrompts / sessions.length).toFixed(1)) : 0,
    longSessionCount,
    topToolsUsed,
    promptLengthBuckets: buckets,
  };
}
