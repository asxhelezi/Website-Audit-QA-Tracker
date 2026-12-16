// Single source of truth for all allowed values, labels and workflow rules (SPEC 5.1, 5.3).
// If you add/rename a value here, also update the CHECK constraints in supabase/schema.sql.

export const CATEGORIES = [
  "ui_ux",
  "responsiveness",
  "functionality",
  "performance",
  "seo",
  "accessibility",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  ui_ux: "UI/UX",
  responsiveness: "Responsiveness",
  functionality: "Functionality",
  performance: "Performance",
  seo: "SEO",
  accessibility: "Accessibility",
  other: "Other",
};

export const SEVERITIES = ["low", "medium", "high", "critical"] as const;
export type Severity = (typeof SEVERITIES)[number];

export const SEVERITY_LABELS: Record<Severity, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

// Higher = more important. Used for "sort by severity".
export const SEVERITY_RANK: Record<Severity, number> = { low: 1, medium: 2, high: 3, critical: 4 };

// Help text shown under the Severity select (SPEC 15).
export const SEVERITY_HELP: Record<Severity, string> = {
  critical: "Main flow blocked, data loss or security problem, no workaround.",
  high: "Important feature broken or badly degraded, hard workaround.",
  medium: "Noticeable problem, a workaround exists.",
  low: "Cosmetic or minor.",
};

export const STATUSES = ["open", "in_progress", "ready_for_retest", "closed"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  open: "Open",
  in_progress: "In progress",
  ready_for_retest: "Ready for retest",
  closed: "Closed",
};

// Extra value only for the list filter: everything except closed.
export const STATUS_FILTERS = [...STATUSES, "unresolved"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

export const SORTS = ["newest", "oldest", "severity"] as const;
export type Sort = (typeof SORTS)[number];

export type Role = "tester" | "developer";

export type Transition = {
  from: Status;
  to: Status;
  label: string; // button text
  roles: Role[]; // who may do it (developer = only on own issue)
  noteRequired: boolean;
  notePrompt?: string; // label for the note textarea
};

// Allowed status moves. The API rejects everything else with 422.
export const TRANSITIONS: Transition[] = [
  { from: "open", to: "in_progress", label: "Start work", roles: ["developer", "tester"], noteRequired: false },
  {
    from: "open",
    to: "closed",
    label: "Close without fix",
    roles: ["tester"],
    noteRequired: true,
    notePrompt: "Why is it closed without a fix? (duplicate, won't fix…)",
  },
  {
    from: "in_progress",
    to: "ready_for_retest",
    label: "Ready for retest",
    roles: ["developer", "tester"],
    noteRequired: false,
    notePrompt: "What did you fix?",
  },
  { from: "in_progress", to: "open", label: "Move back to Open", roles: ["developer", "tester"], noteRequired: false },
  { from: "ready_for_retest", to: "closed", label: "Retest passed: Close", roles: ["tester"], noteRequired: false },
  {
    from: "ready_for_retest",
    to: "in_progress",
    label: "Retest failed",
    roles: ["tester"],
    noteRequired: true,
    notePrompt: "What is still wrong?",
  },
  {
    from: "closed",
    to: "open",
    label: "Reopen",
    roles: ["tester"],
    noteRequired: true,
    notePrompt: "Why are you reopening it?",
  },
];

export function findTransition(from: Status, to: Status) {
  return TRANSITIONS.find((t) => t.from === from && t.to === to);
}

export function transitionsFor(status: Status, role: Role) {
  return TRANSITIONS.filter((t) => t.from === status && t.roles.includes(role));
}

// Horizontal stepper on the issue detail page (SPEC S7).
export const STEPPER_STEPS = ["Reported", "Assigned", "In progress", "Retest", "Closed"] as const;

export const TESTER_NAME = "QA Tester";

// Overdue rule (SPEC 14): High/Critical, not closed, older than this many days.
export const OVERDUE_DAYS = 2;

// Discussion (per-issue chat) limits.
export const COMMENT_MAX_LENGTH = 2000;
export const COMMENT_MAX_IMAGES = 4;
export const COMMENT_MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const COMMENT_ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"] as const;
export const COMMENT_REFRESH_MS = 15_000;
// How long a "typing…" indicator stays up after the last keystroke notice, and how often
// keystrokes are allowed to re-announce it (so every keypress doesn't fire a request).
export const TYPING_IDLE_MS = 4_000;
export const TYPING_SEND_THROTTLE_MS = 2_000;
// Hosts with short function time limits (e.g. Netlify) cut the Discussion's live-update
// connection every so often; reconnect after this delay instead of giving up.
export const SSE_RECONNECT_MS = 2_000;
