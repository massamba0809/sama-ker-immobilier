// Types des réponses de l'API de supervision (agent/api). Reflètent exactement les routes Python.

export type ToolsMode = "mock" | "hybrid" | "integrated";

export interface Health {
  ok: boolean;
  startup_error: string | null;
  tools_mode: ToolsMode;
  auth_required: boolean;
  advisors_enabled?: boolean;
  started_at: number;
  busy: boolean;
  server_time: number;
  timezone: string;
}

export type IntegrationStatus = "connected" | "configured" | "simulated" | "error";
export interface IntegrationCheck {
  status: IntegrationStatus;
  detail?: string | null;
  latency_ms?: number | null;
  provider?: string;
  model?: string;
}
export interface Integrations {
  tools_mode: ToolsMode;
  checked_at: number;
  llm: IntegrationCheck;
  langgraph: IntegrationCheck;
  catalogue: IntegrationCheck;
  gmail: IntegrationCheck;
  calendar: IntegrationCheck;
}

export type RunStatus =
  | "done"
  | "pending_approval"
  | "escalated"
  | "max_steps"
  | "llm_error"
  | "skipped"
  | "running"
  | "unknown";

export interface ApprovalItem {
  thread_id: string;
  call_id: string;
  tool: string;
  args: Record<string, unknown>;
  preview: DraftPreview | string | null;
  fingerprint: string;
  created_at: number | null;
  sender: string | null;
  subject: string | null;
  processing: boolean;
  /** Conseiller responsable (null = file commune) ; absent si l'identification n'est pas activée. */
  assigned_to?: string | null;
  /** Le conseiller connecté peut-il décider ? */
  can_decide?: boolean;
}
export interface Me {
  advisor: string | null;
  advisors_enabled: boolean;
  advisors: string[];
}
export interface DraftPreview {
  thread_id?: string;
  to?: string;
  subject?: string;
  body?: string;
  [k: string]: unknown;
}

export interface RunResultPayload {
  thread_id: string;
  status: RunStatus;
  final_text: string;
  deferred: boolean;
  effects: Array<{ tool: string; args: Record<string, unknown>; result: Record<string, unknown>; risk: string }>;
  pending: Array<{ call_id: string; tool: string; args: Record<string, unknown>; preview: string | null; fingerprint: string }>;
}

export type JobStatus = "queued" | "running" | "succeeded" | "failed";
export interface Job {
  id: string;
  kind: "inbox" | "resume";
  thread_id: string | null;
  status: JobStatus;
  created_at: number;
  started_at: number | null;
  ended_at: number | null;
  results: RunResultPayload[];
  error: string | null;
}

export interface RunSummary {
  run_id: string;
  thread_id: string;
  index: number;
  sender: string | null;
  subject: string | null;
  message_id: string | null;
  started_at: number;
  ended_at: number;
  duration_s: number;
  human_wait_s: number;
  status: RunStatus;
  llm_calls: number;
  llm_errors: number;
  tokens: { input: number; output: number } | null;
  tool_calls: number;
  tools_used: string[];
  mcp_tools_used: string[];
  errors: number;
  approvals_requested: number;
  approvals_approved: number;
  approvals_refused: number;
  injection_detected: boolean;
}

export type StageStatus = "pending" | "running" | "completed" | "failed" | "waiting" | "skipped";
export type StageKey = "received" | "analysis" | "catalogue" | "calendar" | "response" | "approval" | "execution" | "done";
export interface Stage {
  key: StageKey;
  label: string;
  status: StageStatus;
  started_at?: number | null;
  ended_at?: number | null;
  detail?: string | null;
}

export interface TraceEvent {
  ts: number;
  thread_id: string;
  event: string;
  [k: string]: unknown;
}

export interface RunDetail {
  summary: RunSummary;
  stages: Stage[];
  events: TraceEvent[];
  runs_in_thread: number;
}

