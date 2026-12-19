import { formatUsd } from '@/features/dashboard/format';
import { estimateTokens } from '../cost';
import { AiError } from '../errors';
import { PROPOSAL_SYSTEM, portalSystem, proposalPrompt, REMINDER_SYSTEM, reminderPrompt } from '../prompts';
import { proposalSchema, type Proposal } from '../schemas';
import { executePortalTool } from '../portal';
import type {
  AiProvider,
  AiResult,
  AiUsage,
  PortalAnswer,
  PortalRequest,
  ProposalRequest,
  ReminderRequest,
  StreamOptions,
  ToolTrace,
} from '../types';

/*
 * Demo provider: deterministic answers with simulated streaming. It needs no
 * key and no network, so the static demo always works. Its portal assistant
 * runs the same executePortalTool() as live mode, so authorization is
 * exercised the same way. Usage is estimated from text length and flagged
 * as simulated in the UI.
 */

const DEMO_MODEL = 'demo (simulated)';
const CHUNK_DELAY_MS = process.env.NODE_ENV === 'test' ? 0 : 20;

const abortError = () => new AiError('aborted', 'The request was cancelled.');

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(abortError());
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

async function streamText(text: string, options: StreamOptions, chunkSize = 16): Promise<void> {
  for (let i = 0; i < text.length; i += chunkSize) {
    await sleep(CHUNK_DELAY_MS, options.signal);
    options.onText?.(text.slice(i, i + chunkSize));
  }
}

const simulatedUsage = (input: string, output: string): AiUsage => ({
  inputTokens: estimateTokens(input),
  outputTokens: estimateTokens(output),
  simulated: true,
});

// ---------------------------------------------------------------- proposals

type Kind = 'mobile' | 'commerce' | 'data' | 'web' | 'general';

const TEMPLATES: Record<
  Kind,
  { label: string; milestones: [string, number][]; scope: string[] }
> = {
  mobile: {
    label: 'mobile app',
    milestones: [
      ['Product discovery and user flows', 0.12],
      ['UI design and clickable prototype', 0.2],
      ['Core features build', 0.45],
      ['Beta testing and store release', 0.23],
    ],
    scope: [
      'iOS and Android build from one codebase',
      'Sign-up, sign-in and the core user flows from the brief',
      'Crash reporting and product analytics',
      'App store submission support',
    ],
  },
  commerce: {
    label: 'online store',
    milestones: [
      ['Catalogue and checkout discovery', 0.14],
      ['Storefront design', 0.24],
      ['Store build and payment integration', 0.42],
      ['Launch, QA and handover', 0.2],
    ],
    scope: [
      'Product catalogue with categories, search and filters',
      'Cart, checkout and order confirmation emails',
      'Payment provider integration in test mode, then live',
      'Admin guide and handover session',
    ],
  },
  data: {
    label: 'analytics dashboard',
    milestones: [
      ['Metrics definition and data review', 0.15],
      ['Data pipeline and models', 0.3],
      ['Dashboard views and filters', 0.35],
      ['Testing, training and handover', 0.2],
    ],
    scope: [
      'Agreed metrics with definitions and owners',
      'Read-only dashboards with date and segment filters',
      'Scheduled data refresh and freshness monitoring',
      'Written guide for the internal team',
    ],
  },
  web: {
    label: 'website',
    milestones: [
      ['Discovery and sitemap', 0.15],
      ['Design system and page designs', 0.25],
      ['Build and content integration', 0.4],
      ['QA, launch and handover', 0.2],
    ],
    scope: [
      'Responsive pages for the sections named in the brief',
      'Accessibility review against WCAG 2.2 AA',
      'Basic SEO setup and analytics',
      'Deployment to hosting and a handover document',
    ],
  },
  general: {
    label: 'software project',
    milestones: [
      ['Discovery and scope agreement', 0.15],
      ['Design and technical plan', 0.25],
      ['Build', 0.45],
      ['Testing, launch and handover', 0.15],
    ],
    scope: [
      'Deliverables described in the brief',
      'Weekly progress updates and a shared task board',
      'Testing before each milestone is accepted',
      'Handover notes and a short walkthrough',
    ],
  },
};

export function detectKind(brief: string): Kind {
  if (/mobile|\bios\b|android|\bapp\b/i.test(brief)) return 'mobile';
  if (/shop|store|checkout|e-?commerce|catalogue|catalog/i.test(brief)) return 'commerce';
  if (/dashboard|analytics|report|metric|data/i.test(brief)) return 'data';
  if (/website|web site|site|landing|marketing|blog/i.test(brief)) return 'web';
  return 'general';
}

