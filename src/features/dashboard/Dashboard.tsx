'use client';

import { Alert, AppBar, Box, Button, Chip, CircularProgress, Container, Paper, Stack, Toolbar, Typography } from '@mui/material';
import { useAuth } from '@/context/AuthContext';
import type { User } from '@/features/auth/mockUsers';
import InvoicesPanel from './InvoicesPanel';
import ProjectsPanel from './ProjectsPanel';
import { formatUsd } from './format';
import { useDashboardData } from './useDashboardData';

type Props = { user: User };

export default function Dashboard({ user }: Props) {
  const { logout } = useAuth();
  const { projects, invoices, loading, loadError, saveProject, removeProject, payInvoice } = useDashboardData();
  const isFreelancer = user.role === 'freelancer';

  const active = projects.filter((project) => project.status === 'active').length;
  const pipeline = projects
    .filter((project) => project.status === 'lead')
    .reduce((sum, project) => sum + project.budget, 0);
  const outstanding = invoices
    .filter((invoice) => invoice.status === 'unpaid')
    .reduce((sum, invoice) => sum + invoice.amount, 0);
  const collected = invoices
    .filter((invoice) => invoice.status === 'paid')
    .reduce((sum, invoice) => sum + invoice.amount, 0);

  const stats = [
    { label: 'Active projects', value: String(active) },
    { label: 'Lead pipeline', value: formatUsd(pipeline) },
    { label: 'Outstanding', value: formatUsd(outstanding) },
    { label: 'Collected', value: formatUsd(collected) },
  ];

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <AppBar position="static" elevation={0}>
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h6" component="h1" sx={{ flexGrow: 1 }}>
            Freelance Dashboard
          </Typography>
          <Chip label={`${user.name} · ${user.role}`} color="default" size="small" />
          <Button color="inherit" onClick={logout}>
            Log out
          </Button>
        </Toolbar>
      </AppBar>

      <Container maxWidth="lg" sx={{ py: 4 }}>
        <Stack spacing={3}>
          {loadError && <Alert severity="error">{loadError}</Alert>}

          {loading ? (
            <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                {stats.map((stat) => (
                  <Paper key={stat.label} sx={{ p: 2.5, flex: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      {stat.label}
                    </Typography>
                    <Typography variant="h5" component="p">
                      {stat.value}
                    </Typography>
                  </Paper>
                ))}
              </Stack>

              <ProjectsPanel
                projects={projects}
                canEdit={isFreelancer}
                onSave={saveProject}
                onDelete={removeProject}
              />
              <InvoicesPanel
                invoices={invoices}
                projects={projects}
                canPay={user.role === 'client'}
                onPay={payInvoice}
              />
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
