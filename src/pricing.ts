export interface ModelPricePerMillion {
  input: number;
  cacheRead: number;
  output: number;
}

/**
 * Reference API token pricing (USD per 1M tokens) used to estimate
 * relative cost efficiency across models. Local-only heuristic table.
 */
const MODEL_PRICING: Array<{ match: RegExp; price: ModelPricePerMillion }> = [
  // Gemini 3 / 4 / 2.5 Pro & Neon tiers
  { match: /gemini.*(pro|neon|ultra)/i, price: { input: 1.25, cacheRead: 0.125, output: 10.0 } },
  { match: /gemini.*flash-lite/i, price: { input: 0.1, cacheRead: 0.01, output: 0.4 } },
  { match: /gemini.*flash/i, price: { input: 0.3, cacheRead: 0.03, output: 2.5 } },
  // Claude 4 / 3.7 / 3.5
  { match: /claude.*opus/i, price: { input: 15.0, cacheRead: 1.5, output: 75.0 } },
  { match: /claude.*sonnet/i, price: { input: 3.0, cacheRead: 0.3, output: 15.0 } },
  { match: /claude.*haiku/i, price: { input: 0.8, cacheRead: 0.08, output: 4.0 } },
  // OpenAI / Codex
  { match: /(o3|o1|gpt-5|codex)/i, price: { input: 2.5, cacheRead: 0.25, output: 10.0 } },
  { match: /gpt-4o-mini/i, price: { input: 0.15, cacheRead: 0.075, output: 0.6 } },
  { match: /gpt-4/i, price: { input: 2.5, cacheRead: 1.25, output: 10.0 } },
];

const DEFAULT_PRICE: ModelPricePerMillion = {
  input: 1.5,
  cacheRead: 0.15,
  output: 8.0,
};

export function getModelPrice(model?: string): ModelPricePerMillion {
  if (!model) return DEFAULT_PRICE;
  for (const entry of MODEL_PRICING) {
    if (entry.match.test(model)) {
      return entry.price;
    }
  }
  return DEFAULT_PRICE;
}

export function estimateTurnCostUsd(
  model: string | undefined,
  inputTokens: number,
  cacheReadTokens: number,
  outputTokens: number,
): number {
  const price = getModelPrice(model);
  return (
    (inputTokens / 1_000_000) * price.input +
    (cacheReadTokens / 1_000_000) * price.cacheRead +
    (outputTokens / 1_000_000) * price.output
  );
}

export function estimateCacheSavingsUsd(
  model: string | undefined,
  cacheReadTokens: number,
): number {
  const price = getModelPrice(model);
  const delta = Math.max(0, price.input - price.cacheRead);
  return (cacheReadTokens / 1_000_000) * delta;
}
