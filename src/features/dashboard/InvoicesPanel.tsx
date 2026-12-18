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
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import MockPaymentDialog from './MockPaymentDialog';
import { formatUsd } from './format';
import type { Invoice, Project } from './types';

type Props = {
  invoices: Invoice[];
  projects: Project[];
  canPay: boolean;
  onPay: (invoiceId: string) => Promise<void>;
};

export default function InvoicesPanel({ invoices, projects, canPay, onPay }: Props) {
  const [payingInvoice, setPayingInvoice] = useState<Invoice | null>(null);
  const projectName = (id: string) => projects.find((project) => project.id === id)?.name ?? 'Unknown project';

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" component="h2" gutterBottom>
        Invoices
      </Typography>
      <Stack spacing={2}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Invoice</TableCell>
              <TableCell>Project</TableCell>
              <TableCell>Issued</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Status</TableCell>
              {canPay && <TableCell align="right">Payment</TableCell>}
            </TableRow>
          </TableHead>
          <TableBody>
            {invoices.map((invoice) => (
              <TableRow key={invoice.id} hover>
                <TableCell>{invoice.id}</TableCell>
                <TableCell>{projectName(invoice.projectId)}</TableCell>
                <TableCell>{invoice.issuedOn}</TableCell>
                <TableCell align="right">{formatUsd(invoice.amount)}</TableCell>
                <TableCell>
                  <Chip size="small" label={invoice.status} color={invoice.status === 'paid' ? 'success' : 'warning'} variant="outlined" />
                </TableCell>
                {canPay && (
                  <TableCell align="right">
                    {invoice.status === 'unpaid' && (
                      <Button size="small" variant="outlined" onClick={() => setPayingInvoice(invoice)}>
                        Pay
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
            {invoices.length === 0 && (
              <TableRow>
                <TableCell colSpan={canPay ? 6 : 5} align="center">
                  No invoices.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {!canPay && <Alert severity="info">Invoices are paid by the client through the payment screen.</Alert>}
      </Stack>
      <MockPaymentDialog invoice={payingInvoice} onClose={() => setPayingInvoice(null)} onPay={onPay} />
    </Paper>
  );
}
