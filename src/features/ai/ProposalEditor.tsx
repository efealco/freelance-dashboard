'use client';

import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  IconButton,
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
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineOutlinedIcon from '@mui/icons-material/DeleteOutlineOutlined';
import type { Proposal } from '@/ai/schemas';
import { errorMessage, formatUsd } from '@/features/dashboard/format';
import { firstIssue } from '@/features/dashboard/schemas';
import {
  linesOf,
  proposalDraftSchema,
  totalsOf,
  type ProposalDraft,
} from './proposalDraft';

type Row = { title: string; days: string; price: string };

const toNumber = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text));

type Props = {
  proposal: Proposal;
  clientName: string;
  onCreate: (draft: ProposalDraft, today: Date) => Promise<void>;
};

/**
 * Editable view of a generated proposal. The model's own totalPrice is not
 * used: totals are recomputed from the milestones so edits stay consistent.
 */
export default function ProposalEditor({ proposal, clientName, onCreate }: Props) {
  const [projectName, setProjectName] = useState(`${clientName} project`);
  const [summary, setSummary] = useState(proposal.summary);
  const [scopeText, setScopeText] = useState(proposal.scope.join('\n'));
  const [rows, setRows] = useState<Row[]>(
    proposal.milestones.map((m) => ({ title: m.title, days: String(m.days), price: String(m.price) })),
  );
  const [assumptionsText, setAssumptionsText] = useState(proposal.assumptions.join('\n'));
  const [risksText, setRisksText] = useState(proposal.risks.join('\n'));
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const totals = totalsOf(rows.map((row) => ({ days: toNumber(row.days), price: toNumber(row.price) })));

  const updateRow = (index: number, patch: Partial<Row>) =>
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const handleCreate = async () => {
    const parsed = proposalDraftSchema.safeParse({
      projectName,
      clientName,
      summary,
      scope: linesOf(scopeText),
      milestones: rows.map((row) => ({ title: row.title, days: toNumber(row.days), price: toNumber(row.price) })),
      assumptions: linesOf(assumptionsText),
      risks: linesOf(risksText),
    });
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(null);
    try {
      await onCreate(parsed.data, new Date());
      setSaved(`Created "${parsed.data.projectName}" as a lead, with ${parsed.data.milestones.length} draft invoices.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(event) => event.preventDefault()} aria-labelledby="proposal-editor-title">
      <Stack spacing={2.5} sx={{ pt: 1 }}>
        <Typography variant="subtitle1" component="h3" id="proposal-editor-title" sx={{ fontWeight: 600 }}>
          Review and edit
        </Typography>

        {error && (
          <Alert severity="error" onClose={() => setError(null)}>
            {error}
          </Alert>
        )}
        {saved && <Alert severity="success">{saved}</Alert>}

        <TextField label="Project name" value={projectName} onChange={(e) => setProjectName(e.target.value)} />
        <TextField label="Summary" multiline minRows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />
        <TextField
          label="Scope (one deliverable per line)"
          multiline
          minRows={3}
          value={scopeText}
          onChange={(e) => setScopeText(e.target.value)}
        />

        <Box>
          <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }} component="span">
              Milestones
            </Typography>
            <Button
              size="small"
              startIcon={<AddIcon />}
              onClick={() => setRows((current) => [...current, { title: '', days: '5', price: '0' }])}
            >
              Add milestone
            </Button>
          </Stack>
          <TableContainer>
            <Table size="small" aria-label="Milestones">
              <TableHead>
                <TableRow>
                  <TableCell>Milestone</TableCell>
                  <TableCell width={90}>Days</TableCell>
                  <TableCell width={120} align="right">
                    Price (USD)
                  </TableCell>
                  <TableCell width={48} />
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      <TextField
                        variant="standard"
                        fullWidth
                        value={row.title}
                        onChange={(e) => updateRow(index, { title: e.target.value })}
                        slotProps={{ htmlInput: { 'aria-label': `Milestone ${index + 1} title` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        variant="standard"
                        type="number"
                        value={row.days}
                        onChange={(e) => updateRow(index, { days: e.target.value })}
                        slotProps={{ htmlInput: { min: 1, step: 1, 'aria-label': `Milestone ${index + 1} days` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <TextField
                        variant="standard"
                        type="number"
                        value={row.price}
                        onChange={(e) => updateRow(index, { price: e.target.value })}
                        slotProps={{ htmlInput: { min: 0, step: 50, 'aria-label': `Milestone ${index + 1} price` } }}
                      />
                    </TableCell>
                    <TableCell>
                      <IconButton
                        aria-label={`Remove milestone ${index + 1}`}
                        onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                        disabled={rows.length === 1}
                      >
                        <DeleteOutlineOutlinedIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" sx={{ mt: 1 }} aria-live="polite">
            Total: {totals.days} working days, {formatUsd(totals.price)}
          </Typography>
        </Box>

        <TextField
          label="Assumptions (one per line)"
          multiline
          minRows={2}
          value={assumptionsText}
          onChange={(e) => setAssumptionsText(e.target.value)}
        />
        <TextField label="Risks (one per line)" multiline minRows={2} value={risksText} onChange={(e) => setRisksText(e.target.value)} />

        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' } }}>
          <Button variant="contained" onClick={handleCreate} disabled={saving}>
            {saving ? 'Creating...' : 'Create project and draft invoices'}
          </Button>
          <Typography variant="caption" color="text.secondary">
            Creates a lead project and one draft invoice per milestone. Drafts stay hidden from the client until you issue them.
          </Typography>
        </Stack>
      </Stack>
    </Box>
  );
}
