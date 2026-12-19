'use client';

import { useState } from 'react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlineOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import ProjectForm from './ProjectForm';
import { PROJECT_STATUS_LABELS, formatUsd } from './format';
import type { Project, ProjectInput, ProjectStatus } from './types';

const STATUS_COLORS: Record<ProjectStatus, 'default' | 'primary' | 'success'> = {
  lead: 'default',
  active: 'primary',
  completed: 'success',
};

type Props = {
  projects: Project[];
  canEdit: boolean;
  onSave: (input: ProjectInput, id?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
};

export default function ProjectsPanel({ projects, canEdit, onSave, onDelete }: Props) {
  // null = closed, 'new' = create, otherwise the project being edited.
  const [editing, setEditing] = useState<Project | 'new' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleDelete = async (project: Project) => {
    if (!window.confirm(`Delete "${project.name}" and its invoices?`)) return;
    try {
      setActionError(null);
      await onDelete(project.id);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Delete failed.');
    }
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Typography variant="h6" component="h2">
          Projects
        </Typography>
        {canEdit && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setEditing('new')}>
            New project
          </Button>
        )}
      </Stack>

      {actionError && (
        <Alert severity="error" onClose={() => setActionError(null)} sx={{ mb: 2 }}>
          {actionError}
        </Alert>
      )}

      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Project</TableCell>
            <TableCell>Client</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Budget</TableCell>
            <TableCell>Due</TableCell>
            {canEdit && <TableCell align="right">Actions</TableCell>}
          </TableRow>
        </TableHead>
        <TableBody>
          {projects.map((project) => (
            <TableRow key={project.id} hover>
              <TableCell>{project.name}</TableCell>
              <TableCell>{project.client}</TableCell>
              <TableCell>
                <Chip size="small" label={PROJECT_STATUS_LABELS[project.status]} color={STATUS_COLORS[project.status]} variant="outlined" />
              </TableCell>
              <TableCell align="right">{formatUsd(project.budget)}</TableCell>
              <TableCell>{project.dueDate}</TableCell>
              {canEdit && (
                <TableCell align="right">
                  <Tooltip title="Edit">
                    <IconButton aria-label={`Edit ${project.name}`} onClick={() => setEditing(project)}>
                      <EditOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Delete">
                    <IconButton aria-label={`Delete ${project.name}`} onClick={() => handleDelete(project)}>
                      <DeleteOutlineIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </TableCell>
              )}
            </TableRow>
          ))}
          {projects.length === 0 && (
            <TableRow>
              <TableCell colSpan={canEdit ? 6 : 5} align="center">
                No projects yet.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <Dialog open={editing !== null} onClose={() => setEditing(null)} fullWidth maxWidth="sm">
        <DialogTitle>{editing === 'new' || editing === null ? 'New project' : 'Edit project'}</DialogTitle>
        <ProjectForm
          project={editing && editing !== 'new' ? editing : undefined}
          onCancel={() => setEditing(null)}
          onSubmit={async (input) => {
            await onSave(input, editing && editing !== 'new' ? editing.id : undefined);
            setEditing(null);
          }}
        />
      </Dialog>
    </Paper>
  );
}
