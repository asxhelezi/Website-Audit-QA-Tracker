// Vertical history timeline, oldest at the top, newest marked "Latest" (SPEC S7.5).
import { ArrowRightLeft, FilePlus2, Pencil, UserMinus, UserPlus } from "lucide-react";
import type { EventType, HistoryEntry } from "@/lib/types";
import { describeHistory, formatDateTime, timeAgo } from "@/lib/issue-helpers";

const ICON: Record<EventType, typeof Pencil> = {
  created: FilePlus2,
  assigned: UserPlus,
  unassigned: UserMinus,
  status_changed: ArrowRightLeft,
  edited: Pencil,
};

export function HistorySentence({ h }: { h: HistoryEntry }) {
  const d = describeHistory(h);
  return (
    <>
      <span className="font-semibold">{d.actor}</span> {d.text}
      {d.from && (
        <>
          {" "}from <strong className="font-semibold">{d.from}</strong>
        </>
      )}
      {d.to && (
        <>
          {" "}
          {d.from ? "to " : ""}
          <strong className="font-semibold">{d.to}</strong>
        </>
      )}
    </>
  );
}

export function IssueTimeline({ history }: { history: HistoryEntry[] }) {
  return (
    <ol className="relative">
      {history.map((h, i) => {
        const Icon = ICON[h.event_type];
        const last = i === history.length - 1;
        return (
          <li key={h.id} className="relative flex gap-3 pb-5 last:pb-0">
            {!last && <span aria-hidden className="absolute top-8 bottom-0 left-4 w-px bg-line" />}
            <span className={`grid size-8 shrink-0 place-items-center rounded-full ${last ? "bg-accent text-white" : "bg-accent-soft text-accent"}`}>
              <Icon aria-hidden className="size-4" />
            </span>
            <div className="min-w-0 pt-1 text-sm">
              <p>
                <HistorySentence h={h} />
                {last && <span className="ml-2 rounded-full bg-lime px-2 py-0.5 text-[11px] font-semibold text-ink">Latest</span>}
              </p>
              {h.note && <blockquote className="mt-1.5 rounded-lg border-l-2 border-accent bg-accent-soft/60 px-3 py-2 text-ink">“{h.note}”</blockquote>}
              <time dateTime={h.created_at} title={formatDateTime(h.created_at)} className="mt-1 block text-xs text-muted">
                {timeAgo(h.created_at)} · {formatDateTime(h.created_at)}
              </time>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
