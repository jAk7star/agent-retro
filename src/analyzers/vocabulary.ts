import type { NormalizedSession, TermFrequency, VocabularyMetrics } from '../types.js';

const STOPWORDS = new Set([
  // Portuguese
  'a', 'o', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
  'por', 'para', 'pra', 'pro', 'com', 'sem', 'sob', 'sobre', 'entre', 'ate', 'que', 'quem', 'qual', 'quais', 'como',
  'onde', 'quando', 'porque', 'porquê', 'mas', 'porém', 'e', 'ou', 'nem', 'se', 'nao', 'não', 'sim', 'ja', 'já',
  'mais', 'menos', 'muito', 'muita', 'muitos', 'muitas', 'pouco', 'bem', 'mal', 'aqui', 'ali', 'la', 'lá', 'isso',
  'isto', 'aquilo', 'esse', 'essa', 'esses', 'essas', 'este', 'esta', 'estes', 'estas', 'ele', 'ela', 'eles', 'elas',
  'eu', 'tu', 'voce', 'você', 'nos', 'nós', 'me', 'te', 'lhe', 'meu', 'minha', 'seu', 'sua', 'nosso', 'nossa',
  'ser', 'estar', 'ter', 'haver', 'ir', 'fazer', 'faz', 'pode', 'poderia', 'queria', 'quero', 'preciso', 'precisa',
  'tambem', 'também', 'so', 'só', 'ainda', 'entao', 'então', 'agora', 'depois', 'antes', 'tudo', 'todo', 'toda',
  'todos', 'todas', 'cada', 'outro', 'outra', 'outros', 'outras', 'mesmo', 'mesma', 'assim', 'tipo', 'cara', 'ola',
  'olá', 'oi', 'por', 'favor', 'obrigado', 'valeu', 'beleza', 'legal', 'show', 'bom', 'boa', 'foi', 'vai', 'ta',
  'tá', 'to', 'tô', 'sao', 'são', 'era', 'tem', 'tenho', 'estou', 'esta', 'está', 'estao', 'estão', 'ver', 'dar',
  // English
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with', 'about', 'against',
  'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'from', 'up', 'down', 'in', 'out',
  'on', 'off', 'over', 'under', 'again', 'further', 'once', 'here', 'there', 'where', 'why', 'how', 'all', 'any',
  'both', 'each', 'few', 'more', 'most', 'other', 'some', 'such', 'no', 'nor', 'not', 'only', 'own', 'same', 'so',
  'than', 'too', 'very', 'can', 'will', 'just', 'should', 'now', 'is', 'are', 'was', 'were', 'be', 'been', 'being',
  'have', 'has', 'had', 'do', 'does', 'did', 'this', 'that', 'these', 'those', 'i', 'you', 'he', 'she', 'it', 'we',
  'they', 'me', 'him', 'her', 'us', 'them', 'my', 'your', 'his', 'its', 'our', 'their', 'what', 'which', 'who',
  'please', 'thanks', 'thank', 'hello', 'hi', 'hey', 'ok', 'okay', 'yes', 'yeah', 'also', 'would', 'could', 'want',
  'need', 'make', 'get', 'use', 'using', 'like', 'one', 'two', 'new', 'still', 'just', 'really',
]);

const PT_MARKERS = new Set([
  'voce', 'você', 'nao', 'não', 'para', 'pra', 'com', 'como', 'pode', 'poderia', 'queria', 'quero', 'preciso',
  'fazer', 'criar', 'ajustar', 'corrigir', 'arrumar', 'melhorar', 'verificar', 'agora', 'tambem', 'também',
  'porque', 'entao', 'então', 'aqui', 'isso', 'esse', 'essa', 'pagina', 'página', 'botao', 'botão', 'arquivo',
  'codigo', 'código', 'erro', 'teste', 'banco', 'dados', 'usuario', 'usuário', 'tela', 'sistema', 'projeto',
]);

const EN_MARKERS = new Set([
  'the', 'with', 'from', 'that', 'this', 'should', 'could', 'would', 'please', 'create', 'build', 'implement',
  'update', 'refactor', 'remove', 'check', 'verify', 'ensure', 'add', 'fix', 'make', 'where', 'when', 'which',
  'error', 'file', 'function', 'component', 'endpoint', 'database', 'schema', 'tests', 'deploy', 'workflow',
]);

