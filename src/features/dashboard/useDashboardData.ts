'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  createInvoice,
  createProject,
  deleteProject,
  getInvoices,
  getProjects,
  issueInvoice,
  payInvoice,
  updateProject,
} from '@/services/mockApi';
import { toDraftInvoices, toProjectInput, type ProposalDraft } from '@/features/ai/proposalDraft';
import type { Invoice, Project, ProjectInput } from './types';

export function useDashboardData() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadAll = useCallback(() => Promise.all([getProjects(), getInvoices()]), []);

  useEffect(() => {
    let cancelled = false;
    loadAll()
      .then(([nextProjects, nextInvoices]) => {
        if (cancelled) return;
        setProjects(nextProjects);
        setInvoices(nextInvoices);
        setLoadError(null);
      })
      .catch((error: unknown) => {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const reload = useCallback(async () => {
    const [nextProjects, nextInvoices] = await loadAll();
    setProjects(nextProjects);
    setInvoices(nextInvoices);
  }, [loadAll]);

  // Mutations throw on failure so the calling form can show the error.
  const actions = useMemo(
    () => ({
      saveProject: async (input: ProjectInput, id?: string) => {
        if (id) await updateProject(id, input);
        else await createProject(input);
        await reload();
      },
      removeProject: async (id: string) => {
        await deleteProject(id);
        await reload();
      },
      payInvoice: async (id: string) => {
        await payInvoice(id);
        await reload();
      },
      issueInvoice: async (id: string) => {
        await issueInvoice(id);
        await reload();
      },
      /** Creates the project, then one draft invoice per milestone. */
      createFromProposal: async (draft: ProposalDraft, today: Date) => {
        const project = await createProject(toProjectInput(draft, today));
        try {
          for (const invoice of toDraftInvoices(draft, project.id, today)) {
            await createInvoice(invoice);
          }
        } catch (error) {
          await reload();
          throw new Error(
            `The project was created, but drafting invoices failed: ${error instanceof Error ? error.message : 'unknown error'}. Check the invoices table.`,
          );
        }
        await reload();
      },
    }),
    [reload],
  );

  return { projects, invoices, loading, loadError, ...actions };
}
