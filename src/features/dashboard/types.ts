export type ProjectStatus = 'lead' | 'active' | 'completed';

export type Project = {
  id: string;
  name: string;
  client: string;
  status: ProjectStatus;
  /** Agreed budget in USD. */
  budget: number;
  /** ISO date (YYYY-MM-DD). */
  dueDate: string;
};

export type ProjectInput = Omit<Project, 'id'>;

/** Drafts are visible to the freelancer only and cannot be paid. */
export type InvoiceStatus = 'draft' | 'unpaid' | 'paid';

export type Invoice = {
  id: string;
  projectId: string;
  /** Amount in USD. */
  amount: number;
  status: InvoiceStatus;
  /** ISO date (YYYY-MM-DD). */
  issuedOn: string;
};

export type InvoiceInput = Omit<Invoice, 'id'>;
