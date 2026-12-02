import type { Area, Schedule, Dashboard, User, Issue, IssueDetail, CreateIssueInput, UpdateIssueInput, CreateScheduleInput, ManagedUser, SaveUserInput, SaveAreaInput, Settings, QualityInput, QualityResult, AuditEntry } from '@jalrakshak/contracts';
import type { PageInfo, PageQuery, IssueListQuery } from '@jalrakshak/contracts';
type ListOptions = Partial<PageQuery>;

const base = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '');
let token = sessionStorage.getItem('jalrakshak-session');
export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export function setToken(value: string | null) {
  token = value;
  if (value) sessionStorage.setItem('jalrakshak-session', value);
  else sessionStorage.removeItem('jalrakshak-session');
}
export function hasSession() { return !!token; }
async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${base}/api/v1${path}`, { signal: AbortSignal.timeout(75000), ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers } });
  } catch { throw new ApiError(0, 'Unable to reach the server. Check your connection and try again.'); }
  if (response.status === 204) return undefined as T;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('session-expired'));
    throw new ApiError(response.status, data?.error?.message ?? 'The server is unavailable. Please try again shortly.');
  }
  if (!data) throw new ApiError(502, 'The server returned an unexpected response. Please try again.');
  return data as T;
}
const query = (values: Record<string, string | number | undefined>) => {
  const params = new URLSearchParams(Object.entries(values).filter(([, value]) => value !== undefined && value !== '').map(([key, value]) => [key, String(value)]));
  return params.size ? `?${params}` : '';
};
export const api = {
  health: () => request<{ status: string }>('/health'),
  areas: () => request<{ areas: Area[] }>('/areas'),
  dashboard: (areaId?: string) => request<Dashboard>(`/dashboard${query({ areaId })}`),
  schedules: (areaId?: string, options: ListOptions & { upcoming?: number } = {}, areaIds?: string[]) => request<{ schedules: Schedule[]; pagination: PageInfo }>(`/schedules${query({ areaId, ...options, areaIds: areaIds?.join(',') || (areaIds ? '__none__' : undefined) })}`),
  login: (email: string, password: string) => request<{ token: string; user: User }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  register: (input: { name: string; email: string; password: string }) => request('/auth/register', { method: 'POST', body: JSON.stringify(input) }),
  community: () => request<Settings>('/community'),
  me: () => request<{ user: User }>('/auth/me'),
  logout: () => request<void>('/auth/logout', { method: 'POST' }),
  issues: (areaId?: string, status?: string, options: Partial<IssueListQuery> = {}) => request<{ issues: Issue[]; pagination: PageInfo }>(`/issues${query({ areaId, status, ...options })}`),
  detail: (id: string) => request<IssueDetail>(`/issues/${encodeURIComponent(id)}`),
  createIssue: (input: CreateIssueInput) => request<{ id: string; reference: string }>('/issues', { method: 'POST', body: JSON.stringify(input) }),
  updateIssue: (id: string, input: UpdateIssueInput) => request('/issues/' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify(input) }),
  publishSchedule: (input: CreateScheduleInput) => request('/schedules', { method: 'POST', body: JSON.stringify(input) }),
  updateSchedule: (id: string, input: CreateScheduleInput) => request(`/schedules/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(input) }),
  deleteSchedule: (id: string) => request(`/schedules/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  operators: (areaId: string) => request<{ operators: { id: string; name: string }[] }>(`/areas/${encodeURIComponent(areaId)}/operators`),
  users: (options: ListOptions = {}, role?: string) => request<{ users: ManagedUser[]; pagination: PageInfo }>(`/admin/users${query({ ...options, role })}`),
  user: (id: string) => request<{ user: ManagedUser }>(`/admin/users/${encodeURIComponent(id)}`),
  saveUser: (input: SaveUserInput, id?: string) => request<{ id: string }>(`/admin/users${id ? '/' + encodeURIComponent(id) : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }),
  saveArea: (input: SaveAreaInput, id?: string) => request(`/admin/areas${id ? '/' + encodeURIComponent(id) : ''}`, { method: id ? 'PATCH' : 'POST', body: JSON.stringify(input) }),
  saveSettings: (input: Settings) => request('/admin/settings', { method: 'PATCH', body: JSON.stringify(input) }),
  quality: (options: ListOptions = {}) => request<{ results: QualityResult[]; pagination: PageInfo }>(`/admin/quality${query(options)}`),
  createQuality: (input: QualityInput) => request('/admin/quality', { method: 'POST', body: JSON.stringify(input) }),
  confirmQuality: (id: string) => request(`/admin/quality/${encodeURIComponent(id)}/confirm`, { method: 'POST' }),
  audit: (options: ListOptions = {}) => request<{ entries: AuditEntry[]; pagination: PageInfo }>(`/admin/audit${query(options)}`),
};
