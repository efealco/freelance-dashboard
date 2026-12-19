'use client';

import { useState } from 'react';
import {
  Alert,
  Button,
  FormControlLabel,
  Paper,
  Radio,
  RadioGroup,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { CLAUDE_MODEL, PRICE_PER_MILLION_TOKENS } from '@/ai/config';
import { formatCostUsd } from '@/ai/cost';
import { clearAiUsage, forgetApiKey, saveApiKey, setAiMode, useAiState, type UsageRecord } from '@/ai/store';
import type { AiFeature, AiMode } from '@/ai/types';

const FEATURE_LABELS: Record<AiFeature, string> = {
  proposal: 'Proposal',
  reminder: 'Payment reminder',
  portal: 'Portal question',
};

const formatTime = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

export default function AiSettingsPanel() {
  const { mode, apiKey, usage } = useAiState();
  const [keyDraft, setKeyDraft] = useState('');
  const [keyMessage, setKeyMessage] = useState<string | null>(null);

  const totals = usage.reduce(
    (sum, record) => ({
      input: sum.input + record.inputTokens,
      output: sum.output + record.outputTokens,
      cost: sum.cost + record.costUsd,
    }),
    { input: 0, output: 0, cost: 0 },
  );

  const handleSaveKey = () => {
    if (!keyDraft.trim()) {
      setKeyMessage('Paste your key first.');
      return;
    }
    saveApiKey(keyDraft);
    setKeyDraft('');
    setKeyMessage('Key saved for this tab only.');
  };

  return (
    <Stack spacing={3}>
      <Paper sx={{ p: 3 }} component="section" aria-labelledby="ai-mode-title">
        <Typography variant="h6" component="h3" id="ai-mode-title" gutterBottom>
          Mode
        </Typography>
        <RadioGroup
          aria-labelledby="ai-mode-title"
          value={mode}
          onChange={(event) => setAiMode(event.target.value as AiMode)}
        >
          <FormControlLabel
            value="demo"
            control={<Radio />}
            label="Demo (default): deterministic sample output with simulated streaming. No key and no network calls."
          />
          <FormControlLabel
            value="live"
            control={<Radio />}
            label="Live: calls Claude (claude-opus-5-5) with your own API key from this browser."
          />
        </RadioGroup>

        {mode === 'live' && (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <Alert severity="warning">
              Your key stays in this browser tab (sessionStorage). It is cleared when the tab closes, and it is sent only to
              api.anthropic.com. Anyone with access to this browser tab can use it, so use a key with a spending limit and
              do not use this mode on a shared computer.
            </Alert>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'flex-start' } }}>
              <TextField
                label="Anthropic API key"
                type="password"
                value={keyDraft}
                onChange={(event) => setKeyDraft(event.target.value)}
                autoComplete="off"
                spellCheck={false}
                helperText={apiKey ? 'A key is saved for this tab.' : 'No key saved.'}
                sx={{ flex: 1 }}
              />
              <Stack direction="row" spacing={1} sx={{ pt: 1 }}>
                <Button variant="contained" onClick={handleSaveKey}>
                  Save for this tab
                </Button>
                <Button
                  variant="outlined"
                  color="inherit"
                  disabled={!apiKey}
                  onClick={() => {
                    forgetApiKey();
                    setKeyMessage('Key removed.');
                  }}
                >
                  Forget key
                </Button>
              </Stack>
            </Stack>
            {keyMessage && (
              <Typography role="status" variant="body2" color="text.secondary">
                {keyMessage}
              </Typography>
            )}
          </Stack>
        )}
      </Paper>

      <Paper sx={{ p: 3 }} component="section" aria-labelledby="ai-usage-title">
        <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1, flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="h6" component="h3" id="ai-usage-title">
            Usage this session
          </Typography>
          <Button size="small" onClick={clearAiUsage} disabled={usage.length === 0}>
            Clear usage
          </Button>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Estimated at list price for {CLAUDE_MODEL}: ${PRICE_PER_MILLION_TOKENS.input} per million input tokens and $
          {PRICE_PER_MILLION_TOKENS.output} per million output tokens. Live rows use the token counts the API returned.
          Demo rows are simulated from text length and are never billed.
        </Typography>

        {usage.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            No AI calls yet. Generate a proposal, draft a reminder or ask the portal assistant to see usage here.
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small" aria-label="AI usage per call">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Feature</TableCell>
                  <TableCell>Mode</TableCell>
                  <TableCell align="right">Input tokens</TableCell>
                  <TableCell align="right">Output tokens</TableCell>
                  <TableCell align="right">Est. cost</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {usage.map((record: UsageRecord) => (
                  <TableRow key={record.id}>
                    <TableCell>{formatTime(record.at)}</TableCell>
                    <TableCell>{FEATURE_LABELS[record.feature]}</TableCell>
                    <TableCell>{record.simulated ? 'Demo (simulated)' : 'Live'}</TableCell>
                    <TableCell align="right">{record.inputTokens.toLocaleString('en-US')}</TableCell>
                    <TableCell align="right">{record.outputTokens.toLocaleString('en-US')}</TableCell>
                    <TableCell align="right">{formatCostUsd(record.costUsd)}</TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={3}>
                    <strong>Total</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{totals.input.toLocaleString('en-US')}</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{totals.output.toLocaleString('en-US')}</strong>
                  </TableCell>
                  <TableCell align="right">
                    <strong>{formatCostUsd(totals.cost)}</strong>
                  </TableCell>
                </TableRow>
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>
    </Stack>
  );
}
