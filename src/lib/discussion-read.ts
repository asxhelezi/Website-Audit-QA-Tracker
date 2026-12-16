// Tracks, per browser, when each viewer last looked at an issue's Discussion — same localStorage
// approach as the "View as" switch (view-context.tsx), since there's no login to key this on.
"use client";

import type { Role } from "./constants";
import type { LastComment } from "./types";

const KEY = "qa-tracker:discussion-read";

function viewerKey(role: Role, developerId: string | null) {
  return role === "developer" && developerId ? `dev:${developerId}` : "tester";
}

function readStore(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function getLastRead(issueId: string, role: Role, developerId: string | null): string | null {
  return readStore()[`${viewerKey(role, developerId)}:${issueId}`] ?? null;
}

export function markRead(issueId: string, role: Role, developerId: string | null) {
  try {
    const s = readStore();
    s[`${viewerKey(role, developerId)}:${issueId}`] = new Date().toISOString();
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    // Storage unavailable (private mode, quota): notifications just won't persist across reloads.
  }
}

// A message from the other side that arrived after this viewer last opened the thread.
export function isUnread(lastComment: LastComment, issueId: string, role: Role, developerId: string | null): boolean {
  if (!lastComment || lastComment.author_role === role) return false;
  const lastRead = getLastRead(issueId, role, developerId);
  return !lastRead || lastComment.created_at > lastRead;
}
