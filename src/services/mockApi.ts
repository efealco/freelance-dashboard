import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import type { Role } from '@/features/auth/mockUsers';
import type {
  Invoice,
  Project,
  ProjectInput,
  ProjectStatus,
} from '@/features/dashboard/types';

/**
 * In-browser stand-in for a REST backend.
 *
 * Requests go through a real Axios instance, but a custom adapter answers
 * them from data kept in localStorage. This lets the app ship as a static
 * site. To connect a real server, set `baseURL` and remove the adapter.
 *
 * Role checks happen here too: the caller sends its role in ROLE_HEADER and
 * write endpoints reject roles that are not allowed to perform them.
 */

export const ROLE_HEADER = 'X-User-Role';

const STORAGE_KEY = 'freelance-dashboard:data:v1';
const LATENCY_MS = process.env.NODE_ENV === 'test' ? 0 : 300;
const PROJECT_STATUSES: readonly ProjectStatus[] = ['lead', 'active', 'completed'];

type Store = { projects: Project[]; invoices: Invoice[] };

const SEED: Store = {
  projects: [
    {
      id: 'p1',
      name: 'Marketing site redesign',
      client: 'Northwind Studio',
      status: 'active',
      budget: 4800,
      dueDate: '2027-01-30',
    },
    {
      id: 'p2',
      name: 'Mobile app MVP',
      client: 'Lumen Health',
      status: 'lead',
      budget: 12000,
      dueDate: '2027-03-15',
    },
    {
      id: 'p3',
      name: 'Analytics dashboard',
      client: 'Parcel Labs',
      status: 'completed',
      budget: 3200,
      dueDate: '2026-11-20',
    },
  ],
  invoices: [
    { id: 'i1', projectId: 'p1', amount: 1600, status: 'paid', issuedOn: '2026-12-01' },
    { id: 'i2', projectId: 'p1', amount: 1600, status: 'unpaid', issuedOn: '2026-12-15' },
    { id: 'i3', projectId: 'p3', amount: 3200, status: 'unpaid', issuedOn: '2026-11-21' },
  ],
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function readStore(): Store {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) return JSON.parse(raw) as Store;
    } catch {
      // Storage is unavailable or holds corrupt data: fall back to seed data.
    }
  }
  return clone(SEED);
}

function persist(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage is full or blocked: the in-memory store still works.
  }
}

let store: Store = readStore();

/** Restores the seed data. Intended for tests and a "reset demo" action. */
export function resetMockData(): void {
  store = clone(SEED);
  persist();
}

class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

function assertRole(role: string, required: Role): void {
  if (role !== required) {
    throw new ApiError(403, `This action requires the ${required} role.`);
  }
}

function parseProjectInput(body: unknown): ProjectInput {
  const input = (body ?? {}) as Record<string, unknown>;
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const client = typeof input.client === 'string' ? input.client.trim() : '';
  const budget = typeof input.budget === 'number' ? input.budget : Number.NaN;
  const dueDate = typeof input.dueDate === 'string' ? input.dueDate : '';
  const status = input.status as ProjectStatus;

  const valid =
    name.length > 0 &&
    client.length > 0 &&
    Number.isFinite(budget) &&
    budget >= 0 &&
    PROJECT_STATUSES.includes(status) &&
    /^\d{4}-\d{2}-\d{2}$/.test(dueDate);

  if (!valid) {
    throw new ApiError(422, 'Invalid project: check name, client, budget, status and due date.');
  }
  return { name, client, budget, status, dueDate };
}

function findProject(id: string): Project {
  const project = store.projects.find((candidate) => candidate.id === id);
  if (!project) throw new ApiError(404, `Project ${id} not found.`);
  return project;
}

function findInvoice(id: string): Invoice {
  const invoice = store.invoices.find((candidate) => candidate.id === id);
  if (!invoice) throw new ApiError(404, `Invoice ${id} not found.`);
  return invoice;
}

function route(
  method: string,
  path: string,
  role: string,
  body: unknown,
): { status: number; data: unknown } {
  const projectMatch = /^\/projects\/([^/]+)$/.exec(path);
  const payMatch = /^\/invoices\/([^/]+)\/pay$/.exec(path);

  if (method === 'GET' && path === '/projects') {
    return { status: 200, data: store.projects };
  }
  if (method === 'GET' && path === '/invoices') {
    return { status: 200, data: store.invoices };
  }
  if (method === 'POST' && path === '/projects') {
    assertRole(role, 'freelancer');
    const project: Project = { id: `p${Date.now()}`, ...parseProjectInput(body) };
    store.projects.push(project);
    persist();
    return { status: 201, data: project };
  }
  if (method === 'PATCH' && projectMatch) {
    assertRole(role, 'freelancer');
    const project = findProject(projectMatch[1]);
    const updated: Project = {
      ...parseProjectInput({ ...project, ...(body as object) }),
      id: project.id,
    };
    store.projects = store.projects.map((candidate) =>
      candidate.id === project.id ? updated : candidate,
    );
    persist();
    return { status: 200, data: updated };
  }
  if (method === 'DELETE' && projectMatch) {
    assertRole(role, 'freelancer');
    const project = findProject(projectMatch[1]);
    store.projects = store.projects.filter((candidate) => candidate.id !== project.id);
    store.invoices = store.invoices.filter((invoice) => invoice.projectId !== project.id);
    persist();
    return { status: 204, data: null };
  }
  if (method === 'POST' && payMatch) {
    assertRole(role, 'client');
    const invoice = findInvoice(payMatch[1]);
    if (invoice.status === 'paid') {
      throw new ApiError(409, 'Invoice is already paid.');
    }
    invoice.status = 'paid';
    persist();
    return { status: 200, data: invoice };
  }
  throw new ApiError(404, `No mock route for ${method} ${path}.`);
}

async function mockAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  await new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

  const method = (config.method ?? 'get').toUpperCase();
  const path = config.url ?? '';
  const role = String(config.headers.get(ROLE_HEADER) ?? '');
  const body =
    typeof config.data === 'string' && config.data ? (JSON.parse(config.data) as unknown) : undefined;

  try {
    const { status, data } = route(method, path, role, body);
    return {
      data: clone(data),
      status,
      statusText: '',
      headers: new AxiosHeaders(),
      config,
    };
  } catch (error) {
    if (error instanceof ApiError) {
      throw new AxiosError(error.message, String(error.status), config, undefined, {
        data: { message: error.message },
        status: error.status,
        statusText: '',
        headers: new AxiosHeaders(),
        config,
      });
    }
    throw error;
  }
}

export const api = axios.create({ adapter: mockAdapter });

/** Sets the role sent with every request, or clears it on logout. */
export function setSessionRole(role: Role | null): void {
  api.defaults.headers.common[ROLE_HEADER] = role ?? '';
}

export const getProjects = () => api.get<Project[]>('/projects').then((res) => res.data);

export const createProject = (input: ProjectInput) =>
  api.post<Project>('/projects', input).then((res) => res.data);

export const updateProject = (id: string, input: ProjectInput) =>
  api.patch<Project>(`/projects/${id}`, input).then((res) => res.data);

export const deleteProject = (id: string) => api.delete(`/projects/${id}`).then(() => undefined);

export const getInvoices = () => api.get<Invoice[]>('/invoices').then((res) => res.data);

/** Mock payment: marks the invoice paid. No money moves and no card data is sent. */
export const payInvoice = (id: string) =>
  api.post<Invoice>(`/invoices/${id}/pay`).then((res) => res.data);
