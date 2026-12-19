import { z } from 'zod';

/**
 * Input rules shared by the forms and the mock API, so the browser and the
 * "server" always agree on what a valid project or invoice is.
 */

export const PROJECT_STATUSES = ['lead', 'active', 'completed'] as const;

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date.');

export const projectInputSchema = z.object({
  name: z.string().trim().min(1, 'Enter a project name.').max(120, 'Keep the name under 120 characters.'),
  client: z.string().trim().min(1, 'Enter a client name.').max(120, 'Keep the client name under 120 characters.'),
  budget: z.number('Enter a budget.').nonnegative('Budget cannot be negative.'),
  dueDate: isoDateSchema,
  status: z.enum(PROJECT_STATUSES, 'Choose a status.'),
});

export const invoiceInputSchema = z.object({
  projectId: z.string().min(1, 'Choose a project.'),
  amount: z.number('Enter an amount.').positive('Amount must be above zero.'),
  status: z.enum(['draft', 'unpaid'], 'Invoices can be created as draft or unpaid.'),
  issuedOn: isoDateSchema,
});

/** First human-readable problem in a failed zod parse. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Check the highlighted fields.';
}
