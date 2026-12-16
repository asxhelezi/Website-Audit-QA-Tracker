// Data access layer. ONLY API routes import this file.
//
// Backed by Supabase (Postgres + Storage). Same function names and return shapes as the old
// in-memory store, so no screen or route needs to change.
// Needs SUPABASE_URL and SUPABASE_SECRET_KEY in .env.local (server only, never NEXT_PUBLIC_).
import "server-only";
import { createClient, type PostgrestError, type SupabaseClient } from "@supabase/supabase-js";
import { RepoError } from "./errors";
import {
  OVERDUE_DAYS,
  SEVERITIES,
  STATUSES,
  type Severity,
  type Sort,
  type Status,
  type StatusFilter,
} from "../constants";
import type {
  ActivityItem,
  Comment,
  CommentAttachment,
  DashboardStats,
  Developer,
  HistoryEntry,
  Issue,
  IssueDetail,
  IssueListItem,
  Website,
  WebsiteSummary,
} from "../types";
import type { IssueCreateInputT, WebsiteInputT } from "../validation";

// An uploaded screenshot's bytes. The bytes live in the private "screenshots" Storage bucket;
// comment_attachments.storage_path points at them.
export type AttachmentBlob = { name: string; content_type: string; bytes: ArrayBuffer };

/* ---------- client ---------- */

const BUCKET = "screenshots";

const g = globalThis as unknown as { __supabase?: SupabaseClient; __bucketReady?: Promise<void> };

function sb(): SupabaseClient {
  if (!g.__supabase) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SECRET_KEY;
    if (!url || !key) {
      throw new Error("SUPABASE_URL and SUPABASE_SECRET_KEY must be set in .env.local (then restart `npm run dev`).");
    }
    g.__supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return g.__supabase;
}

// Creates the private screenshots bucket the first time it's needed (no-op if it already exists).
function ensureBucket(): Promise<void> {
  if (!g.__bucketReady) {
    g.__bucketReady = (async () => {
      const { data } = await sb().storage.getBucket(BUCKET);
      if (data) return;
      const { error } = await sb().storage.createBucket(BUCKET, {
        public: false,
        fileSizeLimit: 5 * 1024 * 1024,
        allowedMimeTypes: ["image/png", "image/jpeg", "image/webp", "image/gif"],
      });
      if (error && !/already exists/i.test(error.message)) {
        g.__bucketReady = undefined;
        throw new Error(`Could not create the "${BUCKET}" storage bucket: ${error.message}`);
      }
    })();
  }
  return g.__bucketReady;
}

/* ---------- helpers ---------- */

const ISSUE_COLS =
  "id,number,website_id,title,page_url,category,severity,status,description,steps_to_reproduce," +
  "expected_result,actual_result,evidence_url,assignee_id,created_by,created_at,updated_at,closed_at";

const LIST_SELECT =
  `${ISSUE_COLS},website:websites(id,name),assignee:developers(id,name),` +
  "comments:issue_comments(author,author_role,created_at)";

const WEBSITE_COLS = "id,name,base_url,created_at,updated_at";

const isBadId = (e: PostgrestError | null) => e?.code === "22P02"; // not a valid uuid

// Turns a database error into the RepoError the API routes already understand.
function fail(e: PostgrestError): never {
  const text = `${e.message} ${e.details ?? ""}`;
  switch (e.code) {
    case "23505":
      if (text.includes("websites_base_url_unique")) throw new RepoError("CONFLICT", "A website with this URL already exists.");
      throw new RepoError("CONFLICT", "This already exists.");
    case "23503":
      if (text.includes("website_id")) throw new RepoError("VALIDATION_ERROR", "Choose a website.");
      if (text.includes("assignee_id")) throw new RepoError("VALIDATION_ERROR", "Choose a developer.");
      throw new RepoError("CONFLICT", "This is still used by other records.");
    case "23514": // check constraint (incl. the http_url domain)
    case "23502": // not null
    case "22001": // too long
    case "22P02": // bad uuid / bad value
      throw new RepoError("VALIDATION_ERROR", "Some fields are invalid.");
  }
  if (/STATUS_CONFLICT/.test(e.message)) throw new RepoError("CONFLICT", "This issue was updated meanwhile.");
  if (/ISSUE_NOT_FOUND/.test(e.message)) throw new RepoError("NOT_FOUND", "Issue not found.");
  if (/DEVELOPER_NOT_FOUND/.test(e.message)) throw new RepoError("VALIDATION_ERROR", "Choose a developer.");
  throw new Error(`Supabase: ${e.message}`);
}

// Reads every row, page by page (Supabase returns at most 1000 rows per request).
async function fetchAll<T>(
  page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const size = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += size) {
    const { data, error } = await page(from, from + size - 1);
    if (error) fail(error);
    out.push(...(data ?? []));
    if (!data || data.length < size) return out;
  }
}

