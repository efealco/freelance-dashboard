export type Role = 'freelancer' | 'client';

export type User = {
  email: string;
  name: string;
  role: Role;
};

type Account = User & { password: string };

/**
 * Demo-only accounts. The app is a static client-side build with no server,
 * so credentials are checked in the browser. Do not reuse these in production.
 */
export const DEMO_ACCOUNTS: readonly Account[] = [
  {
    email: 'freelancer@demo.dev',
    password: 'freelancer123',
    name: 'Ada Freelancer',
    role: 'freelancer',
  },
  {
    email: 'client@demo.dev',
    password: 'client123',
    name: 'Northwind Studio',
    role: 'client',
  },
];

export function findUser(email: string): User | null {
  const account = DEMO_ACCOUNTS.find(
    (candidate) => candidate.email === email.trim().toLowerCase(),
  );
  return account ? toUser(account) : null;
}

export function authenticate(email: string, password: string): User | null {
  const account = DEMO_ACCOUNTS.find(
    (candidate) =>
      candidate.email === email.trim().toLowerCase() &&
      candidate.password === password,
  );
  return account ? toUser(account) : null;
}

function toUser({ email, name, role }: Account): User {
  return { email, name, role };
}
