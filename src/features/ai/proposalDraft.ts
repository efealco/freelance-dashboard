import { z } from 'zod';
import type { Proposal } from '@/ai/schemas';
import type { InvoiceInput, ProjectInput } from '@/features/dashboard/types';

/**
 * The editable proposal and its conversion into a project and draft invoices.
 * Pure functions, so the rules are unit-tested without rendering.
 */

export const milestoneDraftSchema = z.object({
  title: z.string().trim().min(1, 'Each milestone needs a title.').max(120),
  days: z.number('Enter the days.').int('Days must be a whole number.').min(1, 'Each milestone needs at least 1 day.'),
  price: z.number('Enter a price.').nonnegative('Price cannot be negative.'),
});

export const proposalDraftSchema = z.object({
  projectName: z.string().trim().min(1, 'Name the project.').max(120),
  clientName: z.string().trim().min(1, 'Enter the client name.').max(120),
  summary: z.string().trim().min(1, 'The summary cannot be empty.'),
  scope: z.array(z.string().trim().min(1)),
  milestones: z.array(milestoneDraftSchema).min(1, 'Add at least one milestone.'),
  assumptions: z.array(z.string().trim().min(1)),
  risks: z.array(z.string().trim().min(1)),
});

export type MilestoneDraft = z.infer<typeof milestoneDraftSchema>;
export type ProposalDraft = z.infer<typeof proposalDraftSchema>;

export function draftFromProposal(proposal: Proposal, projectName: string, clientName: string): ProposalDraft {
  return {
    projectName,
    clientName,
    summary: proposal.summary,
    scope: proposal.scope,
    milestones: proposal.milestones.map((m) => ({ title: m.title, days: m.days, price: m.price })),
    assumptions: proposal.assumptions,
    risks: proposal.risks,
  };
}

export function totalsOf(milestones: Pick<MilestoneDraft, 'days' | 'price'>[]): { days: number; price: number } {
  return milestones.reduce(
    (sum, m) => ({ days: sum.days + (Number.isFinite(m.days) ? m.days : 0), price: sum.price + (Number.isFinite(m.price) ? m.price : 0) }),
    { days: 0, price: 0 },
  );
}

/** Splits a textarea into non-empty lines. */
export function linesOf(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

export function addDays(from: Date, days: number): string {
  const next = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate() + days));
  return next.toISOString().slice(0, 10);
}

/** Working days convert to roughly 7/5 calendar days. */
export function dueDateFor(totalWorkingDays: number, today: Date): string {
  return addDays(today, Math.ceil((totalWorkingDays * 7) / 5));
}

export function toProjectInput(draft: ProposalDraft, today: Date): ProjectInput {
  const totals = totalsOf(draft.milestones);
  return {
    name: draft.projectName.trim(),
    client: draft.clientName.trim(),
    budget: totals.price,
    dueDate: dueDateFor(totals.days, today),
    // A proposal becomes a lead until the client accepts it.
    status: 'lead',
  };
}

/** One draft invoice per milestone, issued today. Drafts are not payable until the freelancer issues them. */
export function toDraftInvoices(draft: ProposalDraft, projectId: string, today: Date): InvoiceInput[] {
  const issuedOn = addDays(today, 0);
  return draft.milestones.map((milestone) => ({
    projectId,
    amount: milestone.price,
    status: 'draft',
    issuedOn,
  }));
}
