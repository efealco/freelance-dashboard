import { z } from 'zod';
import type { PortalData, PortalScope } from './types';

/**
 * Read-only tools for the client portal assistant.
 *
 * Authorization lives here, in code, and never in the prompt:
 *  - Only the "client" role may run any tool.
 *  - Results are limited to projects whose client matches the signed-in
 *    account's organisation. Model-supplied input cannot widen that scope:
 *    the schemas are strict and have no client or project-owner field.
 *  - Draft invoices are never returned to a client.
 *  - An invoice that belongs to another client returns the same "not found"
 *    answer as a missing id, so ids cannot be probed.
 *
 * There are no write tools. A real backend should apply the same rules from
 * the authenticated session, not from a client-side name match.
 */

export const portalToolInputSchemas = {
  get_projects: z
    .object({ status: z.enum(['lead', 'active', 'completed', 'any']) })
    .strict(),
  get_invoices: z
    .object({ status: z.enum(['unpaid', 'paid', 'any']) })
    .strict(),
  get_invoice: z.object({ invoiceId: z.string().min(1).max(40) }).strict(),
} as const;

/** Tool definitions in the shape the Messages API expects. Shared by the live provider. */
export const PORTAL_TOOLS = [
  {
    name: 'get_projects',
    description: "List the client's projects with status, budget and due date. Read-only.",
    strict: true,
    input_schema: {
      type: 'object' as const,
      properties: {
        status: { type: 'string', enum: ['lead', 'active', 'completed', 'any'], description: 'Filter by status, or any.' },
      },
      required: ['status'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_invoices',
    description: "List the client's invoices. Read-only.",
    strict: true,
    input_schema: {
      type: 'object' as const,
      properties: {
        status: { type: 'string', enum: ['unpaid', 'paid', 'any'], description: 'Filter by payment status, or any.' },
      },
      required: ['status'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_invoice',
    description: "Get one of the client's invoices by id, such as i2. Read-only.",
    strict: true,
    input_schema: {
      type: 'object' as const,
      properties: { invoiceId: { type: 'string', description: 'Invoice id.' } },
      required: ['invoiceId'],
      additionalProperties: false,
    },
  },
];

export type PortalToolName = keyof typeof portalToolInputSchemas;

export type PortalToolOutcome = {
  ok: boolean;
  /** JSON-serialisable result returned to the model, or an error message. */
  content: unknown;
  summary: string;
};

const fail = (message: string): PortalToolOutcome => ({ ok: false, content: { error: message }, summary: message });

export function isPortalTool(name: string): name is PortalToolName {
  return Object.prototype.hasOwnProperty.call(portalToolInputSchemas, name);
}

export function executePortalTool(
  name: string,
  rawInput: unknown,
  scope: PortalScope,
  data: PortalData,
): PortalToolOutcome {
  if (scope.role !== 'client') {
    return fail('The portal assistant is available to client accounts only.');
  }
  if (!isPortalTool(name)) {
    return fail(`Unknown tool "${name}".`);
  }
  const parsed = portalToolInputSchemas[name].safeParse(rawInput);
  if (!parsed.success) {
    return fail(`Invalid input for ${name}.`);
  }

  const myProjects = data.projects.filter((project) => project.client === scope.clientName);
  const myProjectIds = new Set(myProjects.map((project) => project.id));
  const myInvoices = data.invoices.filter(
    (invoice) => myProjectIds.has(invoice.projectId) && invoice.status !== 'draft',
  );

  switch (name) {
    case 'get_projects': {
      const { status } = parsed.data as { status: string };
      const rows = myProjects.filter((project) => status === 'any' || project.status === status);
      return { ok: true, content: { projects: rows }, summary: `${rows.length} project(s)` };
    }
    case 'get_invoices': {
      const { status } = parsed.data as { status: string };
      const rows = myInvoices.filter((invoice) => status === 'any' || invoice.status === status);
      return { ok: true, content: { invoices: rows }, summary: `${rows.length} invoice(s)` };
    }
    case 'get_invoice': {
      const { invoiceId } = parsed.data as { invoiceId: string };
      const invoice = myInvoices.find((candidate) => candidate.id === invoiceId);
      if (!invoice) return fail(`Invoice ${invoiceId} was not found for this client.`);
      return { ok: true, content: { invoice }, summary: `invoice ${invoice.id}` };
    }
  }
}
