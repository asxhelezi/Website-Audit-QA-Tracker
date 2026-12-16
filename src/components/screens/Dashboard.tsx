// Tester dashboard (SPEC S1). All numbers come from GET /api/dashboard (computed from saved data).
"use client";

import Link from "next/link";
import { ArrowUpRight, Bug, CircleDot, Flame, Plus, RotateCcw, UserX, Clock, Activity } from "lucide-react";
import type { ReactNode } from "react";
import { useApi } from "@/lib/use-api";
import type { DashboardStats } from "@/lib/types";
import { SEVERITIES, SEVERITY_LABELS, STATUSES, STATUS_LABELS } from "@/lib/constants";
import { timeAgo, formatDateTime } from "@/lib/issue-helpers";
import { ButtonLink, Card, EmptyState, ErrorState, PageHeader, Skeleton } from "@/components/ui";
import { STATUS_STYLE } from "@/components/ui/Badge";
import { Avatar } from "@/components/ui/Avatar";
import { Donut } from "@/components/charts/Donut";
import { BarChart } from "@/components/charts/BarChart";
import { HistorySentence } from "@/components/issues/IssueTimeline";

// Severity is an ordered scale → one hue, light to dark.
const SEVERITY_RAMP = { low: "#c6f3f9", medium: "#66d9ea", high: "#00b8d4", critical: "#00647a" } as const;