const TECHNICAL_TERMS = new Set([
  'api', 'rest', 'graphql', 'mcp', 'cli', 'sdk', 'dom', 'css', 'html', 'svg', 'json', 'jsonl', 'yaml', 'sql',
  'postgres', 'supabase', 'firebase', 'firestore', 'vercel', 'nextjs', 'next', 'react', 'vite', 'tailwind',
  'typescript', 'javascript', 'node', 'python', 'docker', 'git', 'github', 'ci', 'cd', 'oauth', 'jwt', 'auth',
  'token', 'tokens', 'cache', 'prompt', 'agent', 'subagent', 'skill', 'hook', 'webhook', 'middleware', 'schema',
  'migration', 'query', 'index', 'latency', 'performance', 'refactor', 'architecture', 'component', 'layout',
  'responsive', 'animation', 'shader', 'extension', 'manifest', 'chrome', 'playwright', 'vitest', 'jest', 'e2e',
  'unit', 'test', 'tests', 'lint', 'build', 'bundle', 'deploy', 'production', 'staging', 'env', 'secret',
  'security', 'cors', 'csp', 'regex', 'parser', 'adapter', 'pipeline', 'queue', 'worker', 'async', 'stream',
  'endpoint', 'route', 'payload', 'state', 'store', 'redux', 'zustand', 'prisma', 'drizzle', 'zod', 'ssr',
  'isr', 'edge', 'cdn', 'seo', 'a11y', 'accessibility', 'metrics', 'telemetry', 'dashboard', 'chart', 'csv',
]);

const VAGUE_TERMS = new Set([
  'coisa', 'coisas', 'negocio', 'negócio', 'bagulho', 'treco', 'algo', 'alguma', 'jeito', 'melhor', 'bonito',
  'bonita', 'legal', 'top', 'massa', 'arruma', 'arrumar', 'ajeita', 'ajeitar', 'melhora', 'melhorar', 'muda',
  'mudar', 'faz', 'tipo', 'assim', 'nisso', 'disso', 'aquilo', 'stuff', 'thing', 'things', 'something',
  'better', 'nicer', 'pretty', 'fix', 'change', 'improve', 'somehow', 'whatever', 'etc', 'basically', 'maybe',
]);

