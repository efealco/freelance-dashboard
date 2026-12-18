import { api, createProject, getInvoices, getProjects, payInvoice, resetMockData, setSessionRole, updateProject, deleteProject } from '../mockApi';

const newProject = {
  name: 'Test project',
  client: 'Test client',
  budget: 1000,
  status: 'lead' as const,
  dueDate: '2027-02-01',
};

beforeEach(() => {
  window.localStorage.clear();
  resetMockData();
  setSessionRole(null);
});

test('lists seeded projects and invoices', async () => {
  expect((await getProjects()).length).toBeGreaterThan(0);
  expect((await getInvoices()).length).toBeGreaterThan(0);
});

test('freelancer can create, update and delete a project', async () => {
  setSessionRole('freelancer');
  const created = await createProject(newProject);
  expect(created.name).toBe('Test project');

  const updated = await updateProject(created.id, { ...newProject, budget: 2000 });
  expect(updated.budget).toBe(2000);

  await deleteProject(created.id);
  expect((await getProjects()).some((project) => project.id === created.id)).toBe(false);
});

test('client cannot create projects', async () => {
  setSessionRole('client');
  await expect(createProject(newProject)).rejects.toMatchObject({ response: { status: 403 } });
});

test('rejects invalid project input with 422', async () => {
  setSessionRole('freelancer');
  await expect(createProject({ ...newProject, budget: -5 })).rejects.toMatchObject({
    response: { status: 422 },
  });
});

test('client can pay an unpaid invoice once', async () => {
  setSessionRole('client');
  const unpaid = (await getInvoices()).find((invoice) => invoice.status === 'unpaid');
  if (!unpaid) throw new Error('seed data has no unpaid invoice');

  const paid = await payInvoice(unpaid.id);
  expect(paid.status).toBe('paid');
  await expect(payInvoice(unpaid.id)).rejects.toMatchObject({ response: { status: 409 } });
});

test('freelancer cannot pay invoices', async () => {
  setSessionRole('freelancer');
  const [invoice] = await getInvoices();
  await expect(payInvoice(invoice.id)).rejects.toMatchObject({ response: { status: 403 } });
});

test('requests without a role are rejected for writes', async () => {
  await expect(api.post('/projects', newProject)).rejects.toMatchObject({ response: { status: 403 } });
});
