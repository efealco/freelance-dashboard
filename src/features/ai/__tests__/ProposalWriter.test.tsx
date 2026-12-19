import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import ProposalWriter, { SAMPLE_BRIEF } from '../ProposalWriter';
import { resetAiStateForTests } from '@/ai/store';
import type { ProposalDraft } from '../proposalDraft';

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetAiStateForTests();
});

test('rejects a short brief before calling the assistant', async () => {
  render(<ProposalWriter onCreate={jest.fn()} />);
  fireEvent.change(screen.getByLabelText(/client brief/i), { target: { value: 'too short' } });
  fireEvent.click(screen.getByRole('button', { name: /generate proposal/i }));
  expect(await screen.findByText(/at least 20 characters/i)).toBeInTheDocument();
});

test('streams a demo proposal, lets the user edit it, and creates the project with draft invoices', async () => {
  const onCreate = jest.fn<Promise<void>, [ProposalDraft, Date]>().mockResolvedValue(undefined);
  render(<ProposalWriter onCreate={onCreate} />);

  fireEvent.click(screen.getByRole('button', { name: /load sample brief/i }));
  fireEvent.click(screen.getByRole('button', { name: /generate proposal/i }));

  const create = await screen.findByRole('button', { name: /create project and draft invoices/i }, { timeout: 5000 });
  expect(screen.getByText('Demo mode')).toBeInTheDocument();

  // Editing a milestone price changes the displayed total.
  const priceField = screen.getByLabelText('Milestone 1 price');
  fireEvent.change(priceField, { target: { value: '1000' } });
  expect(screen.getByText(/Total: \d+ working days, \$/)).toBeInTheDocument();

  fireEvent.click(create);
  await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));

  const [draft] = onCreate.mock.calls[0];
  expect(draft.clientName).toBe('Acme Accounting');
  expect(draft.milestones.length).toBeGreaterThan(1);
  expect(draft.milestones[0].price).toBe(1000);
  expect(await screen.findByText(/as a lead, with \d+ draft invoices/)).toBeInTheDocument();
}, 30000);

test('shows a friendly message when live mode has no key', async () => {
  window.localStorage.setItem('freelance-dashboard:ai-mode', 'live');
  resetAiStateForTests();
  render(<ProposalWriter onCreate={jest.fn()} />);
  fireEvent.click(screen.getByRole('button', { name: /load sample brief/i }));
  fireEvent.click(screen.getByRole('button', { name: /generate proposal/i }));
  expect(await screen.findByText(/Live mode needs your Anthropic API key/)).toBeInTheDocument();
  expect(SAMPLE_BRIEF).toContain('$4,500');
  within(screen.getByRole('region', { name: /proposal writer/i })).getByText('Live mode');
});
