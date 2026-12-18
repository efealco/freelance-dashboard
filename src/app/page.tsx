'use client';

import { Box, CircularProgress, Container, Paper, Stack, Typography } from '@mui/material';
import { useAuth } from '@/context/AuthContext';
import LoginForm from '@/features/auth/LoginForm';
import { DEMO_ACCOUNTS } from '@/features/auth/mockUsers';
import Dashboard from '@/features/dashboard/Dashboard';

export default function Home() {
  const { user, ready } = useAuth();

  if (!ready) {
    return (
      <Box sx={{ display: 'grid', minHeight: '100vh', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!user) {
    return (
      <Container maxWidth="xs" sx={{ py: 8 }}>
        <Paper sx={{ p: 4 }}>
          <Typography variant="h5" component="h1" gutterBottom>
            Freelance Dashboard
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Sign in to manage projects and invoices.
          </Typography>
          <LoginForm />
          <Stack spacing={0.5} sx={{ mt: 3 }}>
            <Typography variant="subtitle2">Demo accounts</Typography>
            {DEMO_ACCOUNTS.map((account) => (
              <Typography key={account.email} variant="body2" color="text.secondary">
                {account.role}: {account.email} / {account.password}
              </Typography>
            ))}
          </Stack>
        </Paper>
      </Container>
    );
  }

  return <Dashboard user={user} />;
}
