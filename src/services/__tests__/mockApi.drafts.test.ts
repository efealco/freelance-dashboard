import { createInvoice, getInvoices, issueInvoice, payInvoice, resetMockData, setSessionRole, createProject } from '../mockApi';

beforeEach(() => {
  window.localStorage.clear();
  resetMockData();
  setSessionRole(null);
});

const project = {
  name: 'Drafts',
  client: 'Northwind Studio',
  status: 'lead' as const,
  budget: 500,
  dueDate: '2027-02-01',
};

test('freelancer creates a draft invoice that clients cannot see or pay', async () => {
  setSessionRole('freelancer');
  const p = await createProject(project);
  const draft = await createInvoice({ projectId: p.id, amount: 500, status: 'draft', issuedOn: '2026-12-19' });
  expect(draft.status).toBe('draft');

  setSessionRole('client');
  expect((await getInvoices()).some((i) => i.id === draft.id)).toBe(false);
  await expect(payInvoice(draft.id)).rejects.toMatchObject({ response: { status: 409 } });
});

test('issuing a draft makes it payable, and only once', async () => {
  setSessionRole('freelancer');
  const p = await createProject(project);
  const draft = await createInvoice({ projectId: p.id, amount: 500, status: 'draft', issuedOn: '2026-12-19' });
  const issued = await issueInvoice(draft.id);
  expect(issued.status).toBe('unpaid');
  await expect(issueInvoice(draft.id)).rejects.toMatchObject({ response: { status: 409 } });

  setSessionRole('client');
  expect((await payInvoice(draft.id)).status).toBe('paid');
});

test('only freelancers can create or issue invoices', async () => {
  setSessionRole('client');
  await expect(createInvoice({ projectId: 'p1', amount: 1, status: 'draft', issuedOn: '2026-12-19' })).rejects.toMatchObject({
    response: { status: 403 },
  });
  await expect(issueInvoice('i4')).rejects.toMatchObject({ response: { status: 403 } });
});

test('invoices must reference an existing project and a positive amount', async () => {
  setSessionRole('freelancer');
  await expect(createInvoice({ projectId: 'nope', amount: 1, status: 'draft', issuedOn: '2026-12-19' })).rejects.toMatchObject({
    response: { status: 404 },
  });
  await expect(createInvoice({ projectId: 'p1', amount: 0, status: 'draft', issuedOn: '2026-12-19' })).rejects.toMatchObject({
    response: { status: 422 },
  });
});
