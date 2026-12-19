'use client';

import { useState, type FormEvent } from 'react';
import { Alert, Button, DialogActions, DialogContent, MenuItem, Stack, TextField } from '@mui/material';
import type { Project, ProjectInput, ProjectStatus } from './types';
import { PROJECT_STATUS_LABELS, errorMessage } from './format';
import { firstIssue, projectInputSchema } from './schemas';

type Props = {
  project?: Project;
  onSubmit: (input: ProjectInput) => Promise<void>;
  onCancel: () => void;
};

/** Rendered inside a Dialog, so it mounts fresh each time the dialog opens. */
export default function ProjectForm({ project, onSubmit, onCancel }: Props) {
  const [name, setName] = useState(project?.name ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [budget, setBudget] = useState(project ? String(project.budget) : '');
  const [dueDate, setDueDate] = useState(project?.dueDate ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'lead');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = projectInputSchema.safeParse({
      name,
      client,
      budget: budget.trim() === '' ? Number.NaN : Number(budget),
      dueDate,
      status,
    });
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(parsed.data);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  };

  return (
    <Stack component="form" onSubmit={handleSubmit} noValidate>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {error && <Alert severity="error">{error}</Alert>}
          <TextField label="Project name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
          <TextField label="Client" value={client} onChange={(e) => setClient(e.target.value)} required />
          <TextField
            label="Budget (USD)"
            type="number"
            value={budget}
            onChange={(e) => setBudget(e.target.value)}
            slotProps={{ htmlInput: { min: 0, step: 100 } }}
            required
          />
          <TextField
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            required
          />
          <TextField select label="Status" value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)}>
            {(Object.keys(PROJECT_STATUS_LABELS) as ProjectStatus[]).map((value) => (
              <MenuItem key={value} value={value}>
                {PROJECT_STATUS_LABELS[value]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="contained" disabled={saving}>
          {project ? 'Save changes' : 'Create project'}
        </Button>
      </DialogActions>
    </Stack>
  );
}
