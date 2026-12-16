// Issues list with search + filters (SPEC S5). Filters live in the URL so refresh/links keep them.
// Desktop (≥1024px) with `split`: list on the left, selected issue on the right. Mobile: list only.
"use client";

import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bug, Search, SlidersHorizontal, X, MousePointerClick } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { useView } from "@/lib/view-context";
import type { IssueListItem, WebsiteSummary } from "@/lib/types";
import {
  SEVERITIES,
  SEVERITY_LABELS,
  STATUSES,
  STATUS_LABELS,
  type Severity,
  type Status,
} from "@/lib/constants";
import { Button, ButtonLink, EmptyState, ErrorState, LoadingRows, Select, inputCls } from "@/components/ui";
import { IssueRow } from "./IssueRow";
import { IssueDetailView } from "./IssueDetailView";

function useDebounced<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export function IssueBrowser({ fixedWebsiteId, split = false }: { fixedWebsiteId?: string; split?: boolean }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const { role } = useView();

  const status = params.get("status") ?? "";
  const severity = params.get("severity") ?? "";
  const websiteId = fixedWebsiteId ?? params.get("website_id") ?? "";
  const sort = params.get("sort") ?? "newest";
  const selected = params.get("selected");
  const assignee = params.get("assignee_id") === "none" ? "none" : ""; // from the dashboard "Unassigned" link

  const [q, setQ] = useState(params.get("q") ?? "");
  const debouncedQ = useDebounced(q, 300);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Write a set of changes into the URL (replace, so Back isn't spammed).
  function setParams(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    const s = next.toString();
    router.replace(s ? `${pathname}?${s}` : pathname, { scroll: false });
  }

  // Sync debounced search into the URL.
  useEffect(() => {
    if ((params.get("q") ?? "") !== debouncedQ.trim()) setParams({ q: debouncedQ.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  const apiQuery = useMemo(() => {
    const p = new URLSearchParams();
    if (params.get("q")) p.set("q", params.get("q")!);
    if (websiteId) p.set("website_id", websiteId);
    if (status) p.set("status", status);
    if (severity) p.set("severity", severity);
    if (sort !== "newest") p.set("sort", sort);
    if (assignee) p.set("assignee_id", assignee);
    return p.toString();
  }, [params, websiteId, status, severity, sort, assignee]);

  const { data, error, loading, reload } = useApi<{ data: IssueListItem[]; count: number }>(`/api/issues?${apiQuery}`);
  const websites = useApi<{ data: WebsiteSummary[] }>(fixedWebsiteId ? null : "/api/websites");

  const activeFilters = [!fixedWebsiteId && websiteId, status, severity, assignee].filter(Boolean).length;
  const anyActive = activeFilters > 0 || !!params.get("q");
  const websiteName = websites.data?.data.find((w) => w.id === websiteId)?.name;

  function clearFilters() {
    setQ("");
    setParams({ q: null, status: null, severity: null, website_id: null, selected: null, sort: null, assignee_id: null });
  }

  // On desktop split view, open the issue in the side panel instead of navigating.
  function onSelect(e: MouseEvent<HTMLAnchorElement>, id: string) {
    if (!split || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (window.matchMedia("(min-width: 1024px)").matches) {
      e.preventDefault();
      setParams({ selected: id });
    }
  }

  const issues = data?.data ?? [];
  const selectedId = selected && issues.some((i) => i.id === selected) ? selected : issues[0]?.id;

  // Human-readable description of what is filtered, for the no-results message.
  const filterText = [
    params.get("q") ? `'${params.get("q")}'` : null,
    !fixedWebsiteId && websiteName ? `Website: ${websiteName}` : null,
    status ? `Status: ${status === "unresolved" ? "Unresolved" : STATUS_LABELS[status as Status]}` : null,
    severity ? `Severity: ${SEVERITY_LABELS[severity as Severity]}` : null,
    assignee ? "Unassigned only" : null,
  ].filter(Boolean);

  const filterControls = (
    <>
      {!fixedWebsiteId && (
        <div>
          <label htmlFor="f-website" className="mb-1 block text-xs font-medium text-muted">
            Website
          </label>
          <Select id="f-website" value={websiteId} onChange={(e) => setParams({ website_id: e.target.value || null, selected: null })}>
            <option value="">All websites</option>
            {websites.data?.data.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div>
        <label htmlFor="f-status" className="mb-1 block text-xs font-medium text-muted">
          Status
        </label>
        <Select id="f-status" value={status} onChange={(e) => setParams({ status: e.target.value || null, selected: null })}>
          <option value="">All statuses</option>
          <option value="unresolved">Unresolved (not closed)</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="f-severity" className="mb-1 block text-xs font-medium text-muted">
          Severity
        </label>
        <Select id="f-severity" value={severity} onChange={(e) => setParams({ severity: e.target.value || null, selected: null })}>
          <option value="">All severities</option>
          {[...SEVERITIES].reverse().map((s) => (
            <option key={s} value={s}>
              {SEVERITY_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label htmlFor="f-sort" className="mb-1 block text-xs font-medium text-muted">
          Sort
        </label>
        <Select id="f-sort" value={sort} onChange={(e) => setParams({ sort: e.target.value === "newest" ? null : e.target.value })}>
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="severity">Severity (critical first)</option>
        </Select>
      </div>
    </>
  );

  const list = (
    <div>
      {loading && !data ? (
        <LoadingRows rows={6} label="Loading issues" />
      ) : error ? (
        <ErrorState message="Couldn't load issues. Check your connection and try again." onRetry={reload} />
      ) : issues.length === 0 ? (
        anyActive ? (
          <EmptyState
            icon={<Search className="size-5" />}
            title="No matching issues"
            text={
              <>
                No issues match <strong className="text-ink">{filterText.join(", ")}</strong>.
              </>
            }
            action={<Button onClick={clearFilters}>Clear filters</Button>}
          />
        ) : (
          <EmptyState
            icon={<Bug className="size-5" />}
            title="No issues logged yet"
            text="Report the first one."
            action={
              role === "tester" && (
                <ButtonLink variant="primary" href={fixedWebsiteId ? `/issues/new?website_id=${fixedWebsiteId}` : "/issues/new"}>
                  Report issue
                </ButtonLink>
              )
            }
          />
        )
      ) : (
        <ul className={`space-y-2 ${!split ? "md:grid md:grid-cols-2 md:gap-2 md:space-y-0" : ""}`} aria-busy={loading || undefined}>
          {issues.map((i) => (
            <li key={i.id}>
              <IssueRow issue={i} showWebsite={!fixedWebsiteId} selected={split && i.id === selectedId} onSelect={(e) => onSelect(e, i.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div>
      {/* Search + filters */}
      <div className="mb-4 space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <label htmlFor="f-q" className="sr-only">
              Search issues by title
            </label>
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-zinc-400" />
            <input id="f-q" type="search" className={`${inputCls} pl-9`} placeholder="Search by title…" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Button className="md:hidden" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} aria-controls="filter-panel">
            <SlidersHorizontal aria-hidden className="size-4" />
            Filters{activeFilters ? ` (${activeFilters})` : ""}
          </Button>
        </div>
        <div id="filter-panel" className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 gap-3 rounded-xl bg-white p-3 ring-1 ring-line md:grid md:bg-transparent md:p-0 md:ring-0 ${fixedWebsiteId ? "md:grid-cols-3" : "md:grid-cols-4"}`}>
          {filterControls}
        </div>
        <div className="flex min-h-8 items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm text-muted">
            {data ? (
              <>
                Showing <strong className="text-ink">{data.count}</strong> issue{data.count === 1 ? "" : "s"}
              </>
            ) : (
              " "
            )}
          </p>
          {assignee && (
            <span className="mr-auto ml-3 rounded-full bg-zinc-100 px-2 py-0.5 text-xs">Unassigned only</span>
          )}
          {anyActive && (
            <button type="button" onClick={clearFilters} className="inline-flex min-h-10 items-center gap-1 rounded-lg px-2 text-sm font-medium text-accent hover:bg-accent-soft">
              <X aria-hidden className="size-4" /> Clear filters
            </button>
          )}
        </div>
      </div>

      {split ? (
        <div className="lg:grid lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)] lg:gap-6">
          {/* overflow-y-auto forces overflow-x to clip too, so rings/shadows on the edge cards need
              real padding here (not just pr) or they get cut off against the scrollbar. */}
          <div className="lg:max-h-[calc(100dvh-14rem)] lg:overflow-y-auto lg:p-2">{list}</div>
          <aside aria-label="Selected issue" className="hidden lg:block">
            <div className="sticky top-6 max-h-[calc(100dvh-3rem)] overflow-y-auto rounded-2xl bg-canvas p-2">
              {selectedId ? (
                <IssueDetailView key={selectedId} id={selectedId} panel onChanged={reload} />
              ) : (
                !loading && <EmptyState icon={<MousePointerClick className="size-5" />} title="Select an issue" text="Its details, actions and history show here." />
              )}
            </div>
          </aside>
        </div>
      ) : (
        list
      )}
    </div>
  );
}