function StatCard({ href, label, value, icon, sub, tone = "light" }: { href: string; label: string; value: number; icon: ReactNode; sub?: ReactNode; tone?: "light" | "dark" | "lime" }) {
  const tones = {
    light: "bg-white ring-1 ring-line text-ink",
    dark: "bg-ink text-white",
    lime: "bg-lime text-ink",
  };
  return (
    <div className={`relative rounded-2xl p-5 ${tones[tone]}`}>
      <div className="flex items-start justify-between">
        <Link href={href} className="text-sm font-medium after:absolute after:inset-0 after:rounded-2xl hover:underline">
          {label}
        </Link>
        <span aria-hidden className={`grid size-9 place-items-center rounded-xl ${tone === "dark" ? "bg-white/10" : tone === "lime" ? "bg-ink/10" : "bg-accent-soft text-accent"}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-4xl font-semibold tracking-tight tabular-nums">{value}</p>
      {sub && <div className="relative z-10 mt-2 text-sm">{sub}</div>}
      <ArrowUpRight aria-hidden className="absolute right-5 bottom-5 size-4 opacity-50" />
    </div>
  );
}

export function Dashboard() {
  const { data, error, loading, reload } = useApi<{ data: DashboardStats }>("/api/dashboard");
  const s = data?.data;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Live totals from saved issues."
        actions={
          <ButtonLink variant="primary" href="/issues/new">
            <Plus aria-hidden className="size-4" /> Report issue
          </ButtonLink>
        }
      />
      {error ? (
        <ErrorState message="Couldn't load the dashboard. Check your connection and try again." onRetry={reload} />
      ) : loading && !s ? (
        <div role="status" aria-label="Loading dashboard" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-36" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64" />
            <Skeleton className="h-64" />
          </div>
        </div>
      ) : s ? (
        <div className="space-y-4">
          {s.total === 0 && <EmptyState icon={<Bug className="size-5" />} title="No issues yet" text="Totals show 0 until the first issue is logged." action={<ButtonLink variant="primary" href="/issues/new">Report your first issue</ButtonLink>} />}

          {/* 3 required stat cards */}
          <div className="grid gap-4 md:grid-cols-3">
            <StatCard href="/issues" label="Total issues" value={s.total} icon={<Bug className="size-4" />} tone="dark" sub={<span className="text-zinc-300">All issues ever logged</span>} />
            <StatCard href="/issues?status=unresolved" label="Unresolved issues" value={s.unresolved} icon={<CircleDot className="size-4" />} sub={<span className="text-muted">Everything except Closed</span>} />
            <StatCard
              href="/issues?status=unresolved&sort=severity"
              label="High / Critical unresolved"
              value={s.high_critical_unresolved}
              icon={<Flame className="size-4" />}
              tone="lime"
              sub={
                <span className="flex gap-3">
                  <Link href="/issues?status=unresolved&sort=severity&severity=high" className="underline-offset-2 hover:underline">
                    High: <strong>{s.high_unresolved}</strong>
                  </Link>
                  <span aria-hidden>·</span>
                  <Link href="/issues?status=unresolved&sort=severity&severity=critical" className="underline-offset-2 hover:underline">
                    Critical: <strong>{s.critical_unresolved}</strong>
                  </Link>
                </span>
              }
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_300px]">
            <Card className="p-5">
              <h2 className="font-semibold">Status overview</h2>
              <p className="mb-4 text-sm text-muted">All issues by workflow status.</p>
              <Donut
                centerLabel="issues"
                data={STATUSES.map((st) => ({ key: st, label: STATUS_LABELS[st], value: s.by_status[st], color: STATUS_STYLE[st].chart, href: `/issues?status=${st}` }))}
              />
            </Card>
            <Card className="p-5">
              <h2 className="font-semibold">Unresolved by severity</h2>
              <p className="mb-4 text-sm text-muted">How important are the open bugs?</p>
              <BarChart
                ariaLabel={`Unresolved issues by severity: ${SEVERITIES.map((sv) => `${SEVERITY_LABELS[sv]} ${s.by_severity[sv]}`).join(", ")}`}
                data={SEVERITIES.map((sv) => ({ key: sv, label: SEVERITY_LABELS[sv], value: s.by_severity[sv], color: SEVERITY_RAMP[sv], href: `/issues?status=unresolved&severity=${sv}` }))}
              />
            </Card>
            <Card className="p-5">
              <h2 className="mb-3 font-semibold">Needs attention</h2>
              <ul className="space-y-2">
                {[
                  { href: "/retest", label: "Waiting for retest", value: s.needs_retest, Icon: RotateCcw, cls: "bg-sky-50 text-sky-800" },
                  { href: "/issues?status=unresolved&assignee_id=none", label: "Unassigned", value: s.unassigned, Icon: UserX, cls: "bg-zinc-100 text-zinc-700" },
                  { href: "/issues?status=unresolved&sort=oldest", label: "Overdue high/critical", value: s.overdue, Icon: Clock, cls: "bg-red-50 text-red-700" },
                ].map(({ href, label, value, Icon, cls }) => (
                  <li key={label}>
                    <Link href={href} className="flex min-h-12 items-center gap-3 rounded-xl px-2 hover:bg-zinc-50">
                      <span aria-hidden className={`grid size-9 place-items-center rounded-lg ${cls}`}>
                        <Icon className="size-4" />
                      </span>
                      <span className="flex-1 text-sm">{label}</span>
                      <span className="text-lg font-semibold tabular-nums">{value}</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs text-muted">Overdue = High/Critical, not closed, older than 2 days.</p>
            </Card>
          </div>

          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <Activity aria-hidden className="size-4 text-accent" />
              <h2 className="font-semibold">Recent activity</h2>
            </div>
            {s.recent_activity.length === 0 ? (
              <p className="text-sm text-muted">No activity yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {s.recent_activity.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 py-3">
                    <Avatar name={a.changed_by} size="md" />
                    <div className="min-w-0 flex-1 text-sm">
                      <p>
                        <HistorySentence h={a} />{" "}
                        <span className="text-muted">on</span>{" "}
                        <Link href={`/issues/${a.issue.id}`} className="font-medium text-accent hover:underline">
                          #{a.issue.number} {a.issue.title}
                        </Link>
                      </p>
                      {a.note && <p className="mt-0.5 truncate text-muted">“{a.note}”</p>}
                    </div>
                    <time dateTime={a.created_at} title={formatDateTime(a.created_at)} className="shrink-0 text-xs text-muted">
                      {timeAgo(a.created_at)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      ) : null}
    </>
  );
}
