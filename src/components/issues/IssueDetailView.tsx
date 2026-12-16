// Issue tracking view (SPEC S7). Used as a full page (/issues/[id]) and as the right panel on /issues (desktop).
"use client";

import Link from "next/link";
import { ExternalLink, Pencil, Maximize2, Globe, Link2, Calendar } from "lucide-react";
import type { ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import { useView } from "@/lib/view-context";
import type { IssueDetail } from "@/lib/types";
import { getCurrentStep, historyCounts, issueFlags, formatDateTime } from "@/lib/issue-helpers";
import { ButtonLink, Card, EmptyState, ErrorState, Skeleton } from "@/components/ui";
import { CategoryBadge, FlagBadge, SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { IssueDiscussion } from "./IssueDiscussion";
import { IssueStepper } from "./IssueStepper";
import { IssueTimeline } from "./IssueTimeline";
import { StatusActions } from "./StatusActions";
import { AssignControl } from "./AssignControl";
import { useStatusTransition } from "./useTransition";

function Section({ title, children, className = "" }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={`p-4 sm:p-5 ${className}`}>
      <h2 className="mb-3 text-sm font-semibold tracking-wide text-muted uppercase">{title}</h2>
      {children}
    </Card>
  );
}

function TextBlock({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-semibold text-muted">{label}</h3>
      {value ? <p className="text-sm break-words whitespace-pre-line">{value}</p> : <p className="text-sm text-zinc-400">Not provided</p>}
    </div>
  );
}

export function IssueDetailView({ id, panel = false, onChanged }: { id: string; panel?: boolean; onChanged?: () => void }) {
  const { data, error, loading, reload } = useApi<{ data: IssueDetail }>(`/api/issues/${id}`);
  const { role } = useView();
  const refresh = () => {
    reload();
    onChanged?.();
  };
  const transition = useStatusTransition(refresh);

  if (loading && !data)
    return (
      <div role="status" aria-label="Loading issue" className="space-y-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-28" />
        <Skeleton className="h-64" />
      </div>
    );
  if (error?.status === 404) return <EmptyState title="Issue not found" text="It may have been removed, or the link is wrong." action={<ButtonLink href="/issues">Back to issues</ButtonLink>} />;
  if (error) return <ErrorState message="Couldn't load this issue. Check your connection and try again." onRetry={reload} />;
  if (!data) return null;

  const issue = data.data;
  const counts = historyCounts(issue.history);
  const flags = issueFlags(issue);
  const TitleTag = panel ? "h2" : "h1";

  return (
    <article className="space-y-4">
      {transition.element}
      {/* 1. Header */}
      <header className={panel ? "" : "mb-2"}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="mb-1 font-mono text-sm text-muted">#{issue.number}</p>
            <TitleTag className={`${panel ? "text-xl" : "text-2xl"} font-semibold tracking-tight break-words`}>{issue.title}</TitleTag>
          </div>
          <div className="flex gap-2">
            {panel && (
              <ButtonLink href={`/issues/${issue.id}`} aria-label="Open full page">
                <Maximize2 aria-hidden className="size-4" />
              </ButtonLink>
            )}
            {role === "tester" && (
              <ButtonLink href={`/issues/${issue.id}/edit`}>
                <Pencil aria-hidden className="size-4" /> Edit
              </ButtonLink>
            )}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <StatusBadge status={issue.status} />
          <SeverityBadge severity={issue.severity} />
          <CategoryBadge category={issue.category} />
          {flags.map((f) => (
            <FlagBadge key={f} kind={f} />
          ))}
          {issue.website && (
            <Link href={`/websites/${issue.website.id}`} className="inline-flex items-center gap-1 text-sm text-accent hover:underline">
              <Globe aria-hidden className="size-3.5" /> {issue.website.name}
            </Link>
          )}
        </div>
      </header>

      {/* 2. Stepper */}
      <Card className="px-3 py-5 sm:px-6">
        <IssueStepper current={getCurrentStep(issue)} reopened={counts.reopened} retestFailed={counts.retestFailed} />
      </Card>

      <div className={panel ? "space-y-4" : "grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start"}>
        <div className="space-y-4">
          {/* 3. Actions (first on mobile so the main task is near the top) */}
          <Section title="Actions" className={panel ? "" : "lg:hidden"}>
            <Actions issue={issue} transition={transition} refresh={refresh} />
          </Section>

          {/* 4. Details */}
          <Section title="Details">
            <div className="space-y-4">
              <div>
                <h3 className="mb-1 text-xs font-semibold text-muted">Page URL</h3>
                <a href={issue.page_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm break-all text-accent hover:underline">
                  {issue.page_url} <ExternalLink aria-hidden className="size-3.5 shrink-0" />
                  <span className="sr-only">(opens in new tab)</span>
                </a>
              </div>
              <TextBlock label="Description" value={issue.description} />
              <TextBlock label="Steps to reproduce" value={issue.steps_to_reproduce} />
              <div className={`grid gap-3 ${panel ? "" : "sm:grid-cols-2"}`}>
                <div className="rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-100">
                  <TextBlock label="Expected result" value={issue.expected_result} />
                </div>
                <div className="rounded-xl bg-red-50 p-3 ring-1 ring-red-100">
                  <TextBlock label="Actual result" value={issue.actual_result} />
                </div>
              </div>
              <div>
                <h3 className="mb-1 text-xs font-semibold text-muted">Evidence</h3>
                {issue.evidence_url ? (
                  <a href={issue.evidence_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm break-all text-accent hover:underline">
                    <Link2 aria-hidden className="size-3.5 shrink-0" /> {issue.evidence_url}
                    <span className="sr-only">(opens in new tab)</span>
                  </a>
                ) : (
                  <p className="text-sm text-zinc-400">No evidence link</p>
                )}
              </div>
              <dl className="grid grid-cols-1 gap-2 border-t border-line pt-3 text-xs text-muted sm:grid-cols-3">
                <div className="flex items-center gap-1">
                  <Calendar aria-hidden className="size-3.5" />
                  <dt>Created</dt>
                  <dd className="text-ink">
                    <time dateTime={issue.created_at}>{formatDateTime(issue.created_at)}</time>
                  </dd>
                </div>
                <div className="flex items-center gap-1">
                  <dt>Updated</dt>
                  <dd className="text-ink">
                    <time dateTime={issue.updated_at}>{formatDateTime(issue.updated_at)}</time>
                  </dd>
                </div>
                {issue.closed_at && (
                  <div className="flex items-center gap-1">
                    <dt>Closed</dt>
                    <dd className="text-ink">
                      <time dateTime={issue.closed_at}>{formatDateTime(issue.closed_at)}</time>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </Section>

          {panel && (
            <>
              <IssueDiscussion issueId={issue.id} onPosted={refresh} />
              <Section title="History">
                <IssueTimeline history={issue.history} />
              </Section>
            </>
          )}
        </div>

        {!panel && (
          <div className="space-y-4">
            <Section title="Actions" className="hidden lg:block">
              <Actions issue={issue} transition={transition} refresh={refresh} />
            </Section>
            <IssueDiscussion issueId={issue.id} onPosted={refresh} />
            <Section title="History">
              <IssueTimeline history={issue.history} />
            </Section>
          </div>
        )}
      </div>
    </article>
  );
}

function Actions({ issue, transition, refresh }: { issue: IssueDetail; transition: ReturnType<typeof useStatusTransition>; refresh: () => void }) {
  const { role } = useView();
  return (
    <div className="space-y-4">
      {role === "tester" ? (
        <AssignControl issue={issue} onChanged={refresh} />
      ) : (
        <div className="flex items-center gap-2 text-sm">
          <span className="text-muted">Assignee:</span>
          {issue.assignee ? (
            <>
              <Avatar name={issue.assignee.name} /> {issue.assignee.name}
            </>
          ) : (
            "Unassigned"
          )}
        </div>
      )}
      <div>
        <p className="mb-2 text-sm font-medium">Change status</p>
        <StatusActions issue={issue} pendingKey={transition.pendingKey} onStart={(t) => transition.start(issue, t)} />
      </div>
    </div>
  );
}