// Drops columns that exist in the table but not in the Issue type (e.g. severity_rank).
function toIssue(r: unknown): Issue {
  const copy = { ...(r as Record<string, unknown>) };
  delete copy.severity_rank;
  return copy as unknown as Issue;
}

type CommentMeta = { author: string; author_role: "tester" | "developer"; created_at: string };

function toListItem(r: unknown): IssueListItem {
  const { website, assignee, comments, ...rest } = r as {
    website: { id: string; name: string } | null;
    assignee: { id: string; name: string } | null;
    comments: CommentMeta[] | null;
  } & Record<string, unknown>;
  const cs = comments ?? [];
  const last = cs.reduce<CommentMeta | null>((a, b) => (!a || b.created_at > a.created_at ? b : a), null);
  return {
    ...toIssue(rest),
    website: website ?? null,
    assignee: assignee ?? null,
    comment_count: cs.length,
    last_comment: last ? { author: last.author, author_role: last.author_role, created_at: last.created_at } : null,
  };
}

const sameUrl = (a: string, b: string) => a.toLowerCase().replace(/\/+$/, "") === b.toLowerCase().replace(/\/+$/, "");

async function urlTaken(baseUrl: string, exceptId?: string) {
  const { data, error } = await sb().from("websites").select("id,base_url");
  if (error) fail(error);
  return (data ?? []).some((w) => w.id !== exceptId && sameUrl(w.base_url, baseUrl));
}

async function issueExists(id: string) {
  const { data, error } = await sb().from("issues").select("id").eq("id", id).maybeSingle();
  if (isBadId(error)) return false;
  if (error) fail(error);
  return !!data;
}

/* ---------- developers ---------- */

export async function listDevelopers(): Promise<Developer[]> {
  const { data, error } = await sb().from("developers").select("id,name,email").order("name");
  if (error) fail(error);
  return data ?? [];
}

export async function getDeveloper(id: string) {
  const { data, error } = await sb().from("developers").select("id,name,email").eq("id", id).maybeSingle();
  if (isBadId(error)) return null;
  if (error) fail(error);
  return (data as Developer | null) ?? null;
}

/* ---------- websites ---------- */

export async function listWebsites(): Promise<WebsiteSummary[]> {
  const { data, error } = await sb().from("website_summary").select("*").order("name");
  if (error) fail(error);
  return (data ?? []) as WebsiteSummary[];
}

export async function getWebsite(id: string): Promise<WebsiteSummary | null> {
  const { data, error } = await sb().from("website_summary").select("*").eq("id", id).maybeSingle();
  if (isBadId(error)) return null;
  if (error) fail(error);
  return (data as WebsiteSummary | null) ?? null;
}

export async function createWebsite(input: WebsiteInputT): Promise<Website> {
  if (await urlTaken(input.base_url)) throw new RepoError("CONFLICT", "A website with this URL already exists.");
  const { data, error } = await sb().from("websites").insert(input).select(WEBSITE_COLS).single();
  if (error) fail(error);
  return data as Website;
}

export async function updateWebsite(id: string, input: Partial<WebsiteInputT>): Promise<Website> {
  if (input.base_url && (await urlTaken(input.base_url, id)))
    throw new RepoError("CONFLICT", "A website with this URL already exists.");
  const { data, error } = await sb().from("websites").update(input).eq("id", id).select(WEBSITE_COLS).maybeSingle();
  if (isBadId(error)) throw new RepoError("NOT_FOUND", "Website not found.");
  if (error) fail(error);
  if (!data) throw new RepoError("NOT_FOUND", "Website not found.");
  return data as Website;
}

export async function deleteWebsite(id: string) {
  const { data, error } = await sb().from("websites").delete().eq("id", id).select("id");
  if (isBadId(error)) throw new RepoError("NOT_FOUND", "Website not found.");
  if (error?.code === "23503") throw new RepoError("CONFLICT", "This website has issues. Close or move them first.");
  if (error) fail(error);
  if (!data?.length) throw new RepoError("NOT_FOUND", "Website not found.");
}

/* ---------- issues ---------- */

export type IssueQuery = {
  q?: string;
  website_id?: string;
  status?: StatusFilter;
  severity?: Severity;
  category?: string;
  assignee_id?: string; // "none" = unassigned
  sort?: Sort;
};

