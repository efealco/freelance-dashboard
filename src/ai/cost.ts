import { PRICE_PER_MILLION_TOKENS } from './config';
import type { AiUsage } from './types';

/** Estimated cost in USD from token counts. Ignores prompt-cache discounts (this app does not cache). */
export function estimateCostUsd(usage: Pick<AiUsage, 'inputTokens' | 'outputTokens'>): number {
  return (
    (usage.inputTokens * PRICE_PER_MILLION_TOKENS.input +
      usage.outputTokens * PRICE_PER_MILLION_TOKENS.output) /
    1_000_000
  );
}

export function formatCostUsd(amount: number): string {
  if (amount === 0) return '$0.00';
  return amount < 0.01 ? `$${amount.toFixed(4)}` : `$${amount.toFixed(2)}`;
}

/** Rough token estimate for simulated usage: about four characters per token. */
export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}
