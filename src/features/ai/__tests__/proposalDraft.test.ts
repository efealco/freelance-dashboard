import type { Proposal } from '@/ai/schemas';
import {
  addDays,
  draftFromProposal,
  linesOf,
  proposalDraftSchema,
  toDraftInvoices,
  toProjectInput,
  totalsOf,
} from '../proposalDraft';

const proposal: Proposal = {
  summary: 'Website for a studio.',
  scope: ['Home page', 'Contact form'],
  milestones: [
    { title: 'Design', days: 5, price: 1500 },
    { title: 'Build', days: 10, price: 3000 },
  ],
  totalPrice: 4500,
  assumptions: ['Content by day 5'],
  risks: ['Scope creep'],
};

const today = new Date('2026-12-19T10:00:00Z');

test('totals come from the milestones, not the model totalPrice', () => {
  expect(totalsOf(proposal.milestones)).toEqual({ days: 15, price: 4500 });
  expect(totalsOf([{ days: Number.NaN, price: 100 }])).toEqual({ days: 0, price: 100 });
});

test('linesOf drops blank lines and trims', () => {
  expect(linesOf('  one \n\n two\n')).toEqual(['one', 'two']);
});

test('converts milestones into a lead project with budget and due date', () => {
  const draft = draftFromProposal(proposal, 'Studio site', 'Studio');
  const input = toProjectInput(draft, today);
  expect(input).toEqual({
    name: 'Studio site',
    client: 'Studio',
    budget: 4500,
    // 15 working days is about 21 calendar days.
    dueDate: addDays(today, 21),
    status: 'lead',
  });
  expect(input.dueDate).toBe('2027-01-09');
});

test('creates one draft invoice per milestone against the new project', () => {
  const draft = draftFromProposal(proposal, 'Studio site', 'Studio');
  const invoices = toDraftInvoices(draft, 'p42', today);
  expect(invoices).toEqual([
    { projectId: 'p42', amount: 1500, status: 'draft', issuedOn: '2026-12-19' },
    { projectId: 'p42', amount: 3000, status: 'draft', issuedOn: '2026-12-19' },
  ]);
});

test('validation requires a title, whole-day durations and non-negative prices', () => {
  const base = draftFromProposal(proposal, 'P', 'C');
  expect(proposalDraftSchema.safeParse({ ...base, milestones: [] }).success).toBe(false);
  expect(
    proposalDraftSchema.safeParse({ ...base, milestones: [{ title: 'X', days: 1.5, price: 1 }] }).success,
  ).toBe(false);
  expect(
    proposalDraftSchema.safeParse({ ...base, milestones: [{ title: 'X', days: 2, price: -1 }] }).success,
  ).toBe(false);
  expect(
    proposalDraftSchema.safeParse({ ...base, milestones: [{ title: '  ', days: 2, price: 1 }] }).success,
  ).toBe(false);
  expect(proposalDraftSchema.safeParse(base).success).toBe(true);
});