/** Picks a budget from a "$4,000" style mention in the brief, or a default. */
export function budgetFromBrief(brief: string): number {
  const match = /\$\s?(\d[\d,]*)/.exec(brief);
  const parsed = match ? Number(match[1].replace(/,/g, '')) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed <= 0) return 6000;
  return Math.max(500, Math.round(parsed / 100) * 100);
}

export function buildProposal({ brief, clientName }: ProposalRequest): Proposal {
  const kind = detectKind(brief);
  const template = TEMPLATES[kind];
  const budget = budgetFromBrief(brief);
  const totalDays = Math.max(5, Math.round(budget / 200));
  const firstSentence = brief.trim().split(/(?<=[.!?])\s/)[0]?.slice(0, 140) ?? '';

  let spentPrice = 0;
  let spentDays = 0;
  const milestones = template.milestones.map(([title, weight], index) => {
    const isLast = index === template.milestones.length - 1;
    const days = isLast ? Math.max(1, totalDays - spentDays) : Math.max(1, Math.round(totalDays * weight));
    const price = isLast ? budget - spentPrice : Math.round((budget * weight) / 10) * 10;
    spentDays += days;
    spentPrice += price;
    return { title, days, price };
  });

  return proposalSchema.parse({
    summary: `A ${template.label} for ${clientName}, delivered in ${milestones.length} milestones over about ${totalDays} working days for ${formatUsd(budget)}. Based on the brief: "${firstSentence}"`,
    scope: template.scope,
    milestones,
    totalPrice: budget,
    assumptions: [
      'Client provides content, brand assets and feedback within five working days of each milestone',
      'Two rounds of revisions per milestone; further changes are quoted separately',
      'Hosting and third-party subscriptions are paid by the client at cost',
    ],
    risks: [
      'Scope may grow if requirements change after design sign-off',
      'Late content or feedback can move the launch date',
      'Third-party API limits or outages may slow delivery',
    ],
  });
}

// ----------------------------------------------------------------- reminders

const REMINDER_TEMPLATES: Record<ReminderRequest['tone'], (r: ReminderRequest) => { subject: string; body: string }> = {
  friendly: (r) => ({
    subject: `Quick reminder about invoice ${r.invoiceId}`,
    body: [
      `Hi ${r.clientName},`,
      '',
      `I hope your week is going well. A quick reminder that invoice ${r.invoiceId} for ${r.projectName} (${formatUsd(r.amount)}), issued on ${r.issuedOn}, is still open. It is now ${r.daysOverdue} days past due.`,
      '',
      'If it is already with your accounts team, please ignore this note. If anything is blocking payment, just reply and we will sort it out.',
      '',
      'Thanks so much,',
      r.freelancerName,
    ].join('\n'),
  }),
  professional: (r) => ({
    subject: `Payment reminder: invoice ${r.invoiceId}`,
    body: [
      `Hello ${r.clientName},`,
      '',
      `This is a reminder that invoice ${r.invoiceId} for ${r.projectName} (${formatUsd(r.amount)}), issued on ${r.issuedOn}, is ${r.daysOverdue} days overdue. Please arrange payment at your earliest convenience.`,
      '',
      'If there is an issue with the invoice, reply to this email and I will respond within one working day.',
      '',
      'Kind regards,',
      r.freelancerName,
    ].join('\n'),
  }),
  firm: (r) => ({
    subject: `Overdue invoice ${r.invoiceId}: action needed`,
    body: [
      `Hello ${r.clientName},`,
      '',
      `Invoice ${r.invoiceId} for ${r.projectName} (${formatUsd(r.amount)}), issued on ${r.issuedOn}, is now ${r.daysOverdue} days overdue.`,
      '',
      'Please confirm a payment date by return email so we can keep the project on schedule.',
      '',
      'Regards,',
      r.freelancerName,
    ].join('\n'),
  }),
};

export function buildReminder(request: ReminderRequest): string {
  const { subject, body } = REMINDER_TEMPLATES[request.tone](request);
  return `Subject: ${subject}\n\n${body}`;
}

// -------------------------------------------------------------------- portal

const lastUserText = (request: PortalRequest): string =>
  [...request.messages].reverse().find((turn) => turn.role === 'user')?.text ?? '';

