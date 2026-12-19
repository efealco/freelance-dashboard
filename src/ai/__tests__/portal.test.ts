import { executePortalTool } from '../portal';
import { DEMO_DATA } from '@/test-utils/aiFixtures';

const client = { role: 'client', clientName: 'Northwind Studio' };
const freelancer = { role: 'freelancer', clientName: 'Northwind Studio' };

describe('portal tool authorization', () => {
  test('only the client role can run portal tools', () => {
    const outcome = executePortalTool('get_projects', { status: 'any' }, freelancer, DEMO_DATA);
    expect(outcome.ok).toBe(false);
    expect(outcome.content).toEqual({ error: 'The portal assistant is available to client accounts only.' });
  });

  test('projects are limited to the signed-in client organisation', () => {
    const outcome = executePortalTool('get_projects', { status: 'any' }, client, DEMO_DATA);
    const names = (outcome.content as { projects: { name: string }[] }).projects.map((p) => p.name);
    expect(names).toEqual(['Marketing site redesign', 'Analytics dashboard']);
    expect(names).not.toContain('Mobile app MVP');
  });

  test('invoices of other clients are not listed', () => {
    const outcome = executePortalTool('get_invoices', { status: 'any' }, client, DEMO_DATA);
    const ids = (outcome.content as { invoices: { id: string }[] }).invoices.map((i) => i.id);
    expect(ids).toEqual(['i1', 'i2', 'i3']);
  });

  test('draft invoices are never returned to a client', () => {
    const outcome = executePortalTool('get_invoices', { status: 'any' }, client, DEMO_DATA);
    const statuses = (outcome.content as { invoices: { status: string }[] }).invoices.map((i) => i.status);
    expect(statuses).not.toContain('draft');
  });

  test('get_invoice on another client invoice returns the same answer as a missing id', () => {
    const otherClient = executePortalTool('get_invoice', { invoiceId: 'i4' }, client, DEMO_DATA);
    const missing = executePortalTool('get_invoice', { invoiceId: 'i999' }, client, DEMO_DATA);
    expect(otherClient.ok).toBe(false);
    expect(missing.ok).toBe(false);
    expect(otherClient.content).toEqual({ error: 'Invoice i4 was not found for this client.' });
    expect(missing.content).toEqual({ error: 'Invoice i999 was not found for this client.' });
  });

  test('schemas reject extra fields such as a client override', () => {
    const outcome = executePortalTool(
      'get_invoices',
      { status: 'any', clientName: 'Lumen Health' },
      client,
      DEMO_DATA,
    );
    expect(outcome.ok).toBe(false);
  });

  test('unknown or write-like tools are rejected', () => {
    expect(executePortalTool('pay_invoice', { invoiceId: 'i2' }, client, DEMO_DATA).ok).toBe(false);
    expect(executePortalTool('delete_project', { id: 'p1' }, client, DEMO_DATA).ok).toBe(false);
  });

  test('invalid enum values are rejected', () => {
    expect(executePortalTool('get_invoices', { status: 'draft' }, client, DEMO_DATA).ok).toBe(false);
  });
});
