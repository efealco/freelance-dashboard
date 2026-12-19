import { daysOverdue, daysSince, isOverdue, NET_TERMS_DAYS } from '../invoiceStatus';

const now = new Date('2026-12-19T23:30:00Z');

test('counts whole UTC calendar days', () => {
  expect(daysSince('2026-12-19', now)).toBe(0);
  expect(daysSince('2026-11-21', now)).toBe(28);
});

test('unpaid invoices are overdue after the net terms', () => {
  expect(NET_TERMS_DAYS).toBe(14);
  expect(isOverdue({ status: 'unpaid', issuedOn: '2026-11-21' }, now)).toBe(true);
  expect(daysOverdue({ status: 'unpaid', issuedOn: '2026-11-21' }, now)).toBe(14);
  expect(isOverdue({ status: 'unpaid', issuedOn: '2026-12-15' }, now)).toBe(false);
});

test('paid and draft invoices are never overdue', () => {
  expect(isOverdue({ status: 'paid', issuedOn: '2026-01-01' }, now)).toBe(false);
  expect(isOverdue({ status: 'draft', issuedOn: '2026-01-01' }, now)).toBe(false);
});
