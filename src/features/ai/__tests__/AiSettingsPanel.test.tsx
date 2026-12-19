import { fireEvent, render, screen } from '@testing-library/react';
import AiSettingsPanel from '../AiSettingsPanel';
import { recordAiUsage, resetAiStateForTests } from '@/ai/store';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetAiStateForTests();
});

test('switching to live mode reveals key controls, and the key goes to sessionStorage only', async () => {
  render(<AiSettingsPanel />);
  fireEvent.click(screen.getByRole('radio', { name: /live/i }));

  const keyField = await screen.findByLabelText(/anthropic api key/i);
  fireEvent.change(keyField, { target: { value: '  sk-ant-abc  ' } });
  fireEvent.click(screen.getByRole('button', { name: /save for this tab/i }));

  expect(await screen.findByText('Key saved for this tab only.')).toBeInTheDocument();
  expect(window.sessionStorage.getItem('freelance-dashboard:ai-key')).toBe('sk-ant-abc');
  expect(window.localStorage.getItem('freelance-dashboard:ai-key')).toBeNull();
  expect(window.localStorage.getItem('freelance-dashboard:ai-mode')).toBe('live');
});

test('usage table lists each call with simulated and live labels and totals', () => {
  recordAiUsage({ feature: 'proposal', mode: 'demo', model: 'demo', inputTokens: 1000, outputTokens: 500, simulated: true, costUsd: 0.014 });
  recordAiUsage({ feature: 'portal', mode: 'live', model: 'claude-opus-5-5', inputTokens: 2000, outputTokens: 100, simulated: false, costUsd: 0.01 });
  render(<AiSettingsPanel />);

  const table = screen.getByRole('table', { name: /ai usage per call/i });
  expect(table).toHaveTextContent('Demo (simulated)');
  expect(table).toHaveTextContent('Live');
  expect(table).toHaveTextContent('3,000');
  expect(table).toHaveTextContent('$0.02');
});
