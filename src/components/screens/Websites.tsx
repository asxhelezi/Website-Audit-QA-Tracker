// Websites list (S2), form (S3) and detail (S4).
"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, ExternalLink, Globe, Pencil, Plus, Trash2 } from "lucide-react";
import { useApi } from "@/lib/use-api";
import { api, ApiError } from "@/lib/api-client";
import type { Website, WebsiteSummary } from "@/lib/types";
import { WebsiteInput, fieldErrorsOf } from "@/lib/validation";
import { healthScore } from "@/lib/issue-helpers";
import { useToast } from "@/components/ui/Toast";
import { Button, ButtonLink, Card, Dialog, EmptyState, ErrorState, Field, FormError, Input, LoadingRows, PageHeader, Skeleton } from "@/components/ui";
import { IssueBrowser } from "@/components/issues/IssueBrowser";

function Health({ w }: { w: WebsiteSummary }) {
  const { score, label } = healthScore(w);
  const cls = score >= 80 ? "bg-emerald-100 text-emerald-900" : score >= 50 ? "bg-amber-100 text-amber-900" : "bg-red-100 text-red-800";
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
      Health {score}/100 · {label}
    </span>
  );
}

function ExtLink({ url }: { url: string }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 break-all text-accent hover:underline">
      {url.replace(/^https?:\/\//, "")} <ExternalLink aria-hidden className="size-3.5 shrink-0" />
      <span className="sr-only">(opens in new tab)</span>
    </a>
  );
}

export function WebsitesList() {
  const { data, error, loading, reload } = useApi<{ data: WebsiteSummary[] }>("/api/websites");
  const sites = data?.data ?? [];
  return (
    <>
      <PageHeader
        title="Websites"
        subtitle="Sites you audit. Open one to see its issues."
        actions={
          <ButtonLink variant="primary" href="/websites/new">
            <Plus aria-hidden className="size-4" /> Add website
          </ButtonLink>
        }
      />
      {error ? (
        <ErrorState message="Couldn't load websites. Check your connection and try again." onRetry={reload} />
      ) : loading && !data ? (
        <LoadingRows rows={3} label="Loading websites" />
      ) : sites.length === 0 ? (
        <EmptyState icon={<Globe className="size-5" />} title="No websites yet." text="Add the first website you want to audit." action={<ButtonLink variant="primary" href="/websites/new">Add website</ButtonLink>} />
      ) : (
        <>
          {/* Desktop table */}
          <Card className="hidden overflow-hidden md:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Websites with issue counts</caption>
              <thead className="bg-zinc-50 text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3 font-medium">Name</th>
                  <th scope="col" className="px-5 py-3 font-medium">Base URL</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Unresolved</th>
                  <th scope="col" className="px-5 py-3 text-right font-medium">Total</th>
                  <th scope="col" className="px-5 py-3 font-medium">Health</th>
                  <th scope="col" className="px-5 py-3"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sites.map((w) => (
                  <tr key={w.id} className="hover:bg-zinc-50/60">
                    <th scope="row" className="px-5 py-3 text-left font-semibold">
                      <Link href={`/websites/${w.id}`} className="hover:text-accent">{w.name}</Link>
                    </th>
                    <td className="px-5 py-3"><ExtLink url={w.base_url} /></td>
                    <td className="px-5 py-3 text-right tabular-nums">{w.unresolved_issues}</td>
                    <td className="px-5 py-3 text-right tabular-nums">{w.total_issues}</td>
                    <td className="px-5 py-3"><Health w={w} /></td>
                    <td className="px-5 py-3 text-right">
                      <ButtonLink href={`/websites/${w.id}/edit`} aria-label={`Edit ${w.name}`} className="!min-h-9 px-3">
                        <Pencil aria-hidden className="size-4" /> Edit
                      </ButtonLink>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          {/* Mobile cards */}
          <ul className="space-y-2 md:hidden">
            {sites.map((w) => (
              <li key={w.id}>
                <Card className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link href={`/websites/${w.id}`} className="font-semibold hover:text-accent">{w.name}</Link>
                    <ButtonLink href={`/websites/${w.id}/edit`} aria-label={`Edit ${w.name}`} className="!min-h-11 !px-3">
                      <Pencil aria-hidden className="size-4" />
                    </ButtonLink>
                  </div>
                  <p className="mt-1 text-sm"><ExtLink url={w.base_url} /></p>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
                    <span><strong className="text-ink">{w.unresolved_issues}</strong> unresolved</span>
                    <span><strong className="text-ink">{w.total_issues}</strong> total</span>
                    <Health w={w} />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

export function WebsiteForm({ initial }: { initial?: Website }) {
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.base_url ?? "");
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const submitting = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return;
    setFormError(null);
    const parsed = WebsiteInput.safeParse({ name, base_url: url });
    if (!parsed.success) {
      const fe = fieldErrorsOf(parsed.error);
      setErrors(fe);
      formRef.current?.querySelector<HTMLElement>(`[name="${fe.name ? "name" : "base_url"}"]`)?.focus();
      return;
    }
    submitting.current = true;
    setPending(true);
    try {
      const res = initial
        ? await api<{ data: Website }>(`/api/websites/${initial.id}`, { method: "PATCH", body: parsed.data })
        : await api<{ data: Website }>("/api/websites", { method: "POST", body: parsed.data });
      toast(initial ? "Website saved" : "Website added");
      router.push(`/websites/${res.data.id}`);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.status === 409) setErrors({ base_url: [ae.message] });
      else if (ae.fieldErrors) setErrors(ae.fieldErrors);
      setFormError(ae.message);
      submitting.current = false;
      setPending(false);
    }
  }

  async function onDelete() {
    if (!initial || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await api(`/api/websites/${initial.id}`, { method: "DELETE" });
      toast("Website deleted");
      router.push("/websites");
    } catch (e) {
      setDeleteError((e as ApiError).message);
      setDeleting(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="max-w-xl">
      <Card className="space-y-4 p-4 sm:p-6">
        <Field label="Name" required error={errors.name?.[0]}>
          {(p) => <Input {...p} name="name" value={name} maxLength={100} onChange={(e) => { setName(e.target.value); setErrors((o) => ({ ...o, name: [] })); }} />}
        </Field>
        <Field label="Base URL" required error={errors.base_url?.[0]} help="Start with http:// or https://">
          {(p) => <Input {...p} name="base_url" type="url" inputMode="url" placeholder="https://example.com" value={url} onChange={(e) => { setUrl(e.target.value); setErrors((o) => ({ ...o, base_url: [] })); }} />}
        </Field>
        <FormError message={formError} />
        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
          {initial ? (
            <Button variant="ghost" className="text-red-700" onClick={() => setConfirmDelete(true)}>
              <Trash2 aria-hidden className="size-4" /> Delete website
            </Button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <Button onClick={() => router.back()} className="flex-1 sm:flex-none">Cancel</Button>
            <Button type="submit" variant="primary" pending={pending} className="flex-[2] sm:flex-none">
              {initial ? "Save changes" : "Add website"}
            </Button>
          </div>
        </div>
      </Card>
      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this website?"
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="danger" onClick={onDelete} pending={deleting} pendingText="Deleting…">Delete</Button>
          </>
        }
      >
        <p className="text-sm text-muted">Only websites without issues can be deleted. This can&apos;t be undone.</p>
        {deleteError && <div className="mt-3"><FormError message={deleteError} /></div>}
      </Dialog>
    </form>
  );
}

export function WebsiteDetail() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<{ data: WebsiteSummary }>(`/api/websites/${id}`);
  const back = (
    <Link href="/websites" className="mb-2 inline-flex min-h-8 items-center gap-1 text-sm text-muted hover:text-ink">
      <ArrowLeft aria-hidden className="size-4" /> Websites
    </Link>
  );
  if (loading && !data) return <div role="status" aria-label="Loading website" className="space-y-3"><Skeleton className="h-20" /><Skeleton className="h-24" /><LoadingRows rows={3} /></div>;
  if (error?.status === 404) return <EmptyState title="Website not found" action={<ButtonLink href="/websites">Back to websites</ButtonLink>} />;
  if (error) return <ErrorState message="Couldn't load this website. Check your connection and try again." onRetry={reload} />;
  if (!data) return null;
  const w = data.data;
  const hc = w.open_high + w.open_critical;
  return (
    <>
      <PageHeader
        back={back}
        title={w.name}
        subtitle={<ExtLink url={w.base_url} />}
        actions={
          <>
            <ButtonLink href={`/websites/${w.id}/edit`}><Pencil aria-hidden className="size-4" /> Edit</ButtonLink>
            <ButtonLink variant="primary" href={`/issues/new?website_id=${w.id}`}><Plus aria-hidden className="size-4" /> Report issue</ButtonLink>
          </>
        }
      />
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Total issues", w.total_issues],
          ["Unresolved", w.unresolved_issues],
          ["High / Critical unresolved", hc],
        ].map(([l, v]) => (
          <Card key={l as string} className="p-4">
            <p className="text-xs text-muted">{l}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{v}</p>
          </Card>
        ))}
        <Card className="flex flex-col justify-between p-4">
          <p className="text-xs text-muted">Health score</p>
          <div className="mt-1"><Health w={w} /></div>
        </Card>
      </div>
      <h2 className="mb-3 text-lg font-semibold">Issues on this website</h2>
      <IssueBrowser fixedWebsiteId={w.id} />
    </>
  );
}
