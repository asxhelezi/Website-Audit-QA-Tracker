// Create / edit issue (SPEC S6). Same Zod schema as the API, for instant inline errors.
"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, AlertTriangle, Flag } from "lucide-react";
import { CATEGORIES, CATEGORY_LABELS, SEVERITIES, SEVERITY_HELP, SEVERITY_LABELS, type Severity } from "@/lib/constants";
import { IssueCreateInput, IssueUpdateInput, fieldErrorsOf } from "@/lib/validation";
import { api, ApiError } from "@/lib/api-client";
import { useView } from "@/lib/view-context";
import { useToast } from "@/components/ui/Toast";
import type { AiSuggestion, Issue, WebsiteSummary } from "@/lib/types";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { SEVERITY_STYLE } from "@/components/ui/Badge";

type Values = {
  website_id: string;
  title: string;
  page_url: string;
  category: string;
  severity: string;
  description: string;
  steps_to_reproduce: string;
  expected_result: string;
  actual_result: string;
  evidence_url: string;
  assignee_id: string;
};

const ORDER: (keyof Values)[] = ["website_id", "title", "page_url", "category", "severity", "description", "steps_to_reproduce", "expected_result", "actual_result", "evidence_url", "assignee_id"];

function hostOf(url: string) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function IssueForm({ websites, initial, defaultWebsiteId }: { websites: WebsiteSummary[]; initial?: Issue; defaultWebsiteId?: string }) {
  const editing = !!initial;
  const router = useRouter();
  const toast = useToast();
  const { developers, actor } = useView();
  const formRef = useRef<HTMLFormElement>(null);
  const submitting = useRef(false);

  const [v, setV] = useState<Values>({
    website_id: initial?.website_id ?? defaultWebsiteId ?? "",
    title: initial?.title ?? "",
    page_url: initial?.page_url ?? "",
    category: initial?.category ?? "",
    severity: initial?.severity ?? "",
    description: initial?.description ?? "",
    steps_to_reproduce: initial?.steps_to_reproduce ?? "",
    expected_result: initial?.expected_result ?? "",
    actual_result: initial?.actual_result ?? "",
    evidence_url: initial?.evidence_url ?? "",
    assignee_id: "",
  });
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [ai, setAi] = useState<{ loading: boolean; result?: AiSuggestion; error?: string }>({ loading: false });

  const set = (k: keyof Values) => (e: { target: { value: string } }) => {
    setV((o) => ({ ...o, [k]: e.target.value }));
    if (errors[k]) setErrors((o) => ({ ...o, [k]: [] }));
  };
  const err = (k: keyof Values) => errors[k]?.[0];

  // Non-blocking warning: page URL on another domain than the website.
  const site = websites.find((w) => w.id === v.website_id);
  const pageHost = hostOf(v.page_url);
  const siteHost = site ? hostOf(site.base_url) : null;
  const domainWarning = pageHost && siteHost && pageHost !== siteHost ? `This URL is not on ${siteHost}. You can still save it.` : null;

  function focusFirst(fe: Record<string, string[]>) {
    const first = ORDER.find((k) => fe[k]?.length);
    if (first) formRef.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting.current) return; // duplicate-submit guard
    setFormError(null);

    const payload = editing ? { ...v, assignee_id: undefined } : v;
    const parsed = editing ? IssueUpdateInput.safeParse(payload) : IssueCreateInput.safeParse(payload);
    if (!parsed.success) {
      const fe = fieldErrorsOf(parsed.error);
      setErrors(fe);
      focusFirst(fe);
      return;
    }

    submitting.current = true;
    setPending(true);
    try {
      const res = editing
        ? await api<{ data: Issue }>(`/api/issues/${initial!.id}`, { method: "PATCH", body: { ...parsed.data, actor } })
        : await api<{ data: Issue }>("/api/issues", { method: "POST", body: { ...parsed.data, actor } });
      toast(editing ? "Issue updated" : `Issue #${res.data.number} reported`);
      router.push(`/issues/${res.data.id}`);
    } catch (e) {
      const ae = e as ApiError;
      if (ae.fieldErrors) {
        setErrors(ae.fieldErrors);
        focusFirst(ae.fieldErrors);
      }
      setFormError(ae.message);
      submitting.current = false;
      setPending(false);
    }
  }

  async function suggest() {
    setAi({ loading: true });
    try {
      const r = await api<{ data: AiSuggestion }>("/api/ai/suggest", { method: "POST", body: { title: v.title, description: v.description, page_url: v.page_url || null } });
      setV((o) => ({ ...o, category: r.data.category, severity: r.data.severity }));
      setErrors((o) => ({ ...o, category: [], severity: [] }));
      setAi({ loading: false, result: r.data });
    } catch {
      setAi({ loading: false, error: "Couldn't get a suggestion. Please choose yourself." });
    }
  }

  const canSuggest = v.title.trim().length >= 3 && v.description.trim().length > 0;

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <div className="space-y-5">
        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="font-semibold">What and where</h2>
          <Field label="Website" required error={err("website_id")}>
            {(p) => (
              <Select {...p} name="website_id" value={v.website_id} onChange={set("website_id")}>
                <option value="">Choose a website…</option>
                {websites.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Field label="Title" required error={err("title")} help="What + where, e.g. “Checkout button overlaps footer at 375px”">
            {(p) => <Input {...p} name="title" value={v.title} onChange={set("title")} maxLength={200} />}
          </Field>
          <Field label="Page URL" required error={err("page_url")} help={domainWarning ? undefined : "The exact page, not just the homepage."}>
            {(p) => <Input {...p} name="page_url" type="url" inputMode="url" placeholder={site ? `${site.base_url}/…` : "https://example.com/page"} value={v.page_url} onChange={set("page_url")} />}
          </Field>
          {domainWarning && !err("page_url") && (
            <p className="-mt-2 flex items-center gap-1.5 text-xs text-amber-800">
              <AlertTriangle aria-hidden className="size-3.5" /> {domainWarning}
            </p>
          )}
          <Field label="Description" required error={err("description")}>
            {(p) => <Textarea {...p} name="description" value={v.description} onChange={set("description")} maxLength={5000} />}
          </Field>
        </Card>

        <Card className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">Type and importance</h2>
            <Button variant="accent" onClick={suggest} disabled={!canSuggest} pending={ai.loading} pendingText="Thinking…" className="!min-h-9 text-xs">
              <Sparkles aria-hidden className="size-4" /> Suggest category & severity
            </Button>
          </div>
          {!canSuggest && <p className="text-xs text-muted">Fill in title and description to get an AI suggestion.</p>}
          <div aria-live="polite">
            {ai.result && (
              <p className="rounded-lg bg-accent-soft p-3 text-sm text-ink">
                <Sparkles aria-hidden className="mr-1 inline size-4 text-accent" />
                <strong>{ai.result.source === "ai" ? "AI suggestion" : "Suggestion (keyword rules)"}:</strong> {CATEGORY_LABELS[ai.result.category]} · {SEVERITY_LABELS[ai.result.severity]}. {ai.result.reason}{" "}
                <span className="text-muted">Please review before saving.</span>
              </p>
            )}
            {ai.error && <FormError message={ai.error} />}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Category" required error={err("category")}>
              {(p) => (
                <Select {...p} name="category" value={v.category} onChange={set("category")}>
                  <option value="">Choose a category…</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Severity" required error={err("severity")} help={v.severity ? SEVERITY_HELP[v.severity as Severity] : "How badly does it block users?"}>
              {(p) => (
                <Select {...p} name="severity" value={v.severity} onChange={set("severity")}>
                  <option value="">Choose a severity…</option>
                  {[...SEVERITIES].reverse().map((s) => (
                    <option key={s} value={s}>
                      {SEVERITY_LABELS[s]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
        </Card>

        <Card className="space-y-4 p-4 sm:p-6">
          <h2 className="font-semibold">Reproduce it</h2>
          <Field label="Steps to reproduce" error={err("steps_to_reproduce")} help="Numbered steps, include device / width / browser.">
            {(p) => <Textarea {...p} name="steps_to_reproduce" value={v.steps_to_reproduce} onChange={set("steps_to_reproduce")} placeholder={"1. Open …\n2. Click …"} maxLength={5000} />}
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Expected result" error={err("expected_result")}>
              {(p) => <Textarea {...p} name="expected_result" value={v.expected_result} onChange={set("expected_result")} className="min-h-20" maxLength={5000} />}
            </Field>
            <Field label="Actual result" error={err("actual_result")}>
              {(p) => <Textarea {...p} name="actual_result" value={v.actual_result} onChange={set("actual_result")} className="min-h-20" maxLength={5000} />}
            </Field>
          </div>
          <Field label="Evidence link" error={err("evidence_url")} help="Optional. Link to a screenshot or video.">
            {(p) => <Input {...p} name="evidence_url" type="url" inputMode="url" placeholder="https://…" value={v.evidence_url} onChange={set("evidence_url")} />}
          </Field>
          {!editing && (
            <Field label="Assignee" error={err("assignee_id")} help="Optional. You can assign later.">
              {(p) => (
                <Select {...p} name="assignee_id" value={v.assignee_id} onChange={set("assignee_id")}>
                  <option value="">Unassigned</option>
                  {developers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
          )}
        </Card>
      </div>

      {/* Side panel: severity guide + save (sticky at the bottom on mobile) */}
      <div className="space-y-4 lg:sticky lg:top-6">
        <Card className="hidden p-5 lg:block">
          <h2 className="mb-3 text-sm font-semibold">Severity guide</h2>
          <ul className="space-y-3">
            {[...SEVERITIES].reverse().map((s) => (
              <li key={s} className="flex gap-2 text-sm">
                <Flag aria-hidden fill="currentColor" className={`mt-0.5 size-4 shrink-0 ${SEVERITY_STYLE[s].flag}`} />
                <span>
                  <strong>{SEVERITY_LABELS[s]}</strong> — <span className="text-muted">{SEVERITY_HELP[s]}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <div className="fixed inset-x-0 bottom-14 z-20 border-t border-line bg-white/95 p-3 backdrop-blur lg:static lg:rounded-2xl lg:border-0 lg:p-5 lg:ring-1 lg:ring-line">
          <FormError message={formError} />
          <div className="mt-0 flex gap-2 lg:mt-3 lg:flex-col">
            <Button type="button" onClick={() => router.back()} className="flex-1 lg:order-2">
              Cancel
            </Button>
            <Button type="submit" variant="primary" pending={pending} className="flex-[2] lg:order-1">
              {editing ? "Save changes" : "Save issue"}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}