function stripCodeBlocks(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]+`/g, ' ')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[A-Za-z]:\\[^\s]+/g, ' ');
}

function tokenize(text: string): string[] {
  const cleaned = stripCodeBlocks(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}_-]+/gu, ' ')
    .trim();
  if (!cleaned) return [];
  return cleaned
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !/^\d+$/.test(w));
}

function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

export function analyzeVocabulary(sessions: NormalizedSession[]): VocabularyMetrics {
  const userPrompts: string[] = [];
  const slashCounts = new Map<string, number>();

  for (const session of sessions) {
    for (const turn of session.turns) {
      if (turn.role !== 'user') continue;
      if (turn.content.trim()) userPrompts.push(turn.content);
      for (const cmd of turn.slashCommands) {
        slashCounts.set(cmd, (slashCounts.get(cmd) ?? 0) + 1);
      }
    }
  }

  const wordCountsPerPrompt: number[] = [];
  const allWordFreq = new Map<string, number>();
  const techFreq = new Map<string, number>();
  const vagueFreq = new Map<string, number>();

  let totalWords = 0;
  let shortPrompts = 0;
  let detailedPrompts = 0;
  let ptPrompts = 0;
  let enPrompts = 0;
  let mixedPrompts = 0;
  let vaguePrompts = 0;
  let promptsWithTechOrCode = 0;

  for (const prompt of userPrompts) {
    const tokens = tokenize(prompt);
    const wordCount = tokens.length;
    wordCountsPerPrompt.push(wordCount);
    totalWords += wordCount;

    if (wordCount <= 8) shortPrompts += 1;
    if (wordCount >= 40) detailedPrompts += 1;

    let ptHits = 0;
    let enHits = 0;
    let techHits = 0;
    let vagueHits = 0;

    const hasInlineCodeOrPath = /`[^`]+`|\/[a-z0-9._-]+\.[a-z]{2,4}|\b[a-z]+\.[a-z]{2,4}\b/i.test(prompt);

    for (const token of tokens) {
      if (PT_MARKERS.has(token)) ptHits += 1;
      if (EN_MARKERS.has(token)) enHits += 1;

      if (TECHNICAL_TERMS.has(token)) {
        techHits += 1;
        techFreq.set(token, (techFreq.get(token) ?? 0) + 1);
      }

      if (VAGUE_TERMS.has(token)) {
        vagueHits += 1;
        vagueFreq.set(token, (vagueFreq.get(token) ?? 0) + 1);
      }

      if (!STOPWORDS.has(token) && token.length >= 3) {
        allWordFreq.set(token, (allWordFreq.get(token) ?? 0) + 1);
      }
    }

    if (ptHits > 0 && enHits > 0) {
      mixedPrompts += 1;
      if (ptHits >= enHits) ptPrompts += 1;
      else enPrompts += 1;
    } else if (ptHits > 0) {
      ptPrompts += 1;
    } else if (enHits > 0) {
      enPrompts += 1;
    }

    if (techHits > 0 || hasInlineCodeOrPath) {
      promptsWithTechOrCode += 1;
    }

    // A prompt is flagged as vague if it has vague terms, is short (<18 words), and lacks technical precision
    if (vagueHits > 0 && techHits === 0 && !hasInlineCodeOrPath && wordCount < 18) {
      vaguePrompts += 1;
    }
  }

  const totalPrompts = userPrompts.length;
  const uniqueWords = allWordFreq.size;
  const contentWordTotal = Array.from(allWordFreq.values()).reduce((a, b) => a + b, 0);
  const typeTokenRatio = contentWordTotal > 0 ? uniqueWords / contentWordTotal : 0;
  const rootTtr = contentWordTotal > 0 ? uniqueWords / Math.sqrt(contentWordTotal) : 0;

  const langTotal = ptPrompts + enPrompts;
  const portugueseRatio = langTotal > 0 ? ptPrompts / langTotal : 0;
  const englishRatio = langTotal > 0 ? enPrompts / langTotal : 0;
  const mixedPromptRatio = totalPrompts > 0 ? mixedPrompts / totalPrompts : 0;

  const techPrecisionRate = totalPrompts > 0 ? promptsWithTechOrCode / totalPrompts : 0;
  const vaguePromptRate = totalPrompts > 0 ? vaguePrompts / totalPrompts : 0;
  const shortPromptRatio = totalPrompts > 0 ? shortPrompts / totalPrompts : 0;
  const detailedPromptRatio = totalPrompts > 0 ? detailedPrompts / totalPrompts : 0;

  // Specificity score (0-100): rewards technical precision & adequate context, penalizes vague micro-prompts
  const rawSpecificity =
    50 +
    techPrecisionRate * 35 +
    Math.min(detailedPromptRatio, 0.35) * 35 -
    vaguePromptRate * 45 -
    Math.max(0, shortPromptRatio - 0.35) * 30;
  const specificityScore = Math.max(0, Math.min(100, Math.round(rawSpecificity)));

  const toTopList = (
    map: Map<string, number>,
    limit: number,
    category?: TermFrequency['category'],
  ): TermFrequency[] =>
    Array.from(map.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, limit)
      .map(([term, count]) => ({ term, count, category }));

  return {
    totalPrompts,
    totalWords,
    uniqueWords,
    typeTokenRatio: Number(typeTokenRatio.toFixed(4)),
    rootTtr: Number(rootTtr.toFixed(2)),
    avgWordsPerPrompt: totalPrompts > 0 ? Number((totalWords / totalPrompts).toFixed(1)) : 0,
    medianWordsPerPrompt: Number(median(wordCountsPerPrompt).toFixed(1)),
    shortPromptRatio: Number(shortPromptRatio.toFixed(4)),
    detailedPromptRatio: Number(detailedPromptRatio.toFixed(4)),
    languageMix: {
      portugueseRatio: Number(portugueseRatio.toFixed(4)),
      englishRatio: Number(englishRatio.toFixed(4)),
      mixedPromptRatio: Number(mixedPromptRatio.toFixed(4)),
    },
    specificityScore,
    topTerms: toTopList(allWordFreq, 20, 'general'),
    topTechnicalTerms: toTopList(techFreq, 18, 'technical'),
    topVagueTerms: toTopList(vagueFreq, 12, 'vague'),
    vaguePromptRate: Number(vaguePromptRate.toFixed(4)),
    slashCommandsUsed: toTopList(slashCounts, 15, 'action'),
  };
}