export async function listIssues(f: IssueQuery): Promise<{ data: IssueListItem[]; count: number }> {
  let query = sb().from("issues").select(LIST_SELECT, { count: "exact" });

  const q = f.q?.trim();
  if (q) query = query.ilike("title", `%${q.replace(/[\\%_]/g, (m) => "\\" + m)}%`);
  if (f.website_id) query = query.eq("website_id", f.website_id);
  if (f.status === "unresolved") query = query.neq("status", "closed");
  else if (f.status) query = query.eq("status", f.status);
  if (f.severity) query = query.eq("severity", f.severity);
  if (f.category) query = query.eq("category", f.category);
  if (f.assignee_id === "none") query = query.is("assignee_id", null);
  else if (f.assignee_id) query = query.eq("assignee_id", f.assignee_id);

  if (f.sort === "oldest") query = query.order("created_at", { ascending: true });
  else if (f.sort === "severity")
    query = query.order("severity_rank", { ascending: false }).order("created_at", { ascending: false });
  else query = query.order("created_at", { ascending: false });

  const { data, error, count } = await query.range(0, 199);
  if (isBadId(error)) return { data: [], count: 0 };
  if (error) fail(error);
  return { data: (data ?? []).map((r) => toListItem(r)), count: count ?? 0 };
}

export async function getIssue(id: string): Promise<IssueDetail | null> {
  const { data, error } = await sb().from("issues").select(LIST_SELECT).eq("id", id).maybeSingle();
  if (isBadId(error)) return null;
  if (error) fail(error);
  if (!data) return null;

  const h = await sb().from("issue_history").select("*").eq("issue_id", id).order("created_at");
  if (h.error) fail(h.error);
  return { ...toListItem(data), history: (h.data ?? []) as HistoryEntry[] };
}

export async function createIssue(input: IssueCreateInputT, createdBy: string): Promise<Issue> {
  // The "created" (and initial "assigned") history rows are written by the
  // issues_log_created trigger in the database, so they are not added here.
  const row = {
    website_id: input.website_id,
    title: input.title,
    page_url: input.page_url,
    category: input.category,
    severity: input.severity,
    description: input.description,
    steps_to_reproduce: input.steps_to_reproduce ?? null,
    expected_result: input.expected_result ?? null,
    actual_result: input.actual_result ?? null,
    evidence_url: input.evidence_url ?? null,
    assignee_id: input.assignee_id ?? null,
    created_by: createdBy,
  };
  const { data, error } = await sb().from("issues").insert(row).select(ISSUE_COLS).single();
  if (error) fail(error);
  return toIssue(data);
}

export async function updateIssue(id: string, patch: Partial<IssueCreateInputT>, changedBy: string): Promise<Issue> {
  const cur = await sb().from("issues").select(ISSUE_COLS).eq("id", id).maybeSingle();
  if (isBadId(cur.error)) throw new RepoError("NOT_FOUND", "Issue not found.");
  if (cur.error) fail(cur.error);
  if (!cur.data) throw new RepoError("NOT_FOUND", "Issue not found.");
  const i = cur.data as unknown as Record<string, unknown>;

  // Assignment goes through assignIssue (it has its own history event).
  const changes: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || k === "assignee_id") continue;
    if ((i[k] ?? null) !== (v ?? null)) changes[k] = v ?? null;
  }
  const changed = Object.keys(changes);
  if (!changed.length) return toIssue(i);

  const { data, error } = await sb().from("issues").update(changes).eq("id", id).select(ISSUE_COLS).single();
  if (error) fail(error);

  const h = await sb().from("issue_history").insert({
    issue_id: id,
    event_type: "edited",
    from_value: null,
    to_value: changed.map((c) => c.replace(/_/g, " ")).join(", "),
    changed_by: changedBy,
    note: null,
  });
  if (h.error) fail(h.error);
  return toIssue(data);
}

export async function changeIssueStatus(id: string, from: Status, to: Status, by: string, note: string | null) {
  if (!(await issueExists(id))) throw new RepoError("NOT_FOUND", "Issue not found.");
  const { data, error } = await sb().rpc("change_issue_status", {
    p_issue_id: id,
    p_from: from,
    p_to: to,
    p_changed_by: by,
    p_note: note,
  });
  if (error) fail(error);
  return toIssue(data);
}

export async function assignIssue(id: string, assigneeId: string | null, by: string, note: string | null) {
  if (!(await issueExists(id))) throw new RepoError("NOT_FOUND", "Issue not found.");
  const { data, error } = await sb().rpc("assign_issue", {
    p_issue_id: id,
    p_assignee_id: assigneeId,
    p_changed_by: by,
    p_note: note,
  });
  if (error) fail(error);
  return toIssue(data);
}

/* ---------- dashboard ---------- */

type IssueStatRow = { status: Status; severity: Severity; assignee_id: string | null; created_at: string };

