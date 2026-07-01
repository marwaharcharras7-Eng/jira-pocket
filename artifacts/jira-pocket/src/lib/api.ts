const BASE = (import.meta.env.VITE_API_URL ? import.meta.env.VITE_API_URL.replace(/\/$/, "") + "/api" : "/api");

let _getToken: (() => Promise<string | null>) | null = null;

export function setTokenProvider(fn: () => Promise<string | null>) {
  _getToken = fn;
}

async function req<T>(path: string, opts?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json", ...(opts?.headers as Record<string, string> ?? {}) };
  if (_getToken) {
    const token = await _getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  const r = await fetch(`${BASE}${path}`, { ...opts, headers });
  if (!r.ok) { const e = await r.json().catch(() => ({ error: r.statusText })); throw new Error(e.error ?? r.statusText); }
  return r.json();
}

export const api = {
  getProfile: (hint?: { email?: string; displayName?: string; avatarUrl?: string }) => {
    const params = new URLSearchParams();
    if (hint?.email) params.set("email", hint.email);
    if (hint?.displayName) params.set("displayName", hint.displayName);
    if (hint?.avatarUrl) params.set("avatarUrl", hint.avatarUrl);
    const qs = params.toString() ? `?${params.toString()}` : "";
    return req<any>(`/auth/profile${qs}`);
  },
  updateProfile: (data: any) => req<any>("/auth/profile", { method: "PATCH", body: JSON.stringify(data) }),
  setRole: (role: string) => req<any>("/auth/role", { method: "POST", body: JSON.stringify({ role }) }),
  getIssues: () => req<any>("/jira/issues"),
  getDashboard: () => req<any>("/jira/dashboard"),
  getDuplicates: () => req<any>("/jira/duplicates"),
  getRecurring: () => req<any>("/jira/recurring"),
  getProblemTickets: () => req<any>("/jira/problem-tickets"),
  getSuggestions: () => req<any>("/jira/suggestions"),
  rewriteTicket: (data: any) => req<any>("/jira/rewrite", { method: "POST", body: JSON.stringify(data) }),
  classifyTicket: (data: any) => req<any>("/jira/classify", { method: "POST", body: JSON.stringify(data) }),
  explainBlocker: (data: any) => req<any>("/jira/explain-blocker", { method: "POST", body: JSON.stringify(data) }),
  askBacklog: (question: string) => req<any>("/jira/chat", { method: "POST", body: JSON.stringify({ question }) }),
  approveAndPush: (data: any) => req<any>("/jira/approve", { method: "POST", body: JSON.stringify(data) }),
  approveSuggestion: (data: any) => req<any>("/jira/approve-suggestion", { method: "POST", body: JSON.stringify(data) }),
  getIssueDetail: (key: string) => req<any>(`/jira/issue/${key}`),
  getNotifications: () => req<any[]>("/notifications"),
  syncNotifications: () => req<any>("/notifications/sync", { method: "POST" }),
  markAllRead: () => req<any>("/notifications/mark-all-read", { method: "POST" }),
  markRead: (id: string) => req<any>(`/notifications/${id}/read`, { method: "POST" }),
  listPreventivePlans: () => req<any[]>("/preventive"),
  createPreventivePlan: (data: any) => req<any>("/preventive", { method: "POST", body: JSON.stringify(data) }),
  deletePreventivePlan: (id: string) => req<any>(`/preventive/${id}`, { method: "DELETE" }),
  togglePreventivePlan: (id: string, active: boolean) => req<any>(`/preventive/${id}/toggle`, { method: "POST", body: JSON.stringify({ active }) }),
  runPreventivePlansNow: () => req<any>("/preventive/run-now", { method: "POST" }),
};
