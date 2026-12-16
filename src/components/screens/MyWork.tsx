// Developer home (SPEC S10): my own issues grouped by stage, counters, quick actions.
"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Inbox, MessageSquare, UserRound } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useView } from "@/lib/view-context";
import { isUnread } from "@/lib/discussion-read";
import type { IssueListItem } from "@/lib/types";
import { SEVERITY_RANK, type Status } from "@/lib/constants";
import { issueFlags, timeAgo } from "@/lib/issue-helpers";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui";
import { FlagBadge, SeverityBadge, STATUS_STYLE } from "@/components/ui/Badge";
import { StatusActions } from "@/components/issues/StatusActions";
import { useStatusTransition } from "@/components/issues/useTransition";

const GROUPS: { status: Status; label: string; hint: string }[] = [
  { status: "open", label: "To do", hint: "Assigned to you, not started" },
  { status: "in_progress", label: "Working on", hint: "You started these" },
  { status: "ready_for_retest", label: "Waiting for retest", hint: "QA will check these" },
  { status: "closed", label: "Done", hint: "Verified and closed" },
];

function WorkCard({ issue, transition }: { issue: IssueListItem; transition: ReturnType<typeof useStatusTransition> }) {
  const { developerId } = useView();
  const unread = isUnread(issue.last_comment, issue.id, "developer", developerId);
  return (
    <Card className="p-4">
      <Link href={`/issues/${issue.id}`} className="block text-sm font-semibold hover:text-accent">
        <span className="mr-1.5 font-mono font-normal text-muted">#{issue.number}</span>
        {issue.title}
      </Link>
      <p className="mt-1 text-xs text-muted">
        {issue.website?.name} · <time dateTime={issue.created_at}>{timeAgo(issue.created_at)}</time>
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <SeverityBadge severity={issue.severity} />
        {issueFlags(issue)
          .filter((f) => f !== "unassigned")
          .map((f) => (
            <FlagBadge key={f} kind={f} />
          ))}
      </div>
      {unread && (
        <Link
          href={`/issues/${issue.id}`}
          className="mt-2 flex items-center gap-1.5 rounded-lg bg-accent-soft px-2 py-1.5 text-xs font-medium text-accent hover:underline"
        >
          <MessageSquare aria-hidden className="size-3.5 shrink-0" /> New message from {issue.last_comment?.author}
        </Link>
      )}
      {(issue.status === "open" || issue.status === "in_progress") && (
        <div className="mt-3">
          <StatusActions issue={issue} size="sm" pendingKey={transition.pendingKey} onStart={(t) => transition.start(issue, t)} />
        </div>
      )}
    </Card>
  );
}

