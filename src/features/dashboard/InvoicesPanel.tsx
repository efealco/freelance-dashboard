'use client';

import { useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import PaymentReminderDialog from '@/features/ai/PaymentReminderDialog';
import MockPaymentDialog from './MockPaymentDialog';
import { formatUsd } from './format';
import { daysOverdue, isOverdue } from './invoiceStatus';
import type { Invoice, Project } from './types';

type Props = {
  invoices: Invoice[];
  projects: Project[];
  /** Clients pay invoices; freelancers issue drafts and draft reminders. */
  role: 'freelancer' | 'client';
  freelancerName: string;
  onPay: (invoiceId: string) => Promise<void>;
  onIssue: (invoiceId: string) => Promise<void>;
  now: Date;
};

const STATUS_COLOR = { draft: 'default', unpaid: 'warning', paid: 'success' } as const;

export default function InvoicesPanel({ invoices, projects, role, freelancerName, onPay, onIssue, now }: Props) {
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const [reminderInvoice, setReminderInvoice] = useState<Invoice | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const isClient = role === 'client';

  const projectFor = (id: string) => projects.find((project) => project.id === id);
  const projectName = (id: string) => projectFor(id)?.name ?? 'Unknown project';

  const issue = async (invoice: Invoice) => {
    try {
      setActionError(null);
      await onIssue(invoice.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not issue the invoice.');
    }
  };

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }} component="section" aria-labelledby="invoices-title">
      <Typography variant="h6" component="h2" id="invoices-title" gutterBottom>
        Invoices
      </Typography>
      <Stack spacing={2}>
        {actionError && (
          <Alert severity="error" onClose={() => setActionError(null)}>
            {actionError}
          </Alert>
        )}
        <TableContainer>
          <Table size="small" aria-labelledby="invoices-title">
            <TableHead>
              <TableRow>
                <TableCell>Invoice</TableCell>
                <TableCell>Project</TableCell>
                <TableCell>Issued</TableCell>
                <TableCell align="right">Amount</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">{isClient ? 'Payment' : 'Actions'}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {invoices.map((invoice) => {
                const overdue = isOverdue(invoice, now);
                return (
                  <TableRow key={invoice.id} hover>
                    <TableCell>{invoice.id}</TableCell>
                    <TableCell>{projectName(invoice.projectId)}</TableCell>
                    <TableCell>{invoice.issuedOn}</TableCell>
                    <TableCell align="right">{formatUsd(invoice.amount)}</TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5} sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                        <Chip size="small" label={invoice.status} color={STATUS_COLOR[invoice.status]} variant="outlined" />
                        {overdue && <Chip size="small" label={`${daysOverdue(invoice, now)}d overdue`} color="error" />}
                      </Stack>
                    </TableCell>
                    <TableCell align="right">
                      {isClient && invoice.status === 'unpaid' && (
                        <Button size="small" variant="outlined" onClick={() => setPayingInvoice(invoice)}>
                          Pay
                        </Button>
                      )}
                      {!isClient && invoice.status === 'draft' && (
                        <Button size="small" variant="outlined" onClick={() => issue(invoice)}>
                          Issue
                        </Button>
                      )}
                      {!isClient && overdue && (
                        <Button size="small" onClick={() => setReminderInvoice(invoice)}>
                          Draft reminder
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {invoices.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    No invoices.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {isClient && <Alert severity="info">Pay an invoice here. Card details are only used for the demo checkout.</Alert>}
      </Stack>
      <MockPaymentDialog invoice={payingInvoice} onClose={() => setPayingInvoice(null)} onPay={onPay} />
      {reminderInvoice && (
        <PaymentReminderDialog
          invoice={reminderInvoice}
          daysOverdue={daysOverdue(reminderInvoice, now)}
          projectName={projectName(reminderInvoice.projectId)}
          clientName={projectFor(reminderInvoice.projectId)?.client ?? 'there'}
          freelancerName={freelancerName}
          onClose={() => setReminderInvoice(null)}
        />
      )}
    </Paper>
  );
}
