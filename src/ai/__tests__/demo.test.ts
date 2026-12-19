import { demoProvider, budgetFromBrief, buildProposal, detectKind, planPortalQuestion } from '../providers/demo';
import { proposalSchema } from '../schemas';
import { DEMO_DATA } from '@/test-utils/aiFixtures';

const brief = 'We need a mobile app for booking classes. Budget $9,000 and launch in spring.';

describe('demo proposal', () => {
  test('is deterministic for the same brief', () => {
    const a = buildProposal({ brief, clientName: 'Acme' });
    const b = buildProposal({ brief, clientName: 'Acme' });
    expect(a).toEqual(b);
  });

  test('matches the proposal schema and sums milestones to the budget', () => {
    const proposal = buildProposal({ brief, clientName: 'Acme' });
    expect(proposalSchema.safeParse(proposal).success).toBe(true);
    expect(proposal.milestones.reduce((sum, m) => sum + m.price, 0)).toBe(9000);
    expect(proposal.totalPrice).toBe(9000);
    expect(proposal.milestones.every((m) => m.days >= 1 && Number.isInteger(m.days))).toBe(true);
  });

  test('picks the project kind and budget from the brief', () => {
    expect(detectKind(brief)).toBe('mobile');
    expect(detectKind('A shop with checkout')).toBe('commerce');
    expect(budgetFromBrief(brief)).toBe(9000);
    expect(budgetFromBrief('no price here')).toBe(6000);
  });

  test('streams the JSON and returns the parsed proposal with simulated usage', async () => {
    const chunks: string[] = [];
    const result = await demoProvider.generateProposal(
      { brief, clientName: 'Acme' },
      { onText: (delta) => chunks.push(delta) },
    );
    expect(JSON.parse(chunks.join(''))).toEqual(result.value);
    expect(result.usage.simulated).toBe(true);
    expect(result.usage.outputTokens).toBeGreaterThan(0);
  });

  test('can be cancelled', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      demoProvider.generateProposal({ brief, clientName: 'Acme' }, { signal: controller.signal }),
    ).rejects.toMatchObject({ kind: 'aborted' });
  });
});

describe('demo reminder', () => {
  test('names the invoice, amount and days overdue, and signs off with the freelancer', async () => {
    const result = await demoProvider.draftReminder({
      freelancerName: 'Ada Freelancer',
      clientName: 'Northwind Studio',
      projectName: 'Analytics dashboard',
      invoiceId: 'i3',
      amount: 3200,
      issuedOn: '2026-11-21',
      daysOverdue: 14,
      tone: 'firm',
    });
    expect(result.value.startsWith('Subject: ')).toBe(true);
    expect(result.value).toContain('invoice i3');
    expect(result.value).toContain('$3,200');
    expect(result.value).toContain('14 days overdue');
    expect(result.value.trimEnd().endsWith('Ada Freelancer')).toBe(true);
  });
});

describe('demo portal assistant', () => {
  const scope = { role: 'client', clientName: 'Northwind Studio' };

  test('routes unpaid-invoice questions to get_invoices with the right filter', () => {
    expect(planPortalQuestion('Which invoices are unpaid?')).toEqual([
      { name: 'get_invoices', input: { status: 'unpaid' } },
    ]);
    expect(planPortalQuestion('show all invoices')).toEqual([{ name: 'get_invoices', input: { status: 'any' } }]);
  });

  test('routes an invoice id to get_invoice', () => {
    expect(planPortalQuestion('Show invoice I3 please')).toEqual([
      { name: 'get_invoice', input: { invoiceId: 'i3' } },
    ]);
  });

  test('answers from scoped data and records the tool call', async () => {
    const result = await demoProvider.answerPortal({
      messages: [{ role: 'user', text: 'Which invoices are unpaid?' }],
      scope,
      data: DEMO_DATA,
    });
    expect(result.value.toolCalls).toEqual([
      expect.objectContaining({ name: 'get_invoices', ok: true, summary: '2 invoice(s)' }),
    ]);
    expect(result.value.text).toContain('i2');
    expect(result.value.text).toContain('i3');
    expect(result.value.text).toContain('$4,800');
  });

  test('does not reveal another client invoice', async () => {
    const result = await demoProvider.answerPortal({
      messages: [{ role: 'user', text: 'Show invoice i4' }],
      scope,
      data: DEMO_DATA,
    });
    expect(result.value.toolCalls[0]).toMatchObject({ name: 'get_invoice', ok: false });
    expect(result.value.text).not.toContain('4,000');
  });

  test('says what it can do when no tool applies', async () => {
    const result = await demoProvider.answerPortal({
      messages: [{ role: 'user', text: 'hello there' }],
      scope,
      data: DEMO_DATA,
    });
    expect(result.value.toolCalls).toEqual([]);
    expect(result.value.text).toContain('I can answer questions');
  });
});
