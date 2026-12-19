import type { Invoice } from './types';

/** Payment terms used to decide whether an unpaid invoice is overdue. */
export const NET_TERMS_DAYS = 14;

const DAY_MS = 86_400_000;

/** Whole days between an ISO date and today, using UTC calendar days. */
export function daysSince(isoDate: string, now: Date): number {
  const [y, m, d] = isoDate.split('-').map(Number);
  const start = Date.UTC(y, m - 1, d);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((today - start) / DAY_MS);
}

export function daysOverdue(invoice: Pick<Invoice, 'status' | 'issuedOn'>, now: Date): number {
  if (invoice.status !== 'unpaid') return 0;
  return Math.max(0, daysSince(invoice.issuedOn, now) - NET_TERMS_DAYS);
}

export function isOverdue(invoice: Pick<Invoice, 'status' | 'issuedOn'>, now: Date): boolean {
  return daysOverdue(invoice, now) > 0;
}