export async function dashboard(): Promise<DashboardStats> {
  const all = await fetchAll<IssueStatRow>((a, b) =>
    sb().from("issues").select("status,severity,assignee_id,created_at").order("id").range(a, b),
  );
  const open = all.filter((i) => i.status !== "closed");
  const hc = open.filter((i) => i.severity === "high" || i.severity === "critical");
  const cutoff = Date.now() - OVERDUE_DAYS * 86400_000;
  const by_status = Object.fromEntries(STATUSES.map((st) => [st, all.filter((i) => i.status === st).length])) as Record<Status, number>;
  const by_severity = Object.fromEntries(SEVERITIES.map((sv) => [sv, open.filter((i) => i.severity === sv).length])) as Record<Severity, number>;

  const { data: hist, error } = await sb()
    .from("issue_history")
    .select("*, issue:issues(id,number,title)")
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) fail(error);
  const recent_activity = ((hist ?? []) as ActivityItem[]).filter((h) => h.issue);

  return {
    total: all.length,
    unresolved: open.length,
    high_critical_unresolved: hc.length,
    high_unresolved: hc.filter((i) => i.severity === "high").length,
    critical_unresolved: hc.filter((i) => i.severity === "critical").length,
    needs_retest: by_status.ready_for_retest,
    unassigned: open.filter((i) => !i.assignee_id).length,
    overdue: hc.filter((i) => new Date(i.created_at).getTime() < cutoff).length,
    by_status,
    by_severity,
    recent_activity,
  };
}

/* ---------- discussion (comments) ---------- */

export type CommentFileInput = { name: string; content_type: string; bytes: ArrayBuffer };

type AttachmentRow = { id: string; name: string; content_type: string; size_bytes: number; created_at: string };

function toAttachments(rows: AttachmentRow[] | null): CommentAttachment[] {
  return [...(rows ?? [])]
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
    .map((a) => ({ id: a.id, name: a.name, content_type: a.content_type, size: a.size_bytes }));
}

export async function listComments(issueId: string): Promise<Comment[]> {
  if (!(await issueExists(issueId))) throw new RepoError("NOT_FOUND", "Issue not found.");
  const { data, error } = await sb()
    .from("issue_comments")
    .select("id,issue_id,author,author_role,body,created_at,attachments:comment_attachments(id,name,content_type,size_bytes,created_at)")
    .eq("issue_id", issueId)
    .order("created_at");
  if (error) fail(error);
  return (data ?? []).map((c) => ({
    id: c.id,
    issue_id: c.issue_id,
    author: c.author,
    author_role: c.author_role,
    body: c.body,
    attachments: toAttachments(c.attachments as AttachmentRow[] | null),
    created_at: c.created_at,
  }));
}

export async function createComment(
  issueId: string,
  input: { author: string; author_role: "tester" | "developer"; body: string | null; files: CommentFileInput[] },
): Promise<Comment> {
  if (!(await issueExists(issueId))) throw new RepoError("NOT_FOUND", "Issue not found.");

  const { data: c, error } = await sb()
    .from("issue_comments")
    .insert({ issue_id: issueId, author: input.author, author_role: input.author_role, body: input.body })
    .select("id,issue_id,author,author_role,body,created_at")
    .single();
  if (error) fail(error);

  const attachments: CommentAttachment[] = [];
  if (input.files.length) {
    const uploaded: string[] = [];
    try {
      await ensureBucket();
      const rows = [];
      for (const f of input.files) {
        const id = crypto.randomUUID();
        const safe = f.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-100) || "image";
        const path = `${issueId}/${c.id}/${id}-${safe}`;
        const up = await sb().storage.from(BUCKET).upload(path, f.bytes, { contentType: f.content_type });
        if (up.error) throw new Error(`Upload failed: ${up.error.message}`);
        uploaded.push(path);
        rows.push({ id, comment_id: c.id, name: f.name, content_type: f.content_type, size_bytes: f.bytes.byteLength, storage_path: path });
        attachments.push({ id, name: f.name, content_type: f.content_type, size: f.bytes.byteLength });
      }
      const ins = await sb().from("comment_attachments").insert(rows);
      if (ins.error) fail(ins.error);
    } catch (e) {
      // Don't leave a half-saved comment behind.
      if (uploaded.length) await sb().storage.from(BUCKET).remove(uploaded);
      await sb().from("issue_comments").delete().eq("id", c.id);
      throw e;
    }
  }

  return { ...(c as Omit<Comment, "attachments">), attachments };
}

export async function getAttachment(id: string): Promise<AttachmentBlob | null> {
  const { data, error } = await sb()
    .from("comment_attachments")
    .select("name,content_type,storage_path")
    .eq("id", id)
    .maybeSingle();
  if (isBadId(error)) return null;
  if (error) fail(error);
  if (!data) return null;

  const file = await sb().storage.from(BUCKET).download(data.storage_path);
  if (file.error || !file.data) return null;
  return { name: data.name, content_type: data.content_type, bytes: await file.data.arrayBuffer() };
}