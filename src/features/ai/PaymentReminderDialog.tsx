'use client';

import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import { runAi } from '@/ai/service';
import { isAbortError } from '@/ai/errors';
import type { ReminderTone } from '@/ai/types';
import { errorMessage, formatUsd } from '@/features/dashboard/format';
import type { Invoice } from '@/features/dashboard/types';

const TONES: { value: ReminderTone; label: string }[] = [
  { value: 'friendly', label: 'Friendly' },
  { value: 'professional', label: 'Professional' },
  { value: 'firm', label: 'Firm' },
];

type Props = {
  invoice: Invoice | null;
  daysOverdue: number;
  projectName: string;
  clientName: string;
  freelancerName: string;
  onClose: () => void;
};

export default function PaymentReminderDialog(props: Props) {
  return (
    <Dialog open={props.invoice !== null} onClose={props.onClose} fullWidth maxWidth="sm" aria-labelledby="reminder-title">
      {props.invoice && <ReminderForm key={props.invoice.id} {...props} invoice={props.invoice} />}
    </Dialog>
  );
}

function ReminderForm({
  invoice,
  daysOverdue,
  projectName,
  clientName,
  freelancerName,
  onClose,
}: Props & { invoice: Invoice }) {
  // `run` changes whenever the tone changes or the user asks for a new draft.
  const [run, setRun] = useState({ tone: 'friendly' as ReminderTone, id: 1 });
  const [text, setText] = useState('');
  const [status, setStatus] = useState<'running' | 'done' | 'error'>('running');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    runAi('reminder', (provider) =>
      provider.draftReminder(
        {
          freelancerName,
          clientName,
          projectName,
          invoiceId: invoice.id,
          amount: invoice.amount,
          issuedOn: invoice.issuedOn,
          daysOverdue,
          tone: run.tone,
        },
        {
          signal: controller.signal,
          onText: (delta) => setText((current) => current + delta),
        },
      ),
    )
      .then((result) => {
        setText(result.value);
        setStatus('done');
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || isAbortError(err)) return;
        setError(errorMessage(err));
        setStatus('error');
      });
    return () => controller.abort();
  }, [run, invoice, daysOverdue, projectName, clientName, freelancerName]);

  // Resetting the draft happens in the event handler, not in the effect.
  const requestDraft = (tone: ReminderTone) => {
    setText('');
    setStatus('running');
    setError(null);
    setRun((current) => ({ tone, id: current.id + 1 }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Copying failed. Select the text and copy it manually.');
    }
  };

  const running = status === 'running';

  return (
    <>
      <DialogTitle id="reminder-title">Payment reminder for {invoice.id}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <DialogContentText>
            {projectName} · {formatUsd(invoice.amount)} · {daysOverdue} days overdue. Review the draft before you send it.
          </DialogContentText>
          <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
            <TextField
              select
              label="Tone"
              size="small"
              value={run.tone}
              onChange={(event) => requestDraft(event.target.value as ReminderTone)}
              disabled={running}
              sx={{ minWidth: 180 }}
            >
              {TONES.map((tone) => (
                <MenuItem key={tone.value} value={tone.value}>
                  {tone.label}
                </MenuItem>
              ))}
            </TextField>
            <Button size="small" onClick={() => requestDraft(run.tone)} disabled={running}>
              Regenerate
            </Button>
          </Stack>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            label="Email draft"
            multiline
            minRows={8}
            value={text}
            onChange={(event) => setText(event.target.value)}
            slotProps={{ htmlInput: { readOnly: running, 'aria-busy': running } }}
            helperText={running ? 'Writing...' : 'Editable. Copy when it reads right.'}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={handleCopy} disabled={running || !text}>
          {copied ? 'Copied' : 'Copy to clipboard'}
        </Button>
      </DialogActions>
    </>
  );
}
