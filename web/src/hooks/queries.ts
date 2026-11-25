// Toutes les lectures passent par ces hooks (TanStack Query) : aucun appel API dans les composants.
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import type { EmailFolder } from "@/lib/types";

export const qk = {
  health: ["health"] as const,
  me: ["me"] as const,
  integrations: ["integrations"] as const,
  dashboard: (days: number) => ["dashboard", days] as const,
  approvals: ["approvals"] as const,
  approvalsHistory: ["approvals", "history"] as const,
  jobs: ["jobs"] as const,
  runs: ["runs"] as const,
  run: (t: string, i: number) => ["run", t, i] as const,
  properties: ["properties"] as const,
  property: (id: string) => ["property", id] as const,
  agency: ["agency"] as const,
  emails: (f: EmailFolder) => ["emails", f] as const,
  emailCounts: ["emailCounts"] as const,
  thread: (t: string) => ["thread", t] as const,
  calendar: (s: string, e: string) => ["calendar", s, e] as const,
};

/** Clés à rafraîchir quand l'agent a avancé (fin de tâche). */
export const AGENT_DEPENDENT_KEYS = ["approvals", "runs", "run", "dashboard", "emails", "emailCounts", "thread", "calendar", "jobs"];

export const useHealth = () => useQuery({ queryKey: qk.health, queryFn: api.health, refetchInterval: 5000, retry: false });

export const useMe = () => useQuery({ queryKey: qk.me, queryFn: api.me, retry: false, staleTime: 60_000 });

export const useIntegrations = () => useQuery({ queryKey: qk.integrations, queryFn: () => api.integrations(), refetchInterval: 30_000 });

export const useDashboard = (days = 14) =>
  useQuery({ queryKey: qk.dashboard(days), queryFn: () => api.dashboard(days), refetchInterval: 10_000 });

export const useApprovals = () => useQuery({ queryKey: qk.approvals, queryFn: api.approvals, refetchInterval: 4000 });

export const useApprovalsHistory = () => useQuery({ queryKey: qk.approvalsHistory, queryFn: () => api.approvalsHistory(), refetchInterval: 15_000 });

export const useJobs = () => useQuery({ queryKey: qk.jobs, queryFn: api.jobs, refetchInterval: 3000 });

export const useRuns = () => useQuery({ queryKey: qk.runs, queryFn: () => api.runs(), refetchInterval: 6000 });

export const useRun = (threadId: string, index: number, live = false) =>
  useQuery({
    queryKey: qk.run(threadId, index),
    queryFn: () => api.run(threadId, index),
    refetchInterval: (q) => (live || q.state.data?.summary.status === "running" ? 1200 : false),
  });

export const useProperties = () => useQuery({ queryKey: qk.properties, queryFn: api.properties, staleTime: 60_000 });

export const useProperty = (id: string) => useQuery({ queryKey: qk.property(id), queryFn: () => api.property(id), staleTime: 60_000 });

export const useAgency = () => useQuery({ queryKey: qk.agency, queryFn: api.agency, staleTime: 5 * 60_000, retry: false });

export const useEmails = (folder: EmailFolder) =>
  useQuery({ queryKey: qk.emails(folder), queryFn: () => api.emails(folder), refetchInterval: 20_000, placeholderData: keepPreviousData });

export const useEmailCounts = () => useQuery({ queryKey: qk.emailCounts, queryFn: api.emailCounts, refetchInterval: 30_000, retry: 1 });

export const useThread = (threadId: string | null) =>
  useQuery({
    queryKey: qk.thread(threadId ?? ""),
    queryFn: () => api.thread(threadId!),
    enabled: !!threadId,
    refetchInterval: (q) => (q.state.data?.agent.status === "running" ? 2000 : 15_000),
  });

export const useCalendar = (start: string, end: string) =>
  useQuery({ queryKey: qk.calendar(start, end), queryFn: () => api.calendar(start, end), refetchInterval: 30_000, placeholderData: keepPreviousData });
