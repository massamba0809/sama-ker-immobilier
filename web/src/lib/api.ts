// Client HTTP unique : gestion centralisée des erreurs, jeton facultatif, typage des réponses.
import type {
  Agency,
  ApprovalHistoryItem,
  ApprovalItem,
  CalendarResponse,
  Dashboard,
  EmailFolder,
  EmailListResponse,
  EmailThread,
  FolderCounts,
  Health,
  Integrations,
  Job,
  Me,
  PropertiesResponse,
  Property,
  RunDetail,
  RunSummary,
} from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly source?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
  get isNetwork() {
    return this.status === 0;
  }
  get isUnavailable() {
    return this.status === 503;
  }
  get isConflict() {
    return this.status === 409;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
}

const TOKEN_KEY = "sama-ker.api-token";

export const apiToken = {
  get(): string {
    try {
      return sessionStorage.getItem(TOKEN_KEY) ?? "";
    } catch {
      return "";
    }
  },
  set(value: string) {
    try {
      if (value) sessionStorage.setItem(TOKEN_KEY, value);
      else sessionStorage.removeItem(TOKEN_KEY);
    } catch {
      /* stockage indisponible : le jeton reste en mémoire de la requête uniquement */
    }
  },
};

function detailOf(body: unknown, fallback: string): string {
  if (body && typeof body === "object" && "detail" in body) {
    const d = (body as { detail: unknown }).detail;
    if (typeof d === "string") return d;
    if (Array.isArray(d)) return d.map((x) => (x && typeof x === "object" && "msg" in x ? String(x.msg) : String(x))).join(" · ");
  }
  return fallback;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  if (init?.body) headers.set("Content-Type", "application/json");
  const token = apiToken.get();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError("API de supervision injoignable. Lancez « python -m api » dans agent/.", 0);
  }
  let body: unknown = null;
  const text = await res.text();
  if (text) {
    try {
      body = JSON.parse(text);
    } catch {
      body = text;
    }
  }
  if (!res.ok) {
    const source = body && typeof body === "object" && "source" in body ? String((body as { source: unknown }).source) : undefined;
    const fallback = res.status === 502 || res.status === 504 ? "API de supervision injoignable (proxy)." : `Erreur HTTP ${res.status}`;
    throw new ApiError(detailOf(body, fallback), res.status === 502 || res.status === 504 ? 0 : res.status, source);
  }
  return body as T;
}

const qs = (params: Record<string, string | number | boolean | undefined>) => {
  const u = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.set(k, String(v));
  const s = u.toString();
  return s ? `?${s}` : "";
};

export const api = {
  health: () => request<Health>("/api/health"),
  me: () => request<Me>("/api/me"),
  integrations: (refresh = false) => request<Integrations>(`/api/integrations${qs({ refresh: refresh || undefined })}`),
  dashboard: (days = 14) => request<Dashboard>(`/api/dashboard${qs({ days })}`),

  approvals: () => request<{ items: ApprovalItem[]; count: number }>("/api/approvals"),
  approvalsHistory: (limit = 60) => request<{ items: ApprovalHistoryItem[]; total: number }>(`/api/approvals/history${qs({ limit })}`),
  decide: (threadId: string, decisions: Record<string, { approved: boolean; reason: string; fingerprint: string }>) =>
    request<{ job: Job }>(`/api/approvals/${encodeURIComponent(threadId)}/decide`, {
      method: "POST",
      body: JSON.stringify({ decisions }),
    }),
  processInbox: () => request<{ job: Job }>("/api/inbox/process", { method: "POST" }),
  job: (id: string) => request<Job>(`/api/jobs/${encodeURIComponent(id)}`),
  jobs: () => request<{ items: Job[] }>("/api/jobs"),

  runs: (limit = 200) => request<{ items: RunSummary[]; total: number }>(`/api/runs${qs({ limit })}`),
  run: (threadId: string, index: number) => request<RunDetail>(`/api/runs/${encodeURIComponent(threadId)}/${index}`),

  properties: () => request<PropertiesResponse>("/api/properties"),
  property: (id: string) => request<{ item: Property; source: string }>(`/api/properties/${encodeURIComponent(id)}`),
  agency: () => request<Agency>("/api/agency"),

  emails: (folder: EmailFolder, limit = 25) => request<EmailListResponse>(`/api/emails${qs({ folder, limit })}`),
  emailCounts: () => request<{ counts: FolderCounts }>("/api/emails/counts"),
  thread: (threadId: string) => request<EmailThread>(`/api/emails/thread/${encodeURIComponent(threadId)}`),

  calendar: (start: string, end: string) => request<CalendarResponse>(`/api/calendar${qs({ start, end })}`),
};
