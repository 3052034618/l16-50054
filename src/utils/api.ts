import type { User, LoginRequest, LoginResponse } from '../../shared/types.js';

const API_BASE = '/api';

function getToken(): string {
  return localStorage.getItem('auth_token') || '';
}

function authHeaders(): Record<string, string> {
  const t = getToken();
  return t ? { Authorization: `Bearer ${t}` } : {};
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = path.startsWith('http') ? path : API_BASE + path;
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(options.headers || {}),
    },
    ...options,
  });
  const text = await res.text();
  let data: any;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }
  if (!res.ok) {
    const err = new Error(data.error || data.message || `HTTP ${res.status}`);
    (err as any).status = res.status;
    (err as any).data = data;
    throw err;
  }
  return data as T;
}

export const api = {
  // Auth
  login: (body: LoginRequest) =>
    request<LoginResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request<any>('/auth/logout', { method: 'POST' }),
  me: () => request<User>('/auth/me'),
  getReviewers: () => request<User[]>('/auth/reviewers'),

  // Content
  submitContent: (body: any) => request<any>('/content/submit', { method: 'POST', body: JSON.stringify(body) }),
  getSources: () => request<string[]>('/content/sources'),
  seedData: (count = 30) => request<{ created: number }>(`/content/seed?count=${count}`),
  getContent: (id: string) => request<any>(`/content/${id}`),

  // Review
  getQueue: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any>(`/review/queue${q ? '?' + q : ''}`);
  },
  claimTask: (id: string) => request<any>(`/review/${id}/claim`, { method: 'POST' }),
  releaseTask: (id: string) => request<any>(`/review/${id}/release`, { method: 'POST' }),
  reviewTask: (id: string, body: any) =>
    request<any>(`/review/${id}`, { method: 'POST', body: JSON.stringify(body) }),
  batchReview: (body: any) =>
    request<any>(`/review/batch`, { method: 'POST', body: JSON.stringify(body) }),
  getRecords: (params: Record<string, any> = {}) => {
    const q = new URLSearchParams(params as any).toString();
    return request<any>(`/review/records${q ? '?' + q : ''}`);
  },

  // Stats
  statsOverview: () => request<any>('/stats/overview'),
  statsTrend: (days = 7) => request<any>(`/stats/trend?days=${days}`),
  statsViolationTypes: () => request<any>('/stats/violation-types'),
  statsReviewers: () => request<any>('/stats/reviewers'),

  // Config
  getViolationTypes: () => request<any[]>('/config/violation-types'),
  getWebhookConfig: () => request<any>('/config/webhook'),
  saveWebhookConfig: (body: any) =>
    request<any>('/config/webhook', { method: 'POST', body: JSON.stringify(body) }),
  testWebhook: (body: any) =>
    request<any>('/config/webhook/test', { method: 'POST', body: JSON.stringify(body) }),
  getWebhookLogs: (page = 1, pageSize = 50) =>
    request<any>(`/config/webhook/logs?page=${page}&pageSize=${pageSize}`),
  retryWebhook: (logId: string) =>
    request<any>(`/config/webhook/retry/${logId}`, { method: 'POST' }),
};

export default api;