export function MyWork() {
  const { developer, developerId, ready, developersError } = useView();
  const { data, error, loading, reload } = useApi<{ data: IssueListItem[]; count: number }>(developerId ? `/api/issues?assignee_id=${developerId}&sort=severity` : null);
  const transition = useStatusTransition(reload);
  const [tab, setTab] = useState<Status>("open");
  const [doneOpen, setDoneOpen] = useState(false);

  if (!ready) return <LoadingRows rows={4} />;
  if (!developerId)
    return (
      <>
        <PageHeader title="My work" />
        <EmptyState icon={<UserRound className="size-5" />} title="Choose your name in the header to see your issues." text={developersError ? "Couldn't load the developer list. Refresh the page to try again." : "Open the account menu in the top-right corner and pick your name."} />
      </>
    );

  const issues = data?.data ?? [];
  const by = (s: Status) => issues.filter((i) => i.status === s).sort((a, b) => SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
  const total = issues.length;
  const done = by("closed").length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  return (
    <>
      {transition.element}
      <PageHeader title={`Hi, ${developer?.name.split(" ")[0] ?? "there"}`} subtitle="Your assigned issues, most important first." />

      {error ? (
        <ErrorState message="Couldn't load your issues. Check your connection and try again." onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={4} label="Loading your issues" />
      ) : total === 0 ? (
        <EmptyState icon={<Inbox className="size-5" />} title="No issues assigned to you." text="When a tester assigns you an issue it shows up here." />
      ) : (
        <div className="space-y-5">
          {/* Counters + progress */}
          <Card className="p-4 sm:p-5">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {GROUPS.map((g) => (
                <button
                  key={g.status}
                  type="button"
                  onClick={() => {
                    setTab(g.status);
                    if (g.status === "closed") setDoneOpen(true);
                    document.getElementById(`group-${g.status}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
                  }}
                  className={`rounded-xl p-3 text-left ring-1 transition-colors ${tab === g.status ? "bg-accent-soft ring-accent" : "ring-line hover:bg-zinc-50"}`}
                >
                  <span className="flex items-center gap-1.5 text-xs text-muted">
                    <span aria-hidden className="size-2 rounded-full" style={{ background: STATUS_STYLE[g.status].chart }} />
                    {g.label}
                  </span>
                  <span className="mt-1 block text-2xl font-semibold tabular-nums">{by(g.status).length}</span>
                </button>
              ))}
            </div>
            <div className="mt-4">
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>Progress</span>
                <span>
                  {done} of {total} done ({pct}%)
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-zinc-100" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Issues done">
                <div className="h-full rounded-full bg-lime" style={{ width: `${pct}%` }} />
              </div>
            </div>
          </Card>

          {/* Mobile: tabs */}
          <div className="md:hidden">
            <div role="tablist" aria-label="Issue groups" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
              {GROUPS.map((g) => (
                <button
                  key={g.status}
                  role="tab"
                  aria-selected={tab === g.status}
                  onClick={() => setTab(g.status)}
                  className={`min-h-11 shrink-0 rounded-full px-4 text-sm whitespace-nowrap ${tab === g.status ? "bg-ink text-white" : "bg-white text-ink ring-1 ring-line"}`}
                >
                  {g.label} {by(g.status).length}
                </button>
              ))}
            </div>
            <div role="tabpanel" className="mt-3 space-y-2">
              {by(tab).length ? by(tab).map((i) => <WorkCard key={i.id} issue={i} transition={transition} />) : <p className="py-8 text-center text-sm text-muted">Nothing here.</p>}
            </div>
          </div>

          {/* Desktop: three columns + collapsible Done */}
          <div className="hidden gap-4 md:grid md:grid-cols-3">
            {GROUPS.slice(0, 3).map((g) => (
              <section key={g.status} id={`group-${g.status}`} aria-labelledby={`h-${g.status}`} className="rounded-2xl bg-zinc-100/70 p-3">
                <h2 id={`h-${g.status}`} className="mb-1 flex items-center gap-2 px-1 font-semibold">
                  <span aria-hidden className="size-2 rounded-full" style={{ background: STATUS_STYLE[g.status].chart }} />
                  {g.label} <span className="text-sm font-normal text-muted">{by(g.status).length}</span>
                </h2>
                <p className="mb-3 px-1 text-xs text-muted">{g.hint}</p>
                <div className="space-y-2">
                  {by(g.status).length ? by(g.status).map((i) => <WorkCard key={i.id} issue={i} transition={transition} />) : <p className="px-1 py-6 text-center text-sm text-muted">Nothing here.</p>}
                </div>
              </section>
            ))}
          </div>
          <section id="group-closed" className="hidden md:block">
            <button type="button" aria-expanded={doneOpen} onClick={() => setDoneOpen((o) => !o)} className="flex min-h-11 items-center gap-2 font-semibold">
              <ChevronDown aria-hidden className={`size-4 transition-transform ${doneOpen ? "" : "-rotate-90"}`} />
              Done <span className="text-sm font-normal text-muted">{done}</span>
            </button>
            {doneOpen && <div className="mt-2 grid gap-2 md:grid-cols-3">{by("closed").map((i) => <WorkCard key={i.id} issue={i} transition={transition} />)}</div>}
          </section>
        </div>
      )}
    </>
  );
}
