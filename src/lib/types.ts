import type { Category, Severity, Status } from "./constants";

export type Developer = { id: string; name: string; email: string };

export type Website = {
  id: string;
  name: string;
  base_url: string;
  created_at: string;
  updated_at: string;
};

// Website + counts (the `website_summary` view).
export type WebsiteSummary = Website & {
  total_issues: number;
  unresolved_issues: number;
  open_critical: number;
  open_high: number;
  open_medium: number;
  open_low: number;
};

export type Issue = {
  id: string;
  number: number;
  website_id: string;
  title: string;
  page_url: string;
  category: Category;
  severity: Severity;
  status: Status;
  description: string;
  steps_to_reproduce: string | null;
  expected_result: string | null;
  actual_result: string | null;
  evidence_url: string | null;
  assignee_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  closed_at: string | null;
};

export type EventType = "created" | "status_changed" | "assigned" | "unassigned" | "edited";

export type HistoryEntry = {
  id: string;
  issue_id: string;
  event_type: EventType;
  from_value: string | null;
  to_value: string | null;
  changed_by: string;
  note: string | null;
  created_at: string;
};

export type LastComment = { author: string; author_role: "tester" | "developer"; created_at: string } | null;

// Issue as returned by the list endpoint (joined names).
export type IssueListItem = Issue & {
  website: { id: string; name: string } | null;
  assignee: { id: string; name: string } | null;
  comment_count: number;
  last_comment: LastComment;
};

export type CommentAttachment = { id: string; name: string; content_type: string; size: number };

export type Comment = {
  id: string;
  issue_id: string;
  author: string;
  author_role: "tester" | "developer";
  body: string | null;
  attachments: CommentAttachment[];
  created_at: string;
};

export type IssueDetail = IssueListItem & { history: HistoryEntry[] };

export type ActivityItem = HistoryEntry & { issue: { id: string; number: number; title: string } };

export type DashboardStats = {
  total: number;
  unresolved: number;
  high_critical_unresolved: number;
  high_unresolved: number;
  critical_unresolved: number;
  needs_retest: number;
  unassigned: number;
  overdue: number;
  by_status: Record<Status, number>;
  by_severity: Record<Severity, number>; // unresolved only
  recent_activity: ActivityItem[];
};

export type AiSuggestion = { category: Category; severity: Severity; reason: string; source: "ai" | "rules" };
