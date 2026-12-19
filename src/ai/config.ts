/** Model and limits for every AI feature. Changing the model is a one-line edit here. */
export const CLAUDE_MODEL = 'claude-opus-5-5';

/** Published list prices for claude-opus-5-5, in USD per million tokens. */
export const PRICE_PER_MILLION_TOKENS = { input: 4, output: 20 } as const;

export const LIMITS = {
  proposalMaxTokens: 8000,
  reminderMaxTokens: 1200,
  portalMaxTokens: 2000,
  /** Tool round trips allowed for one portal question before giving up. */
  portalMaxToolRounds: 5,
} as const;

export const STORAGE_KEYS = {
  /** localStorage: "demo" or "live". Holds no secrets. */
  mode: 'freelance-dashboard:ai-mode',
  /** sessionStorage only: the visitor's own API key, cleared when the tab closes. */
  apiKey: 'freelance-dashboard:ai-key',
} as const;
