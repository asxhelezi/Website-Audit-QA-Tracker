// Status buttons allowed for the current view + status (from TRANSITIONS).
"use client";

import { ArrowRight, Lock } from "lucide-react";
import { transitionsFor, type Transition } from "@/lib/constants";
import { useView } from "@/lib/view-context";
import type { IssueListItem } from "@/lib/types";
import { Button } from "@/components/ui";

// Positive moves get the lime primary style, the rest are secondary.
const isForward = (t: Transition) =>
  (t.from === "open" && t.to === "in_progress") ||
  (t.from === "in_progress" && t.to === "ready_for_retest") ||
  (t.from === "ready_for_retest" && t.to === "closed");

export function useAllowedTransitions(issue: Pick<IssueListItem, "status" | "assignee_id">) {
  const { role, developerId } = useView();
  if (role === "developer" && (!developerId || issue.assignee_id !== developerId)) return { list: [] as Transition[], locked: true };
  return { list: transitionsFor(issue.status, role), locked: false };
}

export function StatusActions({
  issue,
  onStart,
  pendingKey,
  size = "md",
}: {
  issue: IssueListItem;
  onStart: (t: Transition) => void;
  pendingKey: string | null;
  size?: "sm" | "md";
}) {
  const { list, locked } = useAllowedTransitions(issue);
  const { role } = useView();

  if (locked) {
    return (
      <p className="flex items-start gap-2 rounded-lg bg-zinc-50 p-3 text-sm text-muted ring-1 ring-line">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
        {issue.assignee
          ? `Assigned to ${issue.assignee.name}. Only the assignee can update this.`
          : role === "developer"
            ? "Not assigned to you. Only the assignee can update this."
            : ""}
      </p>
    );
  }
  if (!list.length) return <p className="text-sm text-muted">No actions available for this status in your view.</p>;

  return (
    <div className={`flex flex-wrap gap-2 ${size === "sm" ? "" : ""}`}>
      {list.map((t) => (
        <Button
          key={t.to}
          variant={isForward(t) ? "primary" : "secondary"}
          onClick={() => onStart(t)}
          pending={pendingKey === `${issue.id}:${t.to}`}
          className={size === "sm" ? "!min-h-9 px-3 text-xs" : ""}
        >
          {t.label}
          {isForward(t) && <ArrowRight aria-hidden className="size-4" />}
        </Button>
      ))}
    </div>
  );
}
