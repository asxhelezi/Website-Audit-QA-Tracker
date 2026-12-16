// Small client wrappers that load data before showing a form.
"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Globe } from "lucide-react";
import { useApi } from "@/lib/use-api";
import type { IssueDetail, Website, WebsiteSummary } from "@/lib/types";
import { ButtonLink, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui";
import { IssueForm } from "@/components/issues/IssueForm";
import { IssueDetailView } from "@/components/issues/IssueDetailView";
import { WebsiteForm } from "./Websites";

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="mb-2 inline-flex min-h-8 items-center gap-1 text-sm text-muted hover:text-ink">
      <ArrowLeft aria-hidden className="size-4" /> {label}
    </Link>
  );
}

export function NewIssue() {
  const websiteId = useSearchParams().get("website_id") ?? undefined;
  const { data, error, loading, reload } = useApi<{ data: WebsiteSummary[] }>("/api/websites");
  const site = data?.data.find((w) => w.id === websiteId);
  return (
    <div className="pb-24 lg:pb-0">
      <PageHeader back={<BackLink href={site ? `/websites/${site.id}` : "/issues"} label={site ? site.name : "Issues"} />} title="Report issue" subtitle="Fields marked * are required. New issues always start as Open." />
      {error ? (
        <ErrorState message="Couldn't load websites. Check your connection and try again." onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={4} label="Loading form" />
      ) : data && data.data.length === 0 ? (
        <EmptyState icon={<Globe className="size-5" />} title="Add a website first" text="Issues belong to a website." action={<ButtonLink variant="primary" href="/websites/new">Add website</ButtonLink>} />
      ) : data ? (
        <IssueForm websites={data.data} defaultWebsiteId={site?.id} />
      ) : null}
    </div>
  );
}

export function EditIssue() {
  const { id } = useParams<{ id: string }>();
  const issue = useApi<{ data: IssueDetail }>(`/api/issues/${id}`);
  const sites = useApi<{ data: WebsiteSummary[] }>("/api/websites");
  const err = issue.error ?? sites.error;
  return (
    <div className="pb-24 lg:pb-0">
      <PageHeader back={<BackLink href={`/issues/${id}`} label="Back to issue" />} title={issue.data ? `Edit #${issue.data.data.number}` : "Edit issue"} subtitle="Status and assignee are changed on the issue page, so history stays correct." />
      {issue.error?.status === 404 ? (
        <EmptyState title="Issue not found" action={<ButtonLink href="/issues">Back to issues</ButtonLink>} />
      ) : err ? (
        <ErrorState message="Couldn't load this issue. Check your connection and try again." onRetry={() => { issue.reload(); sites.reload(); }} />
      ) : !issue.data || !sites.data ? (
        <LoadingRows rows={4} label="Loading form" />
      ) : (
        <IssueForm websites={sites.data.data} initial={issue.data.data} />
      )}
    </div>
  );
}

export function EditWebsite() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<{ data: Website }>(`/api/websites/${id}`);
  return (
    <>
      <PageHeader back={<BackLink href={`/websites/${id}`} label="Back to website" />} title="Edit website" />
      {error?.status === 404 ? (
        <EmptyState title="Website not found" action={<ButtonLink href="/websites">Back to websites</ButtonLink>} />
      ) : error ? (
        <ErrorState message="Couldn't load this website. Check your connection and try again." onRetry={reload} />
      ) : loading || !data ? (
        <LoadingRows rows={2} label="Loading form" />
      ) : (
        <WebsiteForm initial={data.data} />
      )}
    </>
  );
}

export function IssuePage() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <BackLink href="/issues" label="Issues" />
      <IssueDetailView id={id} />
    </>
  );
}
