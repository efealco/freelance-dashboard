'use client';

import Link from 'next/link';
import { Alert, Box, Button, CircularProgress, Container, Stack, Typography } from '@mui/material';
import AppHeader from '@/components/AppHeader';
import { useAuth } from '@/context/AuthContext';
import AiSettingsPanel from '@/features/ai/AiSettingsPanel';

export default function SettingsPage() {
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
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="info" sx={{ mb: 2 }}>
          Sign in on the home page to manage AI settings.
        </Alert>
        <Button component={Link} href="/" variant="contained">
          Go to sign in
        </Button>
      </Container>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppHeader />
      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Stack spacing={3}>
          <Box>
            <Typography variant="h5" component="h2">
              AI settings
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Choose demo or live mode, and review what each AI call used.
            </Typography>
          </Box>
          <AiSettingsPanel />
        </Stack>
      </Container>
    </Box>
  );
}
