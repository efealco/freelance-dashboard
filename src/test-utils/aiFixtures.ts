import type { PortalData } from '@/ai/types';

/** Mirrors the mock seed: two Northwind projects, one Lumen project. */
export const DEMO_DATA: PortalData = {
  projects: [
    { id: 'p1', name: 'Marketing site redesign', client: 'Northwind Studio', status: 'active', budget: 4800, dueDate: '2027-01-30' },
    { id: 'p2', name: 'Mobile app MVP', client: 'Lumen Health', status: 'lead', budget: 12000, dueDate: '2027-03-15' },
    { id: 'p3', name: 'Analytics dashboard', client: 'Northwind Studio', status: 'completed', budget: 3200, dueDate: '2026-11-20' },
  ],
  invoices: [
    { id: 'i1', projectId: 'p1', amount: 1600, status: 'paid', issuedOn: '2026-12-01' },
    { id: 'i2', projectId: 'p1', amount: 1600, status: 'unpaid', issuedOn: '2026-12-15' },
    { id: 'i3', projectId: 'p3', amount: 3200, status: 'unpaid', issuedOn: '2026-11-21' },
    { id: 'i4', projectId: 'p2', amount: 4000, status: 'draft', issuedOn: '2026-12-18' },
  ],
};
