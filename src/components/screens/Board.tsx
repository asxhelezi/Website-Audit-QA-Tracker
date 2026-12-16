// Kanban board (S9). Move cards with buttons (keyboard friendly); drag & drop is an extra on desktop.
"use client";

import Link from "next/link";
import { useMemo, useState, type DragEvent } from "react";
import { ArrowRight, Columns3 } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useView } from "@/lib/view-context";
import { useToast } from "@/components/ui/Toast";
import type { IssueListItem, WebsiteSummary } from "@/lib/types";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  SEVERITIES,
  SEVERITY_LABELS,
  SEVERITY_RANK,
  STATUSES,
  STATUS_LABELS,
  findTransition,
  type Status,
} from "@/lib/constants";
import { issueFlags } from "@/lib/issue-helpers";
import { ErrorState, PageHeader, Select, Skeleton, EmptyState } from "@/components/ui";
import { FlagBadge, SeverityBadge, StatusBadge, STATUS_STYLE } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { useAllowedTransitions } from "@/components/issues/StatusActions";
import { useStatusTransition } from "@/components/issues/useTransition";

type GroupBy = "status" | "category";

function BoardCard({ issue, groupBy, transition }: { issue: IssueListItem; groupBy: GroupBy; transition: ReturnType<typeof useStatusTransition> }) {
  const { list, locked } = useAllowedTransitions(issue);
  const draggable = groupBy === "status" && !locked && list.length > 0;
  return (
    <div
      draggable={draggable}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", issue.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      className={`rounded-xl bg-white p-3 shadow-sm ring-1 ring-line ${draggable ? "cursor-grab active:cursor-grabbing" : ""}`}
    >
      <Link href={`/issues/${issue.id}`} className="block text-sm font-semibold break-words hover:text-accent">
        <span className="mr-1 font-mono font-normal text-muted">#{issue.number}</span>
        {issue.title}
      </Link>
      <p className="mt-1 text-xs text-muted">{issue.website?.name}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {groupBy === "category" && <StatusBadge status={issue.status} />}
        <SeverityBadge severity={issue.severity} />
        {issueFlags(issue).filter((f) => f !== "unassigned").map((f) => (
          <FlagBadge key={f} kind={f} />
        ))}
      </div>
      <div className="mt-2 flex items-center gap-1.5 text-xs text-muted">
        {issue.assignee ? (
          <>
            <Avatar name={issue.assignee.name} /> {issue.assignee.name}
          </>
        ) : (
          "Unassigned"
        )}
      </div>
      {list.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-2">
          {list.map((t) => (
            <button
              key={t.to}
              type="button"
              onClick={() => transition.start(issue, t)}
              disabled={transition.pendingKey === `${issue.id}:${t.to}`}
              aria-label={`${t.label}: move #${issue.number} to ${STATUS_LABELS[t.to]}`}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-zinc-100 px-2.5 text-xs font-medium hover:bg-accent-soft hover:text-accent disabled:opacity-50"
            >
              <ArrowRight aria-hidden className="size-3" /> {STATUS_LABELS[t.to]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Board() {
  const { role, developerId } = useView();
  const toast = useToast();
  const [groupBy, setGroupBy] = useState<GroupBy>("status");
  const [mineOnly, setMineOnly] = useState(true);
  const [websiteId, setWebsiteId] = useState("");
  const [severity, setSeverity] = useState("");
  const [tab, setTab] = useState<string>("open");
  const [dragOver, setDragOver] = useState<string | null>(null);

  const showMine = role === "developer" && mineOnly && !!developerId;
  const query = new URLSearchParams();
  if (showMine) query.set("assignee_id", developerId!);
  if (websiteId) query.set("website_id", websiteId);
  if (severity) query.set("severity", severity);
  const { data, error, loading, reload } = useApi<{ data: IssueListItem[]; count: number }>(`/api/issues?${query}`);
  const websites = useApi<{ data: WebsiteSummary[] }>("/api/websites");
  const transition = useStatusTransition(reload);

  const columns = useMemo(
    () =>
      groupBy === "status"
        ? STATUSES.map((s) => ({ key: s as string, label: STATUS_LABELS[s], color: STATUS_STYLE[s].chart }))
        : CATEGORIES.map((c) => ({ key: c as string, label: CATEGORY_LABELS[c], color: "#00b8d4" })),
    [groupBy],
  );
  const issues = data?.data ?? [];
  const inColumn = (key: string) =>
    issues
      .filter((i) => (groupBy === "status" ? i.status : i.category) === key)
      .sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  const activeTab = columns.some((c) => c.key === tab) ? tab : columns[0].key;

  function onDrop(e: DragEvent, to: string) {
    e.preventDefault();
    setDragOver(null);
    const issue = issues.find((i) => i.id === e.dataTransfer.getData("text/plain"));
    if (!issue || issue.status === to) return;
    const t = findTransition(issue.status, to as Status);
    const allowed = t && t.roles.includes(role) && (role === "tester" || issue.assignee_id === developerId);
    if (!allowed) {
      toast(`Can't move #${issue.number} from ${STATUS_LABELS[issue.status]} to ${STATUS_LABELS[to as Status]}`);
      return;
    }
    transition.start(issue, t);
  }

  const column = (c: (typeof columns)[number], mobile = false) => {
    const items = inColumn(c.key);
    return (
      <section
        key={c.key}
        aria-labelledby={`col-${c.key}${mobile ? "-m" : ""}`}
        onDragOver={groupBy === "status" ? (e) => { e.preventDefault(); setDragOver(c.key); } : undefined}
        onDragLeave={() => setDragOver(null)}
        onDrop={groupBy === "status" ? (e) => onDrop(e, c.key) : undefined}
        className={`flex flex-col rounded-2xl p-3 transition-colors ${dragOver === c.key ? "bg-accent-soft ring-2 ring-accent" : "bg-zinc-100/80"} ${mobile ? "" : groupBy === "status" ? "w-72 shrink-0 lg:w-auto lg:min-w-0 lg:flex-1" : "w-64 shrink-0"}`}
      >
        <h2 id={`col-${c.key}${mobile ? "-m" : ""}`} className={`${mobile ? "sr-only" : "mb-3 flex items-center gap-2 px-1 text-sm font-semibold"}`}>
          <span aria-hidden className="size-2 rounded-full" style={{ background: c.color }} />
          {c.label}
          <span className="rounded-full bg-white px-2 text-xs font-medium text-muted ring-1 ring-line">{items.length}</span>
        </h2>
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.id}>
              <BoardCard issue={i} groupBy={groupBy} transition={transition} />
            </li>
          ))}
          {items.length === 0 && <li className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs text-muted">No issues</li>}
        </ul>
      </section>
    );
  };

  const seg = (active: boolean) => `min-h-10 rounded-md px-3 text-sm ${active ? "bg-ink text-white" : "text-ink hover:bg-zinc-100"}`;

  return (
    <>
      {transition.element}
      <PageHeader title="Board" subtitle={groupBy === "status" ? "Use the arrow buttons on a card (or drag on desktop) to move it." : "Grouped by category. Cards still show their status."} />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-end">
        <div role="group" aria-label="Group by" className="inline-flex w-fit gap-1 rounded-lg bg-white p-1 ring-1 ring-line">
          <span className="self-center px-2 text-xs text-muted">Group by</span>
          <button type="button" aria-pressed={groupBy === "status"} className={seg(groupBy === "status")} onClick={() => setGroupBy("status")}>Status</button>
          <button type="button" aria-pressed={groupBy === "category"} className={seg(groupBy === "category")} onClick={() => setGroupBy("category")}>Category</button>
        </div>
        {role === "developer" && (
          <div role="group" aria-label="Whose issues" className="inline-flex w-fit gap-1 rounded-lg bg-white p-1 ring-1 ring-line">
            <button type="button" aria-pressed={mineOnly} className={seg(mineOnly)} onClick={() => setMineOnly(true)}>My issues</button>
            <button type="button" aria-pressed={!mineOnly} className={seg(!mineOnly)} onClick={() => setMineOnly(false)}>All issues</button>
          </div>
        )}
        <div className="grid grid-cols-2 gap-2 lg:ml-auto lg:w-[420px]">
          <div>
            <label htmlFor="b-website" className="mb-1 block text-xs font-medium text-muted">Website</label>
            <Select id="b-website" value={websiteId} onChange={(e) => setWebsiteId(e.target.value)}>
              <option value="">All websites</option>
              {websites.data?.data.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </Select>
          </div>
          <div>
            <label htmlFor="b-sev" className="mb-1 block text-xs font-medium text-muted">Severity</label>
            <Select id="b-sev" value={severity} onChange={(e) => setSeverity(e.target.value)}>
              <option value="">All severities</option>
              {[...SEVERITIES].reverse().map((s) => <option key={s} value={s}>{SEVERITY_LABELS[s]}</option>)}
            </Select>
          </div>
        </div>
      </div>

      {role === "developer" && mineOnly && !developerId && <p className="mb-3 text-sm text-muted">Choose your name in the header to see your own issues. Showing all issues.</p>}

      {error ? (
        <ErrorState message="Couldn't load the board. Check your connection and try again." onRetry={reload} />
      ) : loading && !data ? (
        <div role="status" aria-label="Loading board" className="grid gap-3 md:grid-cols-4">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-72" />)}
        </div>
      ) : issues.length === 0 ? (
        <EmptyState icon={<Columns3 className="size-5" />} title="No issues on the board" text={showMine ? "No issues are assigned to you." : "Try other filters."} />
      ) : (
        <>
          {/* Mobile: one column at a time, chosen with tabs */}
          <div className="md:hidden">
            <div role="tablist" aria-label="Board columns" className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1">
              {columns.map((c) => (
                <button
                  key={c.key}
                  role="tab"
                  aria-selected={activeTab === c.key}
                  onClick={() => setTab(c.key)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm whitespace-nowrap ${activeTab === c.key ? "bg-ink text-white" : "bg-white ring-1 ring-line"}`}
                >
                  {c.label} {inColumn(c.key).length}
                </button>
              ))}
            </div>
            <div role="tabpanel">{column(columns.find((c) => c.key === activeTab)!, true)}</div>
          </div>
          {/* Desktop: all columns */}
          <div className={`hidden items-start gap-3 overflow-x-auto pb-2 md:flex ${groupBy === "status" ? "lg:overflow-visible" : ""}`}>{columns.map((c) => column(c))}</div>
        </>
      )}
    </>
  );
}
