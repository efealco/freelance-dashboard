import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import Home from '@/app/page';
import { AuthProvider } from '@/context/AuthContext';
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
  resetMockData();
});

test('freelancer can sign in, create a project and see it listed', async () => {
  renderApp();
  signIn('freelancer@demo.dev', 'freelancer123');

  expect((await screen.findAllByText('Marketing site redesign')).length).toBeGreaterThan(0);

  fireEvent.click(screen.getByRole('button', { name: /new project/i }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.change(within(dialog).getByLabelText(/project name/i), { target: { value: 'Brand refresh' } });
  fireEvent.change(within(dialog).getByLabelText(/client/i), { target: { value: 'Acme' } });
  fireEvent.change(within(dialog).getByLabelText(/budget/i), { target: { value: '2500' } });
  fireEvent.change(within(dialog).getByLabelText(/due date/i), { target: { value: '2027-02-10' } });
  fireEvent.click(within(dialog).getByRole('button', { name: /create project/i }));

  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  expect(await screen.findByText('Brand refresh')).toBeInTheDocument();
});

test('client sees invoices with pay actions but no project controls', async () => {
  renderApp();
  signIn('client@demo.dev', 'client123');

  const payButtons = await screen.findAllByRole('button', { name: /^pay$/i });
  expect(payButtons.length).toBeGreaterThan(0);
  expect(screen.queryByRole('button', { name: /new project/i })).not.toBeInTheDocument();
});

test('signing in with wrong credentials shows an error', async () => {
  renderApp();
  signIn('client@demo.dev', 'bad');
  expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
});