export interface Property {
  id: string;
  type: string;
  quartier: string;
  loyer: number;
  pieces: number;
  adresse: string;
  disponible: boolean;
}
export interface PropertiesResponse {
  items: Property[];
  count: number;
  source: "mcp" | "mock";
  transport: string | null;
}

export type EmailFolder = "inbox" | "pending" | "processed" | "escalated";
export interface AgentThreadState {
  status: RunStatus | "new";
  priority: "high" | "normal" | "low";
  pending_count: number;
}
export interface EmailListItem {
  message_id: string;
  thread_id: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  internal_ts: number;
  snippet: string;
  unread: boolean;
  agent: AgentThreadState;
}
export interface EmailListResponse {
  folder: EmailFolder;
  label: string;
  exists: boolean;
  messages: EmailListItem[];
}
export type FolderCounts = Record<EmailFolder, { messages: number; threads: number } | null>;

export interface ThreadMessage {
  message_id: string;
  from: string;
  to: string;
  subject: string;
  date: string;
  internal_ts: number;
  labels: string[];
  draft: boolean;
  body: string;
}
export interface ThreadInsights {
  criteria: Record<string, unknown> | null;
  matched_properties: Property[];
  draft: { to?: string; subject?: string; body?: string; draft_id?: string; ts: number } | null;
  escalation: { motif?: string; ts: number } | null;
  agent_text: string | null;
  free_slots_found: number | null;
}
export interface EmailThread {
  thread_id: string;
  messages: ThreadMessage[];
  agent: AgentThreadState;
  insights: ThreadInsights;
  runs: RunSummary[];
  pending: Array<{ call_id: string; tool: string; args: Record<string, unknown>; preview: string | null; fingerprint: string; created_at: number | null }>;
}

export type VisitStatus = "confirmed" | "moved" | "cancelled";
export interface CalendarEvent {
  event_id: string;
  advisor: string;
  calendar_id: string;
  title: string;
  location: string | null;
  start: string;
  end: string;
  all_day: boolean;
  cancelled: boolean;
  from_agent: boolean;
  property_id: string | null;
  client_email: string | null;
  created: string | null;
  updated: string | null;
  html_link: string | null;
  status: VisitStatus;
  pending_change: { thread_id: string; call_id: string; tool: string; args: Record<string, unknown> } | null;
}
export interface CalendarResponse {
  timezone: string;
  advisors: string[];
  events: CalendarEvent[];
  proposals: Array<{ thread_id: string; call_id: string; args: Record<string, unknown> }>;
}

export interface DashboardActivityPoint {
  date: string;
  emails: number;
  llm_calls: number;
  tool_calls: number;
  approvals: number;
  errors: number;
}
export interface DashboardRecent {
  ts: number;
  thread_id: string;
  event: string;
  tool?: string;
  status?: string;
  approved?: boolean;
  reason?: string;
  sender?: string;
  subject?: string;
  call_id?: string;
  ok: boolean | null;
  thread_subject: string | null;
}
export interface Dashboard {
  emails_received: number;
  runs_total: number;
  runs_by_status: Partial<Record<RunStatus, number>>;
  emails_sent: number;
  visits_created: number;
  visits_moved: number;
  visits_cancelled: number;
  escalations: number;
  pending_approvals: number;
  llm_calls: number;
  mcp_calls: number;
  errors: number;
  activity: DashboardActivityPoint[];
  recent: DashboardRecent[];
}

export interface Agency {
  uri: string;
  text: string;
}

export interface ApprovalHistoryItem {
  thread_id: string;
  call_id: string;
  tool: string;
  args: Record<string, unknown> | null;
  preview: DraftPreview | string | null;
  requested_at: number | null;
  decided_at: number;
  approved: boolean;
  reason: string;
  subject: string | null;
  outcome: { executed: boolean; ok: boolean; result?: Record<string, unknown>; reason?: string; ts: number } | null;
  decided_by?: string | null;
}
