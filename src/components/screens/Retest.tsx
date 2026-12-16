// Needs retest (S8): issues waiting for QA, oldest first.
"use client";

import Link from "next/link";
import { PartyPopper, Hourglass } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { IssueDetail, IssueListItem } from "@/lib/types";
import { findTransition } from "@/lib/constants";
import { timeAgo } from "@/lib/issue-helpers";
import { Button, Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui";
import { SeverityBadge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { useStatusTransition } from "@/components/issues/useTransition";

function waiting(iso: string) {
  return timeAgo(iso).replace(" ago", "").replace("just now", "a moment");
}

// The developer's latest note + when it moved to retest come from the issue history.
function RetestRow({ issue, transition }: { issue: IssueListItem; transition: ReturnType<typeof useStatusTransition> }) {
  const detail = useApi<{ data: IssueDetail }>(`/api/issues/${issue.id}`);
  const last = detail.data?.data.history.filter((h) => h.event_type === "status_changed" && h.to_value === "ready_for_retest").at(-1);
  const pass = findTransition("ready_for_retest", "closed")!;
  const fail = findTransition("ready_for_retest", "in_progress")!;
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="min-w-0 flex-1">
          <Link href={`/issues/${issue.id}`} className="font-semibold hover:text-accent">
            <span className="mr-1.5 font-mono font-normal text-muted">#{issue.number}</span>
            {issue.title}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
            <SeverityBadge severity={issue.severity} />
            <span>{issue.website?.name}</span>
            {issue.assignee && (
              <span className="inline-flex items-center gap-1">
                <Avatar name={issue.assignee.name} /> {issue.assignee.name}
              </span>
            )}
            <span className="inline-flex items-center gap-1 font-medium text-sky-800">
              <Hourglass aria-hidden className="size-3.5" /> waiting {waiting(last?.created_at ?? issue.updated_at)}
            </span>
          </div>
          {last?.note && <blockquote className="mt-2 rounded-lg border-l-2 border-accent bg-accent-soft/60 px-3 py-2 text-sm">“{last.note}” <span className="text-muted">— {last.changed_by}</span></blockquote>}
        </div>
        <div className="flex gap-2 md:flex-col lg:flex-row">
          <Button variant="primary" className="flex-1" pending={transition.pendingKey === `${issue.id}:closed`} onClick={() => transition.start(issue, pass)}>
            Retest passed: Close
          </Button>
          <Button className="flex-1" onClick={() => transition.start(issue, fail)}>
            Retest failed
          </Button>
        </div>
      </div>
    </Card>
  );
}

export function Retest() {
  const { data, error, loading, reload } = useApi<{ data: IssueListItem[]; count: number }>("/api/issues?status=ready_for_retest&sort=oldest");
  const transition = useStatusTransition(reload);
  return (
    <>
      {transition.element}
      <PageHeader title="Needs retest" subtitle="Fixed by developers, waiting for you to verify. Oldest first." />
      {error ? (
        <ErrorState message="Couldn't load the retest list. Check your connection and try again." onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={3} label="Loading retest list" />
      ) : !data?.data.length ? (
        <EmptyState icon={<PartyPopper className="size-5" />} title="Nothing waiting for retest. 🎉" text="Issues show up here when a developer marks them Ready for retest." />
      ) : (
        <>
          <p aria-live="polite" className="mb-3 text-sm text-muted">{data.count} waiting</p>
          <ul className="space-y-3">
            {data.data.map((i) => (
              <li key={i.id}>
                <RetestRow issue={i} transition={transition} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
