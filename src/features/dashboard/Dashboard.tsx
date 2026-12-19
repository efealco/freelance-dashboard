'use client';

import { useState } from 'react';
import { Alert, Box, CircularProgress, Container, Paper, Stack, Typography } from '@mui/material';
import AppHeader from '@/components/AppHeader';
import ClientPortalAssistant from '@/features/ai/ClientPortalAssistant';
import ProposalWriter from '@/features/ai/ProposalWriter';
import type { User } from '@/features/auth/mockUsers';
import InvoicesPanel from './InvoicesPanel';
import ProjectsPanel from './ProjectsPanel';
import { formatUsd } from './format';
import { useDashboardData } from './useDashboardData';

type Props = { user: User };

export default function Dashboard({ user }: Props) {
  const {
    projects,
    invoices,
    loading,
    loadError,
    saveProject,
    removeProject,
    payInvoice,
    issueInvoice,
    createFromProposal,
  } = useDashboardData();
  const [now] = useState(() => new Date());
  const isFreelancer = user.role === 'freelancer';

  // Clients only see their own organisation's projects and issued invoices.
  // The portal assistant applies the same rule on its own (see src/ai/portal.ts).
  const visibleProjects = isFreelancer ? projects : projects.filter((project) => project.client === user.name);
  const visibleProjectIds = new Set(visibleProjects.map((project) => project.id));
  const visibleInvoices = invoices
    .filter((invoice) => visibleProjectIds.has(invoice.projectId))
    .filter((invoice) => isFreelancer || invoice.status !== 'draft');

  const active = visibleProjects.filter((project) => project.status === 'active').length;
  const pipeline = visibleProjects
    .filter((project) => project.status === 'lead')
    .reduce((sum, project) => sum + project.budget, 0);
  const outstanding = visibleInvoices
    .filter((invoice) => invoice.status === 'unpaid')
    .reduce((sum, invoice) => sum + invoice.amount, 0);
  const collected = visibleInvoices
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
      <AppHeader />

      <Container maxWidth="lg" sx={{ py: { xs: 2, sm: 4 } }}>
        <Stack spacing={3}>
          {loadError && <Alert severity="error">{loadError}</Alert>}

          {loading ? (
            <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
              <CircularProgress />
            </Box>
          ) : (
            <>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} component="section" aria-label="Summary">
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

              {isFreelancer ? (
                <ProposalWriter onCreate={createFromProposal} />
              ) : (
                <ClientPortalAssistant clientName={user.name} projects={visibleProjects} invoices={visibleInvoices} />
              )}

              <ProjectsPanel
                projects={visibleProjects}
                canEdit={isFreelancer}
                onSave={saveProject}
                onDelete={removeProject}
              />
              <InvoicesPanel
                invoices={visibleInvoices}
                projects={visibleProjects}
                role={user.role}
                freelancerName={user.name}
                onPay={payInvoice}
                onIssue={issueInvoice}
                now={now}
              />
            </>
          )}
        </Stack>
      </Container>
    </Box>
  );
}
