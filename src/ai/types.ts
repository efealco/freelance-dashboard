import type { Invoice, Project } from '@/features/dashboard/types';
import type { Proposal } from './schemas';

export type AiMode = 'demo' | 'live';

export type AiFeature = 'proposal' | 'reminder' | 'portal';

/** Token counts for one call. `simulated` is true for demo-mode estimates. */
export type AiUsage = {
  inputTokens: number;
  outputTokens: number;
  simulated: boolean;
};

export type AiResult<T> = {
  value: T;
  usage: AiUsage;
  model: string;
};

export type StreamOptions = {
  signal?: AbortSignal;
  /** Called with each text fragment as it arrives. */
  onText?: (delta: string) => void;
};

export type ProposalRequest = {
  brief: string;
  clientName: string;
};

export type ReminderTone = 'friendly' | 'professional' | 'firm';

export type ReminderRequest = {
  freelancerName: string;
  clientName: string;
  projectName: string;
  invoiceId: string;
  amount: number;
  issuedOn: string;
  daysOverdue: number;
  tone: ReminderTone;
};

export type PortalScope = {
  role: string;
  /** The client organisation the signed-in account belongs to. */
  clientName: string;
};

/** The subset of mock data the portal may read. The full list is passed in; tools filter it. */
export type PortalData = {
  projects: Project[];
  invoices: Invoice[];
};

export type PortalTurn = { role: 'user' | 'assistant'; text: string };

export type PortalRequest = {
  messages: PortalTurn[];
  scope: PortalScope;
  data: PortalData;
};

export type ToolTrace = {
  name: string;
  input: unknown;
  ok: boolean;
  summary: string;
};

export type PortalAnswer = {
  text: string;
  toolCalls: ToolTrace[];
};

/**
 * The seam between the UI and the model. Components only see this interface,
 * so a server route handler can replace the browser providers later: implement
 * the same methods with fetch() to your own endpoint and keep the API key on
 * the server. See README "AI architecture".
 */
export interface AiProvider {
  readonly mode: AiMode;
  generateProposal(request: ProposalRequest, options?: StreamOptions): Promise<AiResult<Proposal>>;
  draftReminder(request: ReminderRequest, options?: StreamOptions): Promise<AiResult<string>>;
  answerPortal(request: PortalRequest, options?: StreamOptions): Promise<AiResult<PortalAnswer>>;
}
