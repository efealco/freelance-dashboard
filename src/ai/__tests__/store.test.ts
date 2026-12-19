import { forgetApiKey, getAiState, recordAiUsage, resetAiStateForTests, saveApiKey, setAiMode } from '../store';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetAiStateForTests();
});

test('defaults to demo mode with no key', () => {
  expect(getAiState()).toMatchObject({ mode: 'demo', apiKey: null, usage: [] });
});

test('the API key is stored in sessionStorage only, never localStorage', () => {
  saveApiKey('  sk-ant-test-123  ');
  expect(window.sessionStorage.getItem('freelance-dashboard:ai-key')).toBe('sk-ant-test-123');
  expect(getAiState().apiKey).toBe('sk-ant-test-123');

  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i) ?? '';
    expect(window.localStorage.getItem(key)).not.toContain('sk-ant-test-123');
  }
});

test('forgetting the key removes it from state and storage', () => {
  saveApiKey('sk-ant-test-123');
  forgetApiKey();
  expect(getAiState().apiKey).toBeNull();
  expect(window.sessionStorage.getItem('freelance-dashboard:ai-key')).toBeNull();
});

test('mode is persisted in localStorage and holds no secret', () => {
  setAiMode('live');
  expect(window.localStorage.getItem('freelance-dashboard:ai-mode')).toBe('live');
  resetAiStateForTests();
  expect(getAiState().mode).toBe('live');
});

test('usage records are newest first and survive a reload of the store', () => {
  recordAiUsage({ feature: 'proposal', mode: 'demo', model: 'demo', inputTokens: 10, outputTokens: 5, simulated: true, costUsd: 0 });
  recordAiUsage({ feature: 'portal', mode: 'live', model: 'claude-opus-5-5', inputTokens: 100, outputTokens: 50, simulated: false, costUsd: 0.001 });
  resetAiStateForTests();
  const usage = getAiState().usage;
  expect(usage.map((u) => u.feature)).toEqual(['portal', 'proposal']);
  expect(usage[0].id).toBeGreaterThan(usage[1].id);
});
