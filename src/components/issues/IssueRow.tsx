// One issue in a list (card style, works at 375px and in the narrow split-view column).
"use client";

import Link from "next/link";
import type { MouseEvent } from "react";
import type { IssueListItem } from "@/lib/types";
import { issueFlags, timeAgo } from "@/lib/issue-helpers";
import { useView } from "@/lib/view-context";
import { isUnread } from "@/lib/discussion-read";
import { SEVERITY_STYLE, FlagBadge, SeverityBadge, StatusBadge } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Flag, MessageSquare } from "lucide-react";

export function IssueRow({
  issue,
  selected,
  onSelect,
  showWebsite = true,
}: {
  issue: IssueListItem;
  selected?: boolean;
  onSelect?: (e: MouseEvent<HTMLAnchorElement>) => void;
  showWebsite?: boolean;
}) {
  const { role, developer } = useView();
  const flags = issueFlags(issue).filter((f) => f !== "unassigned");
  const unread = isUnread(issue.last_comment, issue.id, role, developer?.id ?? null);
  return (
    <Link
      href={`/issues/${issue.id}`}
      onClick={onSelect}
      aria-current={selected ? "true" : undefined}
      className={`group block rounded-xl p-3 ring-1 transition-colors sm:p-4 ${
        selected ? "bg-accent-soft ring-accent" : "bg-white ring-line hover:ring-accent/50"
      }`}
    >
      <div className="flex items-start gap-3">
        <Flag aria-hidden fill="currentColor" className={`mt-1 size-4 shrink-0 ${SEVERITY_STYLE[issue.severity].flag}`} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold break-words text-ink">
            <span className="mr-1.5 font-mono font-normal text-muted">#{issue.number}</span>
            {issue.title}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={issue.status} />
            <SeverityBadge severity={issue.severity} />
            {flags.map((f) => (
              <FlagBadge key={f} kind={f} />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
            {showWebsite && issue.website && <span>{issue.website.name}</span>}
            <span className="inline-flex items-center gap-1">
              {issue.assignee ? (
                <>
                  <Avatar name={issue.assignee.name} /> {issue.assignee.name}
                </>
              ) : (
                "Unassigned"
              )}
            </span>
            <time dateTime={issue.created_at}>{timeAgo(issue.created_at)}</time>
            {issue.comment_count > 0 &&
              (unread ? (
                <span
                  className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 font-medium text-white"
                  aria-label={`New message from ${issue.last_comment?.author}`}
                >
                  <MessageSquare aria-hidden className="size-3.5" /> New from {issue.last_comment?.author}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1" aria-label={`${issue.comment_count} discussion message${issue.comment_count === 1 ? "" : "s"}`}>
                  <MessageSquare aria-hidden className="size-3.5" /> {issue.comment_count}
                </span>
              ))}
          </div>
        </div>
      </div>
    </Link>
  );
}
