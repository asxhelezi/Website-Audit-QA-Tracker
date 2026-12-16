// All badge colours live here, so restyling is one file (SPEC 8.5).
// Badges always show TEXT, never colour alone (accessibility).
import { Flag, AlertTriangle, UserX, Clock } from "lucide-react";
import {
  CATEGORY_LABELS,
  SEVERITY_LABELS,
  STATUS_LABELS,
  type Category,
  type Severity,
  type Status,
} from "@/lib/constants";

const base = "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium";

export const STATUS_STYLE: Record<Status, { badge: string; dot: string; chart: string }> = {
  open: { badge: "bg-violet-100 text-violet-800", dot: "bg-violet-500", chart: "#7c5cff" },
  in_progress: { badge: "bg-amber-100 text-amber-900", dot: "bg-amber-500", chart: "#d68a0a" },
  ready_for_retest: { badge: "bg-sky-100 text-sky-900", dot: "bg-sky-500", chart: "#1793d1" },
  closed: { badge: "bg-emerald-100 text-emerald-900", dot: "bg-emerald-500", chart: "#1fa56a" },
};

export const SEVERITY_STYLE: Record<Severity, { badge: string; chart: string; flag: string }> = {
  low: { badge: "bg-zinc-100 text-zinc-700", chart: "#a1a1b5", flag: "text-zinc-400" },
  medium: { badge: "bg-yellow-100 text-yellow-900", chart: "#e8b923", flag: "text-yellow-500" },
  high: { badge: "bg-orange-100 text-orange-900", chart: "#f07a2a", flag: "text-orange-500" },
  critical: { badge: "bg-red-100 text-red-800", chart: "#e5384a", flag: "text-red-600" },
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`${base} ${STATUS_STYLE[status].badge}`}>
      <span aria-hidden className={`size-1.5 rounded-full ${STATUS_STYLE[status].dot}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}

// Severity = "how important is this bug". Flag icon + text.
export function SeverityBadge({ severity }: { severity: Severity }) {
  return (
    <span className={`${base} ${SEVERITY_STYLE[severity].badge}`}>
      <Flag aria-hidden className="size-3" fill="currentColor" />
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function CategoryBadge({ category }: { category: Category }) {
  return <span className={`${base} bg-white text-zinc-700 ring-1 ring-line ring-inset`}>{CATEGORY_LABELS[category]}</span>;
}

export type FlagKind = "overdue" | "unassigned" | "reopened" | "retest_failed";

const FLAG: Record<FlagKind, { label: string; cls: string; Icon: typeof Clock }> = {
  overdue: { label: "Overdue", cls: "bg-red-50 text-red-700 ring-red-200", Icon: Clock },
  unassigned: { label: "Unassigned", cls: "bg-zinc-50 text-zinc-700 ring-zinc-200", Icon: UserX },
  reopened: { label: "Reopened", cls: "bg-fuchsia-50 text-fuchsia-800 ring-fuchsia-200", Icon: AlertTriangle },
  retest_failed: { label: "Retest failed", cls: "bg-orange-50 text-orange-800 ring-orange-200", Icon: AlertTriangle },
};

export function FlagBadge({ kind, count }: { kind: FlagKind; count?: number }) {
  const f = FLAG[kind];
  return (
    <span className={`${base} ring-1 ring-inset ${f.cls}`}>
      <f.Icon aria-hidden className="size-3" />
      {f.label}
      {count && count > 1 ? ` ×${count}` : count === 1 && (kind === "reopened" || kind === "retest_failed") ? " ×1" : ""}
    </span>
  );
}
