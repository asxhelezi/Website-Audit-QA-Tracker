// App-wide "you have messages from…" toast, so a developer (or tester) finds out about a new
// Discussion reply even while browsing somewhere other than that issue's chat.
// Polls the issues already scoped to this viewer (same endpoint My work/Issues use) every 15s —
// simple and consistent with the rest of the app, which has no login/session to push through.
"use client";

import { useEffect, useRef } from "react";
import { api } from "@/lib/api-client";
import { useView } from "@/lib/view-context";
import { getLastRead } from "@/lib/discussion-read";
import { COMMENT_REFRESH_MS } from "@/lib/constants";
import { useToast } from "@/components/ui/Toast";
import type { IssueListItem } from "@/lib/types";

export function DiscussionNotifier() {
  const { ready, role, developerId } = useView();
  const toast = useToast();
  const seen = useRef<Map<string, string>>(new Map()); // issueId -> last_comment.created_at we've already notified about
  const baselined = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (role === "developer" && !developerId) return;
    const path = role === "developer" ? `/api/issues?assignee_id=${developerId}` : "/api/issues?sort=newest";

    seen.current = new Map();
    baselined.current = false;

    async function poll() {
      let issues: IssueListItem[];
      try {
        const res = await api<{ data: IssueListItem[] }>(path);
        issues = res.data;
      } catch {
        return; // transient network error; just try again next tick
      }
      for (const issue of issues) {
        const lc = issue.last_comment;
        if (!lc || lc.author_role === role) continue;
        const already = seen.current.get(issue.id);
        if (already === lc.created_at) continue;
        seen.current.set(issue.id, lc.created_at);
        if (!baselined.current) continue; // don't toast about messages that already existed on first load
        const lastRead = getLastRead(issue.id, role, developerId);
        if (lastRead && lc.created_at <= lastRead) continue; // already read (e.g. the thread is open right now)
        toast(`New message from ${lc.author} on #${issue.number} ${issue.title}`);
      }
      baselined.current = true;
    }

    void poll();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") void poll();
    }, COMMENT_REFRESH_MS);
    return () => clearInterval(t);
  }, [ready, role, developerId, toast]);

  return null;
}
