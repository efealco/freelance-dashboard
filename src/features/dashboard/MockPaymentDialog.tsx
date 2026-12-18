'use client';

import { useState, type FormEvent } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Stack,
  TextField,
} from '@mui/material';
import { formatUsd, errorMessage } from './format';
import type { Invoice } from './types';

type Props = {
  invoice: Invoice | null;
  onClose: () => void;
  onPay: (invoiceId: string) => Promise<void>;
};

const CARD_PATTERN = /^\d{4} \d{4} \d{4} \d{4}$/;
const EXPIRY_PATTERN = /^(0[1-9]|1[0-2])\/\d{2}$/;
const CVC_PATTERN = /^\d{3}$/;

export default function MockPaymentDialog({ invoice, onClose, onPay }: Props) {
  return (
    <Dialog open={invoice !== null} onClose={onClose} fullWidth maxWidth="xs">
      {invoice && <PaymentForm key={invoice.id} invoice={invoice} onClose={onClose} onPay={onPay} />}
    </Dialog>
  );
}

function PaymentForm({ invoice, onClose, onPay }: { invoice: Invoice } & Omit<Props, 'invoice'>) {
  // Test card pre-filled. Card details stay in component state only: nothing is sent or stored.
  const [card, setCard] = useState('4242 4242 4242 4242');
  const [expiry, setExpiry] = useState('12/30');
  const [cvc, setCvc] = useState('123');
  const [error, setError] = useState<string | null>(null);
  const [paying, setPaying] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!CARD_PATTERN.test(card) || !EXPIRY_PATTERN.test(expiry) || !CVC_PATTERN.test(cvc)) {
      setError('Enter a 16-digit card number, expiry as MM/YY and a 3-digit CVC.');
      return;
    }
    setPaying(true);
    try {
      await onPay(invoice.id);
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setPaying(false);
    }
  };

  return (
    <Stack component="form" onSubmit={handleSubmit} noValidate>
      <DialogTitle>Pay invoice {invoice.id}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <DialogContentText>
            Demo checkout: amount {formatUsd(invoice.amount)}. No money moves, and card details are not sent
            or stored. The test card is pre-filled.
          </DialogContentText>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Card number" value={card} onChange={(e) => setCard(e.target.value)} />
          <Stack direction="row" spacing={2}>
            <TextField label="Expiry (MM/YY)" value={expiry} onChange={(e) => setExpiry(e.target.value)} fullWidth />
            <TextField label="CVC" value={cvc} onChange={(e) => setCvc(e.target.value)} fullWidth />
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={paying}>
          Pay {formatUsd(invoice.amount)}
        </Button>
      </DialogActions>
    </Stack>
  );
}
