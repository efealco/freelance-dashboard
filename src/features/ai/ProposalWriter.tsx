'use client';

import { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, LinearProgress, Paper, Stack, TextField, Typography } from '@mui/material';
import { estimateCostUsd, formatCostUsd } from '@/ai/cost';
import { runAi } from '@/ai/service';
import { useAiState } from '@/ai/store';
import { isAbortError } from '@/ai/errors';
import type { AiUsage } from '@/ai/types';
import type { Proposal } from '@/ai/schemas';
import { errorMessage } from '@/features/dashboard/format';
import { firstIssue } from '@/features/dashboard/schemas';
import { z } from 'zod';
import ProposalEditor from './ProposalEditor';
import type { ProposalDraft } from './proposalDraft';

export const SAMPLE_BRIEF =
  'We run a three-person accounting firm and need a new website to attract small business clients. ' +
  'Sections: services, pricing, case studies, a contact form that routes to our inbox, and a blog. ' +
  'Budget around $4,500 and launch within six weeks.';

const requestSchema = z.object({
  brief: z.string().trim().min(20, 'Describe the project in at least 20 characters.').max(4000, 'Keep the brief under 4,000 characters.'),
  clientName: z.string().trim().min(1, 'Enter the client name.').max(120),
});

type Props = {
  onCreate: (draft: ProposalDraft, today: Date) => Promise<void>;
};

export default function ProposalWriter({ onCreate }: Props) {
  const { mode } = useAiState();
  const [brief, setBrief] = useState('');
  const [clientName, setClientName] = useState('Acme Accounting');
  const [status, setStatus] = useState<'idle' | 'running' | 'done' | 'error'>('idle');
  const [streamed, setStreamed] = useState('');
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [generation, setGeneration] = useState(0);
  const [usage, setUsage] = useState<AiUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleGenerate = async () => {
    const parsed = requestSchema.safeParse({ brief, clientName });
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('running');
    setStreamed('');
    setProposal(null);
    setError(null);
    try {
      const result = await runAi('proposal', (provider) =>
        provider.generateProposal(
          { brief: parsed.data.brief, clientName: parsed.data.clientName },
          {
            signal: controller.signal,
            onText: (delta) => setStreamed((current) => current + delta),
          },
        ),
      );
      setProposal(result.value);
      setUsage(result.usage);
      setGeneration((n) => n + 1);
      setStatus('done');
    } catch (err) {
      if (isAbortError(err)) {
        setStatus('idle');
        return;
      }
      setError(errorMessage(err));
      setStatus('error');
    }
  };

  const handleCancel = () => abortRef.current?.abort();

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 } }} component="section" aria-labelledby="proposal-writer-title">
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Typography variant="h6" component="h2" id="proposal-writer-title">
          Proposal writer
        </Typography>
        <Chip size="small" label={mode === 'demo' ? 'Demo mode' : 'Live mode'} color={mode === 'demo' ? 'default' : 'primary'} variant="outlined" />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Paste a client brief. The assistant streams a structured proposal you can edit, then turns the milestones into a
        project and draft invoices.
      </Typography>

      <Stack spacing={2}>
        <TextField
          label="Client brief"
          multiline
          minRows={4}
          value={brief}
          onChange={(event) => setBrief(event.target.value)}
          helperText="Include a budget such as $4,500 to set the price. Demo mode works from keywords in the brief."
          slotProps={{ htmlInput: { maxLength: 4000 } }}
          disabled={status === 'running'}
        />
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
          <TextField
            label="Client name"
            value={clientName}
            onChange={(event) => setClientName(event.target.value)}
            sx={{ flex: 1 }}
            disabled={status === 'running'}
          />
          <Stack direction="row" spacing={1} sx={{ pt: { sm: 1 }, flexWrap: 'wrap' }}>
            <Button variant="text" onClick={() => setBrief(SAMPLE_BRIEF)} disabled={status === 'running'}>
              Load sample brief
            </Button>
            {status === 'running' ? (
              <Button variant="outlined" onClick={handleCancel}>
                Cancel
              </Button>
            ) : (
              <Button variant="contained" onClick={handleGenerate}>
                Generate proposal
              </Button>
            )}
          </Stack>
        </Stack>

        {status === 'running' && (
          <Box aria-busy="true">
            <Typography role="status" variant="body2" color="text.secondary" gutterBottom>
              Streaming proposal from {mode === 'demo' ? 'the demo writer' : 'Claude'}...
            </Typography>
            <LinearProgress sx={{ mb: 1 }} />
            <Box
              component="pre"
              aria-label="Streaming proposal output"
              sx={{
                m: 0,
                p: 1.5,
                maxHeight: 180,
                overflow: 'auto',
                whiteSpace: 'pre-wrap',
                fontSize: 12,
                bgcolor: 'action.hover',
                borderRadius: 1,
              }}
            >
              {streamed || '...'}
            </Box>
          </Box>
        )}

        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {usage && status === 'done' && (
          <Typography variant="caption" color="text.secondary">
            Last call: {usage.inputTokens.toLocaleString('en-US')} input and {usage.outputTokens.toLocaleString('en-US')}{' '}
            output tokens{usage.simulated ? ' (simulated)' : ''}, about {formatCostUsd(estimateCostUsd(usage))} at list
            price. Details in Settings.
          </Typography>
        )}

        {proposal && (
          <ProposalEditor
            key={generation}
            proposal={proposal}
            clientName={clientName.trim()}
            onCreate={onCreate}
          />
        )}
      </Stack>
    </Paper>
  );
}
