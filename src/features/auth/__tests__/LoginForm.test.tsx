import { render, screen, fireEvent } from '@testing-library/react';
import LoginForm from '../LoginForm';
import { AuthProvider } from '@/context/AuthContext';

function renderForm() {
  return render(
    <AuthProvider>
      <LoginForm />
    </AuthProvider>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
});

test('renders login form', async () => {
  renderForm();
  expect(await screen.findByLabelText(/email/i)).toBeInTheDocument();
});

test('shows an error for wrong credentials', async () => {
  renderForm();
  fireEvent.change(await screen.findByLabelText(/email/i), { target: { value: 'freelancer@demo.dev' } });
  fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrong' } });
  fireEvent.click(screen.getByRole('button', { name: /log in/i }));

  expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
});
