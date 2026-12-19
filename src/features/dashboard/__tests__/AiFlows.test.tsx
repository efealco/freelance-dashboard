import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Home from '@/app/page';
import { AuthProvider } from '@/context/AuthContext';
import { resetAiStateForTests } from '@/ai/store';
import { resetMockData } from '@/services/mockApi';

function renderApp() {
  return render(
    <AuthProvider>
      <Home />
    </AuthProvider>,
  );
}

function signIn(email: string, password: string) {
  fireEvent.change(screen.getByLabelText(/email/i), { target: { value: email } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: password } });
  fireEvent.click(screen.getByRole('button', { name: /log in/i }));
}

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  resetMockData();
  resetAiStateForTests();
});

test('freelancer drafts a payment reminder for an overdue invoice and copies it', async () => {
  renderApp();
  signIn('freelancer@demo.dev', 'freelancer123');

  // Only i3 is overdue in the seed data.
  fireEvent.click(await screen.findByRole('button', { name: /draft reminder/i }));
  const dialog = await screen.findByRole('dialog');
  const draft = within(dialog).getByLabelText(/email draft/i) as HTMLTextAreaElement;

  // Wait for the stream to finish before reading the full draft.
  await waitFor(() => expect(within(dialog).getByText(/Editable/)).toBeInTheDocument(), { timeout: 8000 });
  expect(draft.value).toContain('invoice i3');

  fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: /tone/i }));
  fireEvent.click(await screen.findByRole('option', { name: 'Firm' }));
  await waitFor(() => expect(draft.value).toContain('Overdue invoice i3'), { timeout: 8000 });
}, 30000);

test('client asks the portal assistant about unpaid invoices and sees the tool used', async () => {
  renderApp();
  signIn('client@demo.dev', 'client123');

  const input = await screen.findByLabelText(/ask about your projects or invoices/i);
  fireEvent.change(input, { target: { value: 'Which invoices are unpaid?' } });
  fireEvent.click(screen.getByRole('button', { name: /^send$/i }));

  const log = screen.getByRole('log', { name: /assistant conversation/i });
  // The tool chip appears only once the stream has finished.
  expect(await within(log).findByText('get_invoices: 2 invoice(s)')).toBeInTheDocument();
  expect(within(log).getByText(/You have 2 unpaid invoices/)).toBeInTheDocument();
});

test('client cannot see draft invoices or the proposal writer', async () => {
  renderApp();
  signIn('client@demo.dev', 'client123');
  await screen.findByRole('log', { name: /assistant conversation/i });
  expect(screen.queryByRole('heading', { name: /proposal writer/i })).not.toBeInTheDocument();
  expect(screen.queryByText('i4')).not.toBeInTheDocument();
});
