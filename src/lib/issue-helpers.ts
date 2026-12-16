// Small pure helpers used by several screens.
import { OVERDUE_DAYS, STATUS_LABELS, type Status } from "./constants";
import type { HistoryEntry, Issue, WebsiteSummary } from "./types";
import type { FlagKind } from "@/components/ui/Badge";

// Stepper: 1 Reported, 2 Assigned, 3 In progress, 4 Retest, 5 Closed.
export function getCurrentStep(i: Pick<Issue, "status" | "assignee_id">): number {
  if (i.status === "closed") return 5;
  if (i.status === "ready_for_retest") return 4;
  if (i.status === "in_progress") return 3;
  return i.assignee_id ? 2 : 1;
}

export function isOverdue(i: Pick<Issue, "status" | "severity" | "created_at">) {
  return (
    i.status !== "closed" &&
    (i.severity === "high" || i.severity === "critical") &&
    Date.now() - new Date(i.created_at).getTime() > OVERDUE_DAYS * 86400_000
  );
}

export function issueFlags(i: Pick<Issue, "status" | "severity" | "created_at" | "assignee_id">): FlagKind[] {
  const f: FlagKind[] = [];
  if (isOverdue(i)) f.push("overdue");
  if (i.status !== "closed" && !i.assignee_id) f.push("unassigned");
  return f;
}

export function historyCounts(history: HistoryEntry[]) {
  let reopened = 0;
  let retestFailed = 0;
  for (const h of history) {
    if (h.event_type !== "status_changed") continue;
    if (h.from_value === "closed" && h.to_value === "open") reopened++;
    if (h.from_value === "ready_for_retest" && h.to_value === "in_progress") retestFailed++;
  }
  return { reopened, retestFailed };
}

// Health score (SPEC 14.2).
export function healthScore(w: Pick<WebsiteSummary, "open_critical" | "open_high" | "open_medium" | "open_low">) {
  const score = Math.max(0, 100 - 25 * w.open_critical - 10 * w.open_high - 4 * w.open_medium - w.open_low);
  const label = score >= 80 ? "Good" : score >= 50 ? "Needs work" : "Poor";
  return { score, label };
}

const statusLabel = (v: string | null) => (v && v in STATUS_LABELS ? STATUS_LABELS[v as Status] : (v ?? ""));

// Sentence parts for the timeline / activity feed. Returned as pieces so the UI can bold values.
export function describeHistory(h: HistoryEntry): { actor: string; text: string; from?: string; to?: string } {
  switch (h.event_type) {
    case "created":
      return { actor: h.changed_by, text: "reported this issue" };
    case "assigned":
      return h.from_value
        ? { actor: h.changed_by, text: "reassigned", from: h.from_value, to: h.to_value ?? "" }
        : { actor: h.changed_by, text: "assigned it to", to: h.to_value ?? "" };
    case "unassigned":
      return { actor: h.changed_by, text: "unassigned", to: h.from_value ?? "" };
    case "edited":
      return { actor: h.changed_by, text: "edited", to: h.to_value ?? "" };
    case "status_changed":
      return { actor: h.changed_by, text: "moved it", from: statusLabel(h.from_value), to: statusLabel(h.to_value) };
  }
}

export function timeAgo(iso: string) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 45) return "just now";
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} day${d === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString();
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
export const formatDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function initials(name: string) {
  return name.split(/\s+/).map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