type PlannedCall = { name: string; input: Record<string, string> };

/** Keyword routing that stands in for the model's tool choice in demo mode. */
export function planPortalQuestion(question: string): PlannedCall[] {
  const q = question.toLowerCase();
  const invoice = /\b(i\d+)\b/i.exec(question);
  if (invoice) return [{ name: 'get_invoice', input: { invoiceId: invoice[1].toLowerCase() } }];
  if (/invoice|bill|pay|owe|unpaid|outstanding|overdue|balance/.test(q)) {
    const status = /\ball\b/.test(q) ? 'any' : /\bpaid\b/.test(q) && !/unpaid/.test(q) ? 'paid' : 'unpaid';
    return [{ name: 'get_invoices', input: { status } }];
  }
  if (/project|deliver|status|due|budget|milestone|progress|work/.test(q)) {
    return [{ name: 'get_projects', input: { status: 'any' } }];
  }
  return [];
}

export function answerFromToolResults(
  calls: PlannedCall[],
  results: { ok: boolean; content: unknown }[],
): string {
  if (calls.length === 0) {
    return 'I can answer questions about your projects and invoices. Try "Which invoices are unpaid?" or "What is the status of my projects?"';
  }
  return calls
    .map((call, index) => {
      const result = results[index];
      const content = result.content as Record<string, unknown>;
      if (!result.ok) return String(content.error ?? 'I could not complete that lookup.');
      if (call.name === 'get_invoice') {
        const invoice = (content.invoice as { id: string; amount: number; status: string; issuedOn: string });
        return `Invoice ${invoice.id} is ${invoice.status}: ${formatUsd(invoice.amount)}, issued ${invoice.issuedOn}.`;
      }
      if (call.name === 'get_invoices') {
        const rows = content.invoices as { id: string; amount: number; issuedOn: string }[];
        const label = call.input.status === 'any' ? 'invoice' : `${call.input.status} invoice`;
        if (rows.length === 0) return `You have no ${label === 'invoice' ? 'invoices' : `${call.input.status} invoices`}.`;
        const total = rows.reduce((sum, row) => sum + row.amount, 0);
        const list = rows.map((row) => `${row.id} (${formatUsd(row.amount)}, issued ${row.issuedOn})`).join('; ');
        return `You have ${rows.length} ${label}${rows.length === 1 ? '' : 's'} totalling ${formatUsd(total)}: ${list}.`;
      }
      const projects = content.projects as { name: string; status: string; dueDate: string }[];
      if (projects.length === 0) return 'You have no projects on record.';
      const list = projects.map((p) => `${p.name} (${p.status}, due ${p.dueDate})`).join('; ');
      return `You have ${projects.length} project(s): ${list}.`;
    })
    .join(' ');
}

// ------------------------------------------------------------------ provider

export const demoProvider: AiProvider = {
  mode: 'demo',

  async generateProposal(request, options = {}) {
    const proposal = buildProposal(request);
    const json = JSON.stringify(proposal, null, 2);
    await streamText(json, options, 48);
    return {
      value: proposal,
      model: DEMO_MODEL,
      usage: simulatedUsage(PROPOSAL_SYSTEM + proposalPrompt(request), json),
    } satisfies AiResult<Proposal>;
  },

  async draftReminder(request, options = {}) {
    const text = buildReminder(request);
    await streamText(text, options, 12);
    return {
      value: text,
      model: DEMO_MODEL,
      usage: simulatedUsage(REMINDER_SYSTEM + reminderPrompt(request), text),
    } satisfies AiResult<string>;
  },

  async answerPortal(request, options = {}) {
    const question = lastUserText(request);
    const calls = planPortalQuestion(question);
    const toolCalls: ToolTrace[] = [];
    const results = calls.map((call) => {
      const outcome = executePortalTool(call.name, call.input, request.scope, request.data);
      toolCalls.push({ name: call.name, input: call.input, ok: outcome.ok, summary: outcome.summary });
      return outcome;
    });
    const text = answerFromToolResults(calls, results);
    await streamText(text, options, 10);
    const toolText = JSON.stringify(results.map((r) => r.content));
    return {
      value: { text, toolCalls } satisfies PortalAnswer,
      model: DEMO_MODEL,
      usage: simulatedUsage(portalSystem(request.scope) + question + toolText, text),
    } satisfies AiResult<PortalAnswer>;
  },
};
