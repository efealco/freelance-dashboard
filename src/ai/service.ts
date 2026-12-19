import { estimateCostUsd } from './cost';
import { AiError } from './errors';
import { getAiState, recordAiUsage, type AiState } from './store';
import type { AiFeature, AiProvider, AiResult } from './types';

/**
 * Chooses the provider for the current settings and records usage for every
 * successful call. Browser providers are loaded on demand, so the Anthropic SDK
 * is only downloaded when a visitor switches to live mode.
 */
export async function resolveProvider(settings: Pick<AiState, 'mode' | 'apiKey'>): Promise<AiProvider> {
  if (settings.mode === 'demo') {
    const { demoProvider } = await import('./providers/demo');
    return demoProvider;
  }
  if (!settings.apiKey) {
    throw new AiError('no_key', 'Live mode needs your Anthropic API key. Add it in Settings, or switch to demo mode.');
  }
  const { createLiveProvider } = await import('./providers/live');
  return createLiveProvider(settings.apiKey);
}

export async function runAi<T>(
  feature: AiFeature,
  call: (provider: AiProvider) => Promise<AiResult<T>>,
  settings: Pick<AiState, 'mode' | 'apiKey'> = getAiState(),
): Promise<AiResult<T>> {
  const provider = await resolveProvider(settings);
  const result = await call(provider);
  recordAiUsage({
    feature,
    mode: provider.mode,
    model: result.model,
    inputTokens: result.usage.inputTokens,
    outputTokens: result.usage.outputTokens,
    simulated: result.usage.simulated,
    costUsd: estimateCostUsd(result.usage),
  });
  return result;
}
