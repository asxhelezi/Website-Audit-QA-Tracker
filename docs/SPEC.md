# Website Audit & QA Tracker: Build Spec

> **What this is:** the complete build plan for the QA Tracker prototype (assignment 14–18 Dec 2026).
> **Who reads it:** Claude Code (to build) and me (to check and test).
> **Golden rule:** build one step at a time (Section 11), test that step, commit, then move on.

---

## Contents

1. [How to use this doc with Claude Code](#1-how-to-use-this-doc-with-claude-code)
2. [Project summary](#2-project-summary)
3. [Tech stack and key decisions](#3-tech-stack-and-key-decisions)
4. [Out of scope (do NOT build)](#4-out-of-scope-do-not-build)
5. [Domain rules: categories, severity, statuses, workflow](#5-domain-rules)
6. [Roles and user journeys](#6-roles-and-user-journeys)
7. [Screens](#7-screens)
8. [UI rules: states, accessibility, mobile](#8-ui-rules)
9. [Data model (SQL schema + seed)](#9-data-model)
10. [API endpoints and validation](#10-api-endpoints-and-validation)
11. [Folder structure](#11-folder-structure)
12. [Build order, mapped to the 5 days](#12-build-order)
13. [Test cases](#13-test-cases)
14. [Extras (only after core works)](#14-extras-only-after-core-works)
15. [Thursday audit: how to log good issues](#15-thursday-audit-how-to-log-good-issues)
16. ["Where do I change X?" cheat sheet](#16-where-do-i-change-x)
17. [README template and Definition of Done checklist](#17-readme-template-and-definition-of-done)
18. [Known limitations](#18-known-limitations)

---

## 1. How to use this doc with Claude Code

**Setup (once):**

1. Create an empty project folder and open Claude Code in it.
2. Save this file as `docs/SPEC.md` inside the folder.
3. Create a file `CLAUDE.md` in the folder root with this content, so Claude Code always follows the rules:

```markdown
# Project rules
- The full spec is in docs/SPEC.md. Read the relevant section before every task.
- Build ONLY the step I ask for (Section 12 of the spec). Do not start the next step.
- After each step: tell me exactly how to test it (URLs to open, clicks, curl commands), then stop.
- Screens never call Supabase directly. Screens call our own /api routes; only API routes use Supabase.
- All enums, labels and transitions live in src/lib/constants.ts. All Zod schemas live in src/lib/validation.ts.
- Never put secrets in code or commits. Secrets go in .env.local only. Keep .env.example up to date (no real values).
- Every form and list needs loading, empty, error and validation states (Section 8).
- Keep components small and readable. I am a beginner: explain anything non-obvious in a short comment.
- Suggest a meaningful git commit message at the end of each step.
```

**For each step, paste a prompt like this:**

> Read docs/SPEC.md. Do **Step 5 (Websites screens)** from Section 12 only. When done, give me the test checklist for this step and a commit message, then stop.

**After each step:**

1. Run the app (`npm run dev`) and do the "Done when" checks listed for that step.
2. If something fails, paste the exact error text into Claude Code: "Step 5 check 2 fails, here is the error: ...".
3. When all checks pass: `git add . && git commit -m "<message>"` and push.

**Design:** this spec does not fix colours, fonts or layout style. When you have Dribbble references, give Claude Code a screenshot and say:

> Restyle the app to match this reference. Keep every label, state (loading/empty/error/validation), accessibility rule and behaviour from docs/SPEC.md. Change styling only.

**Never paste** your `.env.local`, Supabase secret key or private client data into any chat.

---

## 2. Project summary

An internal web app where a software team can:

- register **websites** (name + base URL),
- log **issues** found on those websites (technical and visual),
- **assign** issues to developers (fictional, seeded),
- move issues through a QA **workflow** (Open → In progress → Ready for retest → Closed, with reopen),
- **track** every status and assignment change in a history timeline,
- see a **dashboard** of totals calculated from the database.

There is no login. A **"View as"** switch in the header shows either the **Tester view** or the **Developer view** (requested by the project lead).

---

## 3. Tech stack and key decisions

| Area | Choice | Why |
|---|---|---|
| Framework | **Next.js (App Router) + React + TypeScript** | Preferred in the brief; one project for frontend and API. |
| Styling | **Tailwind CSS** (comes with `create-next-app`) | Fast to restyle later from Dribbble references. Component library (e.g. shadcn/ui) is optional. |
| Database | **Supabase (hosted Postgres)** | Real Postgres with a web dashboard, free tier, easy for a second person to set up. |
| Backend | **Next.js API routes** (`src/app/api/**/route.ts`) | The UI talks only to our API. API routes talk to Supabase server-side. |
| Validation | **Zod** in the API **and** DB constraints (NOT NULL, CHECK, FK) | Brief requires backend enforcement; DB is the last safety net. Forms reuse the same Zod schemas for instant feedback. |
| DB access | `@supabase/supabase-js` with the **secret / service_role key, server only** | Key never reaches the browser. Row Level Security is ON with no policies, so the public key can read nothing. |
| Status changes | **Postgres functions** (`change_issue_status`, `assign_issue`) | Updates the issue and writes history in one transaction, so history can never be missing. (Good "problem I solved" for the demo.) |
| Data fetching in UI | Client components calling `fetch('/api/...')` via a small helper | Simple, and makes loading/error states explicit. |
| Filters | Stored in the **URL query string** | Refresh keeps your filters; links are shareable. |

> ⚠️ The brief says: confirm the stack with the project lead before building. Do that on Monday.

**Environment variables** (`.env.example`, committed, no real values):

```bash
# Supabase > Project Settings > API
SUPABASE_URL=https://your-project-ref.supabase.co
# Use the "secret" key (or legacy "service_role" key). SERVER ONLY. Never prefix with NEXT_PUBLIC_.
SUPABASE_SECRET_KEY=your-secret-key-here

# Optional, only for the AI suggest extra (Section 14), only if the lead approves
# AI_API_KEY=
```

Real values go in `.env.local` (already git-ignored by Next.js).

---

## 4. Out of scope (do NOT build)

- Login, passwords, permissions or real roles. "View as" is only a UI switch.
- Automated scanning of websites, crawling, or PageSpeed calls.
- Screenshot uploads (use the optional **evidence link** field instead).
- Production deployment or writes to any real client system.
- Any extra in Section 14 before every core step passes its checks.

---

## 5. Domain rules

### 5.1 Allowed values (single source of truth: `src/lib/constants.ts`)

Stored value → label shown in UI:

| Field | Stored values (DB + API) | UI labels |
|---|---|---|
| `category` | `ui_ux`, `responsiveness`, `functionality`, `performance`, `seo`, `accessibility`, `other` | UI/UX, Responsiveness, Functionality, Performance, SEO, Accessibility, Other |
| `severity` | `low`, `medium`, `high`, `critical` | Low, Medium, High, Critical |
| `status` | `open`, `in_progress`, `ready_for_retest`, `closed` | Open, In progress, Ready for retest, Closed |

- New issues are **always** created as `open` (API ignores any `status` sent on create; DB default is `open`).
- **Unresolved** = any status except `closed`.

### 5.2 Required fields

| Entity | Required | Optional |
|---|---|---|
| Website | name, base URL (valid http/https) | – |
| Issue | website, title, page URL (valid http/https), category, severity, description | steps to reproduce, expected result, actual result, evidence link (valid http/https if given), assignee |

### 5.3 Status workflow (bug lifecycle)

```
            Start work                Ready for retest              Retest passed
  ┌──────┐ ───────────▶ ┌─────────────┐ ───────────▶ ┌──────────────────┐ ───────────▶ ┌────────┐
  │ Open │              │ In progress │              │ Ready for retest │              │ Closed │
  └──────┘ ◀─────────── └─────────────┘ ◀─────────── └──────────────────┘              └────────┘
     ▲      Move back                     Retest failed (note required)                    │
     │                                                                                     │
     └──────────────────────────────── Reopen (note required) ────────────────────────────┘
     Open ──── Close without fix (duplicate / won't fix, note required) ────▶ Closed
```

**Allowed transitions** (put this table in `constants.ts` as `TRANSITIONS`; the API rejects anything else with **422**):

| From | To | Button label | Who can do it | Note |
|---|---|---|---|---|
| open | in_progress | Start work | Developer (own issue), Tester | optional |
| open | closed | Close without fix | Tester | **required** |
| in_progress | ready_for_retest | Ready for retest | Developer (own issue), Tester | optional ("what I fixed") |
| in_progress | open | Move back to Open | Developer (own issue), Tester | optional |
| ready_for_retest | closed | Retest passed: Close | Tester | optional |
| ready_for_retest | in_progress | Retest failed | Tester | **required** |
| closed | open | Reopen | Tester | **required** |

"Developer (own issue)" = the issue's assignee is the developer selected in the header. Since there is no login this is a consistency rule, not security.

### 5.4 History (tracking)

Every one of these writes a row to `issue_history`:

| Event | `event_type` | from → to |
|---|---|---|
| Issue created | `created` | null → `open` |
| Assigned / reassigned | `assigned` | old dev name (or null) → new dev name |
| Unassigned | `unassigned` | old dev name → null |
| Status change | `status_changed` | old status → new status |
| Content edited | `edited` | null → list of changed fields, e.g. "title, severity" |

Each row also stores `changed_by` ("QA Tester" or the developer's name), optional `note`, and `created_at`.

---

## 6. Roles and user journeys

### 6.1 The "View as" switch

- Header shows: **View as: [Tester ▾]**. Options: Tester, Developer.
- When Developer is chosen, a second dropdown appears: **Developer: [Elira Dano ▾]** (list from `GET /api/developers`).
- Choice is saved in `localStorage` (read it in `useEffect` to avoid hydration mismatch) and shared via a React context `ViewContext`.
- `changed_by` sent to the API: `{ role: "tester" }` or `{ role: "developer", developer_id }`. The API turns this into the display name ("QA Tester" / developer name).
- `/` redirects to `/dashboard` (Tester) or `/my-issues` (Developer).

### 6.2 Tester journey (main demo flow)

1. Open **Dashboard** → see totals.
2. **Websites** → Add website (name + URL) → open it.
3. On the website page → **Report issue** (website pre-selected) → fill form → Save → lands on issue detail (status Open, stepper on "Reported").
4. **Assign** to a developer → stepper moves to "Assigned", timeline shows "Assigned to Elira Dano".
5. Switch **View as → Developer → Elira Dano** → **My issues** shows it under "To do" → **Start work** → later **Ready for retest** with note "Fixed z-index".
6. Switch back to Tester → **Needs retest** shows it → **Retest passed: Close** (or **Retest failed** with a note).
7. If the bug comes back → open issue → **Reopen** with note.
8. **Issues** list → search + filters → count updates; refresh the page → filters and data are still there.
9. Dashboard numbers reflect all of the above.

### 6.3 Developer journey

1. View as Developer → pick name.
2. **My issues**: counters + groups **To do** (open) / **Working on** (in progress) / **Waiting for retest** / **Done** (closed, collapsed).
3. Click an issue → read details, steps, expected vs actual, evidence → **Start work** → **Ready for retest** (+ note).
4. **Board** → see own issues as columns (toggle to see all).

---

## 7. Screens

Navigation: Tester sees **Dashboard, Websites, Issues, Needs retest, Board**. Developer sees **My issues, Board**. (Tester URLs are still reachable by URL in Developer view; see Known limitations.)

| # | Route | View | Purpose |
|---|---|---|---|
| S1 | `/dashboard` | Tester | Totals from DB |
| S2 | `/websites` | Tester | List websites |
| S3 | `/websites/new`, `/websites/[id]/edit` | Tester | Add / edit website |
| S4 | `/websites/[id]` | Tester | Website detail + its issues |
| S5 | `/issues` | Tester | Search, filter, count all issues |
| S6 | `/issues/new`, `/issues/[id]/edit` | Tester | Create / edit issue |
| S7 | `/issues/[id]` | Both | Issue detail: stepper, actions, timeline |
| S8 | `/retest` | Tester | "Needs retest" list |
| S9 | `/board` | Both | Kanban board |
| S10 | `/my-issues` | Developer | My issues grouped by stage |

### S1 Dashboard
- **Required cards:** Total issues · Unresolved issues (not Closed) · High/Critical unresolved. All from `GET /api/dashboard` (SQL counts, never hard-coded).
- Also: Needs retest (count, links to `/retest`).
- Each card links to the Issues list: Total → `/issues`, Unresolved → `/issues?status=unresolved`, High/Critical → `/issues?status=unresolved&sort=severity`. The High/Critical card also shows the split "High: 3 · Critical: 2", each a link (`&severity=high` / `&severity=critical`).
- Recent activity: last 10 history events across all issues ("Elira Dano moved #12 to Ready for retest · 5 min ago").
- States: skeleton cards while loading; error banner with Retry; if 0 issues, cards show 0 and a "Report your first issue" button.

### S2 Websites list
- Columns (cards on mobile): Name · Base URL (opens in new tab, `rel="noopener noreferrer"`) · Unresolved issues · Total issues · (Health score, extra) · Edit.
- Button **Add website**.
- Empty state: "No websites yet. Add the first website you want to audit." + button.

### S3 Website form (new/edit)
- Fields: Name, Base URL (placeholder `https://example.com`).
- Inline errors from Zod; server errors shown too (e.g. 409 "A website with this URL already exists").
- Save button disabled + "Saving…" while pending. On success → website detail.
- Delete (edit page, optional): only if it has no issues; otherwise API returns 409 and UI says "This website has issues. Close or move them first." Confirm with an in-page dialog (not `window.confirm`).

### S4 Website detail
- Header: name, URL link, Edit button, small stats (total / unresolved / high+critical unresolved).
- **Report issue** button → `/issues/new?website_id=<id>`.
- Issue list component (same as S5) with website filter fixed.

### S5 Issues list
- **Search by title** (debounced 300 ms) + **filters: Website, Status, Severity** (each has "All"). All combine (AND).
  - Status filter also has the option **Unresolved** (= not closed) for dashboard links.
- **Count:** "Showing 7 issues" (live region, `aria-live="polite"`).
- **Clear filters** button when any filter/search is active.
- Sort: Newest (default) · Severity (critical first).
- Each row: `#number` · Title · Website · Severity badge · Status badge · Assignee (or "Unassigned") · Created date · (flags, extra).
- **No-results state** (meaningful): "No issues match **'checkout'** with Status: Closed, Severity: Critical." + **Clear filters** button. Different from "no issues at all yet" state ("No issues logged yet. Report the first one.").
- All filters live in the URL (`/issues?q=checkout&status=open&severity=high&website_id=...`).

### S6 Issue form (create/edit)
- Fields in this order: Website (select) · Title · Page URL · Category (select) · Severity (select, with short help text from Section 15) · Description · Steps to reproduce · Expected result · Actual result · Evidence link (optional) · Assignee (select, optional, "Unassigned" default; create only).
- Required fields marked with `*` and "(required)" in the label for screen readers.
- Create: on success → issue detail. Edit: shows the same form prefilled; status and assignee are **not** edited here (they have their own actions on the detail page so history is correct).
- Nice-to-have: non-blocking warning if page URL's domain differs from the website's domain ("This URL is not on shop.northwind.example. Save anyway?").

### S7 Issue detail (tracking page)
Top to bottom:

1. **Header:** `#12` title, status badge, severity badge, category, website link, Edit button.
2. **Horizontal stepper:** Reported → Assigned → In progress → Retest → Closed.
   - Current step derived from the issue:
     | Issue state | Current step |
     |---|---|
     | open, no assignee | 1 Reported |
     | open, has assignee | 2 Assigned |
     | in_progress | 3 In progress |
     | ready_for_retest | 4 Retest |
     | closed | 5 Closed (all steps complete) |
   - Earlier steps show a check icon, current is highlighted with `aria-current="step"`, later steps muted.
   - If history has a reopen or a failed retest, show a small badge "Reopened ×1" / "Retest failed ×1".
   - **Mobile (375px):** icons only, connected by a line, with one text line under it: "Step 3 of 5 · In progress". Each icon has an accessible name (`aria-label` / visually hidden text).
3. **Actions panel** (buttons depend on view + status, from `TRANSITIONS`):
   - Tester: Assign / Reassign / Unassign (select + Save) and allowed status buttons.
   - Developer: status buttons only, and only if the issue is assigned to them; otherwise text "Assigned to Marco Bellini. Only the assignee can update this."
   - When the transition needs a note → small dialog with a required textarea. Optional note → same dialog, textarea optional.
4. **Details:** Page URL (link), Description, Steps to reproduce (keep line breaks), Expected, Actual (side by side on desktop, stacked on mobile), Evidence link, Created / Updated dates.
5. **Vertical timeline** from `issue_history`, oldest at top, newest at bottom (marked "Latest"):
   - Each entry: icon per event type, sentence ("Elira Dano moved this from **In progress** to **Ready for retest**"), note shown as a quote, relative time with exact time in a `<time dateTime>` element.
   - Same layout on mobile.

### S8 Needs retest
- List of `ready_for_retest` issues, oldest first (waiting longest).
- Each row: #, title, website, assignee, "waiting 2 days", the developer's latest note, buttons **Retest passed: Close** and **Retest failed** (opens note dialog).
- Empty: "Nothing waiting for retest. 🎉"

### S9 Board
- Columns = statuses (Open, In progress, Ready for retest, Closed), each with a count.
- Toggle **Group by: Status | Category**. In Category mode columns are the 7 categories; cards still show status.
- Card: #, title, website, severity badge, assignee, and **move buttons** for allowed next statuses (e.g. "→ In progress"). Drag and drop is optional and must not be the only way.
- Developer view: shows own issues by default, toggle "All issues".
- Filters: website and severity (optional).
- **Mobile:** one column at a time, chosen with tabs that show counts ("Open 4 | In progress 2 | …").

### S10 My issues (Developer)
- Counters row: To do · Working on · Waiting for retest · Done.
- Groups (sections, tabs on mobile): **To do** (open), **Working on** (in_progress), **Waiting for retest** (ready_for_retest), **Done** (closed, collapsed by default).
- Card quick action: "Start work" / "Ready for retest".
- If no developer selected: "Choose your name in the header to see your issues."
- Empty: "No issues assigned to you."

---

## 8. UI rules

Apply to every screen. Claude Code should build these as shared components first (Step 4).

### 8.1 States (all required)
| State | What to show |
|---|---|
| Loading | Skeleton rows/cards (not a blank page). Buttons show "Saving…" and are disabled. |
| Empty | Specific message + next action button (see each screen). |
| Error (load) | Banner: "Couldn't load issues. Check your connection and try again." + **Retry** button. Never show stack traces or raw DB errors. |
| Error (save) | Message near the form/button with the API message; form keeps the user's input. |
| Validation | Inline message under each invalid field, field gets `aria-invalid="true"` and `aria-describedby` pointing to the message. Focus moves to the first invalid field on submit. |
| Success | Navigate to the result, or short toast "Status changed to Ready for retest". |

### 8.2 Duplicate-submit prevention
- Submit buttons are disabled while the request is pending, and the submit handler ignores calls while `isSubmitting` is true.
- Status changes send the expected current status (`from`); if it already changed, the API returns 409 and the UI says "This issue was updated meanwhile. Refreshed to the latest version." and reloads it.

### 8.3 Accessibility
- Every input has a visible `<label>`. Icon-only buttons have `aria-label`.
- Status/severity are shown as **text badges**, not colour only.
- Keyboard: everything reachable with Tab, visible focus ring, dialogs trap focus and close on Esc.
- Board works with buttons (no drag required).
- Colour contrast at least WCAG AA.
- Semantic HTML: `<nav>`, `<main>`, `<h1>` per page, `<table>` with `<th scope>` on desktop lists.
- `<html lang="en">`, page `<title>` per route ("Issues · QA Tracker").

### 8.4 Mobile (375px) decisions
- **Bottom tab bar** with icon + short label for the main sections (Tester: Dashboard, Websites, Issues, Retest, Board; Developer: My issues, Board). Desktop uses a sidebar or top nav.
- Header stays slim: app name + compact "View as" select (developer name select underneath when needed).
- Lists turn into **cards** (no wide tables). No horizontal page scrolling at 375px.
- Search is always visible; filters open in a **"Filters (2)"** panel that shows how many are active.
- Forms are one column, full-width inputs, primary button sticky at the bottom.
- Stepper is icon-only with "Step X of 5" text; timeline stays vertical.
- Board shows one column at a time via tabs.
- Touch targets at least 44×44px; no actions that only appear on hover.

### 8.5 Design
Open on purpose: colours, fonts, spacing and look will come from Dribbble references later. Until then use a clean neutral Tailwind look. Keep badge colours in one place (`src/components/ui/Badge.tsx`) so restyling is easy.

---

## 9. Data model

Two files: `supabase/schema.sql` (tables, constraints, functions) and `supabase/seed.sql` (fictional sample data). Run both in **Supabase → SQL Editor** (schema first, then seed).

### 9.1 Tables overview

```
developers 1 ──── * issues * ──── 1 websites
                       │
                       1
                       │
                       * issue_history
```

| Table | Key columns |
|---|---|
| `developers` | id, name, email |
| `websites` | id, name, base_url, created_at, updated_at |
| `issues` | id, number (#12), website_id, title, page_url, category, severity, status, description, steps_to_reproduce, expected_result, actual_result, evidence_url, assignee_id, created_by, created_at, updated_at, closed_at |
| `issue_history` | id, issue_id, event_type, from_value, to_value, changed_by, note, created_at |

### 9.2 `supabase/schema.sql`

```sql
-- QA Tracker schema
-- WARNING: re-running this file DROPS all tables and data.

drop view if exists dashboard_stats;
drop view if exists website_summary;
drop table if exists issue_history cascade;
drop table if exists issues cascade;
drop table if exists websites cascade;
drop table if exists developers cascade;
drop domain if exists http_url cascade;

-- A text type that only accepts http(s) URLs with a dotted host, e.g. https://shop.example.com/page
-- Keep this regex in sync with URL_REGEX in src/lib/validation.ts
create domain http_url as text
  check (value ~* '^https?://[^[:space:]/?#]+\.[^[:space:]/?#]+([/?#][^[:space:]]*)?$'
         and length(value) <= 2048);

create table developers (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 100),
  email      text not null unique,
  created_at timestamptz not null default now()
);

create table websites (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(trim(name)) between 1 and 100),
  base_url   http_url not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index websites_base_url_unique on websites (lower(base_url));

create table issues (
  id                  uuid primary key default gen_random_uuid(),
  number              int generated always as identity unique,   -- human-friendly #12
  website_id          uuid not null references websites(id) on delete restrict,
  title               text not null check (length(trim(title)) between 3 and 200),
  page_url            http_url not null,
  category            text not null check (category in
                        ('ui_ux','responsiveness','functionality','performance','seo','accessibility','other')),
  severity            text not null check (severity in ('low','medium','high','critical')),
  severity_rank       smallint generated always as (
                        case severity when 'critical' then 4 when 'high' then 3
                                      when 'medium' then 2 else 1 end) stored,
  status              text not null default 'open'
                        check (status in ('open','in_progress','ready_for_retest','closed')),
  description         text not null check (length(trim(description)) between 1 and 5000),
  steps_to_reproduce  text check (length(steps_to_reproduce) <= 5000),
  expected_result     text check (length(expected_result) <= 5000),
  actual_result       text check (length(actual_result) <= 5000),
  evidence_url        http_url,                                    -- optional
  assignee_id         uuid references developers(id) on delete set null,
  created_by          text not null default 'QA Tester',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  closed_at           timestamptz,
  check ((status = 'closed') = (closed_at is not null))
);
create index issues_website_idx  on issues (website_id);
create index issues_status_idx   on issues (status);
create index issues_severity_idx on issues (severity);
create index issues_assignee_idx on issues (assignee_id);

create table issue_history (
  id          uuid primary key default gen_random_uuid(),
  issue_id    uuid not null references issues(id) on delete cascade,
  event_type  text not null check (event_type in
                ('created','status_changed','assigned','unassigned','edited')),
  from_value  text,
  to_value    text,
  changed_by  text not null check (length(trim(changed_by)) > 0),
  note        text check (length(note) <= 2000),
  created_at  timestamptz not null default now()
);
create index issue_history_issue_idx on issue_history (issue_id, created_at);

-- updated_at maintenance
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;
create trigger websites_updated_at before update on websites
  for each row execute function set_updated_at();
create trigger issues_updated_at before update on issues
  for each row execute function set_updated_at();

-- Log "created" (and initial assignment) automatically, in the same transaction as the insert
create or replace function log_issue_created() returns trigger language plpgsql as $$
declare v_name text;
begin
  insert into issue_history (issue_id, event_type, from_value, to_value, changed_by)
  values (new.id, 'created', null, new.status, new.created_by);
  if new.assignee_id is not null then
    select name into v_name from developers where id = new.assignee_id;
    insert into issue_history (issue_id, event_type, from_value, to_value, changed_by)
    values (new.id, 'assigned', null, v_name, new.created_by);
  end if;
  return new;
end $$;
create trigger issues_log_created after insert on issues
  for each row execute function log_issue_created();

-- Change status + write history atomically.
-- p_from must equal the current status, otherwise STATUS_CONFLICT (someone changed it meanwhile).
-- Which transitions are allowed is checked in the API (TRANSITIONS in constants.ts).
create or replace function change_issue_status(
  p_issue_id uuid, p_from text, p_to text, p_changed_by text, p_note text default null)
returns issues language plpgsql as $$
declare v_row issues;
begin
  update issues
     set status = p_to,
         closed_at = case when p_to = 'closed' then now() else null end
   where id = p_issue_id and status = p_from
  returning * into v_row;

  if not found then
    raise exception 'STATUS_CONFLICT';
  end if;

  insert into issue_history (issue_id, event_type, from_value, to_value, changed_by, note)
  values (p_issue_id, 'status_changed', p_from, p_to, p_changed_by, nullif(trim(coalesce(p_note, '')), ''));
  return v_row;
end $$;

-- Assign / reassign / unassign (p_assignee_id null) + write history atomically.
create or replace function assign_issue(
  p_issue_id uuid, p_assignee_id uuid, p_changed_by text, p_note text default null)
returns issues language plpgsql as $$
declare v_old uuid; v_old_name text; v_new_name text; v_row issues;
begin
  select assignee_id into v_old from issues where id = p_issue_id for update;
  if not found then raise exception 'ISSUE_NOT_FOUND'; end if;

  if v_old is not distinct from p_assignee_id then
    select * into v_row from issues where id = p_issue_id;
    return v_row;                               -- nothing changed, no history row
  end if;

  if p_assignee_id is not null then
    select name into v_new_name from developers where id = p_assignee_id;
    if not found then raise exception 'DEVELOPER_NOT_FOUND'; end if;
  end if;
  select name into v_old_name from developers where id = v_old;

  update issues set assignee_id = p_assignee_id where id = p_issue_id returning * into v_row;

  insert into issue_history (issue_id, event_type, from_value, to_value, changed_by, note)
  values (p_issue_id,
          case when p_assignee_id is null then 'unassigned' else 'assigned' end,
          v_old_name, v_new_name, p_changed_by, nullif(trim(coalesce(p_note, '')), ''));
  return v_row;
end $$;

-- Per-website counts (used by websites list/detail and health score)
create view website_summary with (security_invoker = true) as
select w.*,
  count(i.id)::int                                                              as total_issues,
  count(i.id) filter (where i.status <> 'closed')::int                          as unresolved_issues,
  count(i.id) filter (where i.status <> 'closed' and i.severity = 'critical')::int as open_critical,
  count(i.id) filter (where i.status <> 'closed' and i.severity = 'high')::int     as open_high,
  count(i.id) filter (where i.status <> 'closed' and i.severity = 'medium')::int   as open_medium,
  count(i.id) filter (where i.status <> 'closed' and i.severity = 'low')::int      as open_low
from websites w
left join issues i on i.website_id = w.id
group by w.id;

-- Dashboard numbers, always computed from saved data
create view dashboard_stats with (security_invoker = true) as
select
  count(*)::int                                                                         as total,
  count(*) filter (where status <> 'closed')::int                                       as unresolved,
  count(*) filter (where status <> 'closed' and severity in ('high','critical'))::int   as high_critical_unresolved,
  count(*) filter (where status = 'ready_for_retest')::int                              as needs_retest,
  count(*) filter (where status <> 'closed' and assignee_id is null)::int               as unassigned,
  count(*) filter (where status <> 'closed' and severity in ('high','critical')
                   and created_at < now() - interval '2 days')::int                     as overdue
from issues;

-- Security: only our server (secret/service_role key) may touch data.
alter table developers    enable row level security;
alter table websites      enable row level security;
alter table issues        enable row level security;
alter table issue_history enable row level security;
-- (no policies on purpose: the public/anon key can read and write nothing)

revoke all on all tables    in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant  all on all tables    in schema public to service_role;
grant  execute on all functions in schema public to service_role;
```

### 9.3 `supabase/seed.sql` (fictional data only)

```sql
-- Fictional sample data. WARNING: wipes existing data first.
truncate issue_history, issues, websites, developers restart identity cascade;

insert into developers (id, name, email) values
  ('00000000-0000-4000-8000-0000000000d1', 'Elira Dano',     'elira.dano@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d2', 'Marco Bellini',  'marco.bellini@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d3', 'Sara Kim',       'sara.kim@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d4', 'Tomas Novak',    'tomas.novak@devteam.example'),
  ('00000000-0000-4000-8000-0000000000d5', 'Lena Hoffmann',  'lena.hoffmann@devteam.example');

insert into websites (id, name, base_url) values
  ('00000000-0000-4000-8000-0000000000a1', 'Northwind Shop',      'https://shop.northwind.example'),
  ('00000000-0000-4000-8000-0000000000a2', 'Bluebird Travel',     'https://www.bluebird-travel.example'),
  ('00000000-0000-4000-8000-0000000000a3', 'City Library Portal', 'https://library.citygov.example');

-- Issues (all start as open; the trigger logs "created"/"assigned")
insert into issues (website_id, title, page_url, category, severity, description,
                    steps_to_reproduce, expected_result, actual_result, assignee_id, created_at) values
 ('00000000-0000-4000-8000-0000000000a1', 'Checkout button overlaps footer on mobile',
  'https://shop.northwind.example/checkout', 'responsiveness', 'high',
  'At 375px the Pay now button sits on top of the footer links.',
  E'1. Open checkout on a 375px screen\n2. Scroll to bottom', 'Button sits above the footer', 'Button overlaps footer links',
  '00000000-0000-4000-8000-0000000000d1', now() - interval '3 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Product images load slowly on category page',
  'https://shop.northwind.example/category/shoes', 'performance', 'medium',
  'Images are full-size originals (~3 MB each).', E'1. Open category page\n2. Watch images load',
  'Images load within 2s', 'Images take 8s+ on 4G', '00000000-0000-4000-8000-0000000000d2', now() - interval '2 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Search returns no results for lowercase queries',
  'https://shop.northwind.example/search?q=shirt', 'functionality', 'critical',
  'Search is case-sensitive.', E'1. Search "shirt"\n2. Search "Shirt"', 'Same results for both', 'Lowercase returns nothing',
  null, now() - interval '4 days'),
 ('00000000-0000-4000-8000-0000000000a1', 'Missing alt text on homepage banner',
  'https://shop.northwind.example/', 'accessibility', 'low',
  'Hero image has empty alt attribute.', null, 'Descriptive alt text', 'alt=""',
  '00000000-0000-4000-8000-0000000000d3', now() - interval '6 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Booking form accepts past dates',
  'https://www.bluebird-travel.example/book', 'functionality', 'high',
  'Departure date can be set to yesterday.', E'1. Open booking\n2. Pick yesterday\n3. Submit',
  'Validation error', 'Booking proceeds', '00000000-0000-4000-8000-0000000000d1', now() - interval '3 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Page title duplicated on all destination pages',
  'https://www.bluebird-travel.example/destinations/rome', 'seo', 'medium',
  'Every destination page has the title "Bluebird Travel".', null, 'Unique title per destination', 'Same title everywhere',
  null, now() - interval '1 day'),
 ('00000000-0000-4000-8000-0000000000a2', 'Date picker not keyboard accessible',
  'https://www.bluebird-travel.example/book', 'accessibility', 'high',
  'Cannot open or move through the date picker with the keyboard.', E'1. Tab to date field\n2. Press Enter / arrows',
  'Picker opens and arrows move days', 'Nothing happens', '00000000-0000-4000-8000-0000000000d4', now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000000a2', 'Footer links misaligned on tablet',
  'https://www.bluebird-travel.example/', 'ui_ux', 'low',
  'Footer columns wrap unevenly at 768px.', null, 'Even 2-column grid', 'Third column drops alone',
  '00000000-0000-4000-8000-0000000000d5', now() - interval '7 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Login error message shows raw server code',
  'https://library.citygov.example/login', 'ui_ux', 'medium',
  'Wrong password shows "ERR_AUTH_401".', E'1. Enter wrong password\n2. Submit',
  'Friendly message', 'Raw error code', '00000000-0000-4000-8000-0000000000d2', now() - interval '2 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Catalogue search times out on long queries',
  'https://library.citygov.example/catalogue', 'performance', 'critical',
  'Queries longer than ~40 characters time out after 30s.', E'1. Search a long book title',
  'Results in under 3s', 'Timeout error', '00000000-0000-4000-8000-0000000000d3', now() - interval '5 days'),
 ('00000000-0000-4000-8000-0000000000a3', 'Opening hours page missing meta description',
  'https://library.citygov.example/hours', 'seo', 'low',
  'No meta description tag.', null, 'Meta description present', 'Missing', null, now() - interval '1 day'),
 ('00000000-0000-4000-8000-0000000000a3', 'Renew loan button does nothing',
  'https://library.citygov.example/account/loans', 'functionality', 'high',
  'Clicking Renew has no effect and no message.', E'1. Log in\n2. Open loans\n3. Click Renew',
  'Loan renewed with confirmation', 'No response', '00000000-0000-4000-8000-0000000000d4', now() - interval '8 days');

-- Make "created"/"assigned" history match the backdated created_at
update issue_history h set created_at = i.created_at
  from issues i where h.issue_id = i.id;

-- Walk some issues through the workflow (writes realistic history)
select change_issue_status(id, 'open', 'in_progress', 'Elira Dano', null)
  from issues where title = 'Checkout button overlaps footer on mobile';

select change_issue_status(id, 'open', 'in_progress', 'Marco Bellini', null)
  from issues where title = 'Product images load slowly on category page';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Marco Bellini', 'Added responsive image sizes')
  from issues where title = 'Product images load slowly on category page';

select change_issue_status(id, 'open', 'in_progress', 'Sara Kim', null)
  from issues where title = 'Missing alt text on homepage banner';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Sara Kim', 'Added alt text')
  from issues where title = 'Missing alt text on homepage banner';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', 'Verified with screen reader')
  from issues where title = 'Missing alt text on homepage banner';

select change_issue_status(id, 'open', 'in_progress', 'Tomas Novak', null)
  from issues where title = 'Date picker not keyboard accessible';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Tomas Novak', 'Arrow keys now supported')
  from issues where title = 'Date picker not keyboard accessible';

-- Closed then reopened
select change_issue_status(id, 'open', 'in_progress', 'Lena Hoffmann', null)
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Lena Hoffmann', 'Fixed grid')
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', null)
  from issues where title = 'Footer links misaligned on tablet';
select change_issue_status(id, 'closed', 'open', 'QA Tester', 'Broken again at 800px width')
  from issues where title = 'Footer links misaligned on tablet';

select change_issue_status(id, 'open', 'in_progress', 'Marco Bellini', null)
  from issues where title = 'Login error message shows raw server code';

-- Retest failed
select change_issue_status(id, 'open', 'in_progress', 'Sara Kim', null)
  from issues where title = 'Catalogue search times out on long queries';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Sara Kim', 'Added index')
  from issues where title = 'Catalogue search times out on long queries';
select change_issue_status(id, 'ready_for_retest', 'in_progress', 'QA Tester', 'Still times out at 60 chars')
  from issues where title = 'Catalogue search times out on long queries';

select change_issue_status(id, 'open', 'in_progress', 'Tomas Novak', null)
  from issues where title = 'Renew loan button does nothing';
select change_issue_status(id, 'in_progress', 'ready_for_retest', 'Tomas Novak', 'Fixed click handler')
  from issues where title = 'Renew loan button does nothing';
select change_issue_status(id, 'ready_for_retest', 'closed', 'QA Tester', null)
  from issues where title = 'Renew loan button does nothing';
```

**Expected dashboard after seeding:** Total **12** · Unresolved **10** · High/Critical unresolved **5** (checkout, search, booking, date picker, catalogue) · Needs retest **2** · Unassigned **3** · Overdue **5** (verified by running both files on Postgres 16). Use these numbers to check Steps 1 and 11.

---

## 10. API endpoints and validation

### 10.1 Conventions
- All routes in `src/app/api/**/route.ts`. Only these files import `src/lib/supabase-server.ts` (which starts with `import "server-only"`).
- Success: `{ "data": ... }` (list endpoints: `{ "data": [...], "count": 7 }`).
- Error: `{ "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "fieldErrors": { "title": ["Title is required"] } } }`.
- Never return raw Supabase/Postgres error text to the client; log it with `console.error` on the server.
- In current Next.js, route `params` is a Promise: `const { id } = await params`.
- Validate every `id` param as a UUID (invalid → 404).

| HTTP | Code | When |
|---|---|---|
| 200 / 201 | – | OK / created |
| 400 | `VALIDATION_ERROR` | Zod failed, bad query param, DB CHECK (23514) or bad FK (23503) |
| 403 | `NOT_ALLOWED` | Developer acting on an issue not assigned to them |
| 404 | `NOT_FOUND` | Unknown id |
| 409 | `CONFLICT` | Duplicate website URL (23505), stale status (`STATUS_CONFLICT`), delete website with issues |
| 422 | `INVALID_TRANSITION` | Transition not in `TRANSITIONS`, or required note missing |
| 500 | `SERVER_ERROR` | Anything else ("Something went wrong. Please try again.") |

### 10.2 Endpoints

| Method | Path | Body / query | Returns |
|---|---|---|---|
| GET | `/api/developers` | – | all developers, sorted by name |
| GET | `/api/websites` | – | rows from `website_summary`, sorted by name |
| POST | `/api/websites` | `WebsiteInput` | created website (201) |
| GET | `/api/websites/[id]` | – | website + summary counts |
| PATCH | `/api/websites/[id]` | `WebsiteInput` (partial) | updated website |
| DELETE | `/api/websites/[id]` | – | 204, or 409 if it has issues (optional) |
| GET | `/api/issues` | query: `q`, `website_id`, `status` (`open`/`in_progress`/`ready_for_retest`/`closed`/`unresolved`), `severity`, `category`, `assignee_id`, `sort` (`newest`/`oldest`/`severity`) | `{ data, count }` with `website:{id,name}` and `assignee:{id,name}` joined |
| POST | `/api/issues` | `IssueCreateInput` + `actor` | created issue (201), status always `open` |
| GET | `/api/issues/[id]` | – | issue + website + assignee + `history` (oldest first) |
| PATCH | `/api/issues/[id]` | `IssueUpdateInput` + `actor` | updated issue; writes `edited` history with changed field names |
| POST | `/api/issues/[id]/status` | `{ to, from, note?, actor }` | updated issue (via `change_issue_status`) |
| POST | `/api/issues/[id]/assign` | `{ assignee_id: uuid \| null, note?, actor }` | updated issue (via `assign_issue`); tester only |
| GET | `/api/dashboard` | – | `dashboard_stats` row + `recent_activity` (last 10 history rows with issue number/title) |
| GET | `/api/activity` | `limit` (optional) | optional, if not included in dashboard |
| POST | `/api/ai/suggest` | `{ title, description, page_url }` | extra only (Section 14) |

**List query rules:** all filters combine with AND. `q` uses case-insensitive `ilike('%q%')` on title, with `%`, `_` and `\` escaped; trim it, max 100 chars. Unknown enum values in query → 400. Return at most 200 rows (enough for a prototype). `count` uses Supabase `{ count: "exact" }`.

### 10.3 Zod schemas (`src/lib/validation.ts`)

Shared by forms and API. Empty strings in optional fields become `null`.

| Schema | Field | Rules | Error message |
|---|---|---|---|
| `WebsiteInput` | `name` | string, trim, 1–100 | "Website name is required" |
| | `base_url` | string, trim, ≤2048, matches `URL_REGEX` | "Enter a valid URL starting with http:// or https://" |
| `IssueCreateInput` | `website_id` | uuid | "Choose a website" |
| | `title` | trim, 3–200 | "Title is required (at least 3 characters)" |
| | `page_url` | trim, ≤2048, `URL_REGEX` | "Enter a valid page URL starting with http:// or https://" |
| | `category` | enum (Section 5.1) | "Choose a category" |
| | `severity` | enum | "Choose a severity" |
| | `description` | trim, 1–5000 | "Description is required" |
| | `steps_to_reproduce`, `expected_result`, `actual_result` | optional, trim, ≤5000, "" → null | "Too long (max 5000 characters)" |
| | `evidence_url` | optional, "" → null, else `URL_REGEX` | "Evidence link must be a valid http(s) URL" |
| | `assignee_id` | optional uuid or null | "Choose a developer" |
| `IssueUpdateInput` | same as create minus `assignee_id`, all fields optional, at least one field | | "Nothing to update" |
| `StatusChangeInput` | `to`, `from` | status enums | |
| | `note` | optional, trim, ≤2000; required if transition says so | "Please add a note explaining why" |
| `AssignInput` | `assignee_id` | uuid or null | |
| `Actor` | `role` | `"tester"` \| `"developer"`; `developer_id` required if developer | |

```ts
// Keep in sync with the http_url domain in supabase/schema.sql
export const URL_REGEX = /^https?:\/\/[^\s/?#]+\.[^\s/?#]+([/?#]\S*)?$/i;
```

Any `status` key sent to `POST /api/issues` is stripped by Zod (not in the schema), so new issues are always Open.

### 10.4 Status endpoint logic (in order)
1. Validate body with Zod (400).
2. Load issue (404).
3. If `body.from !== issue.status` → 409 "This issue was updated meanwhile".
4. Find transition `from → to` in `TRANSITIONS` (422 if missing). Check role allowed (403/422). If developer, check `issue.assignee_id === actor.developer_id` (403).
5. If `noteRequired` and note empty → 422 with field error on `note`.
6. Call `supabase.rpc("change_issue_status", {...})`. Map `STATUS_CONFLICT` → 409.
7. Return updated issue.

### 10.5 Example route shape (for consistency)

```ts
// src/app/api/websites/route.ts
import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase-server";
import { WebsiteInput } from "@/lib/validation";
import { handleError, validationError } from "@/lib/api-errors";

export async function POST(req: Request) {
  try {
    const parsed = WebsiteInput.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return validationError(parsed.error);
    const { data, error } = await supabase.from("websites").insert(parsed.data).select().single();
    if (error) return handleError(error); // maps 23505 -> 409, 23514 -> 400, else 500
    return NextResponse.json({ data }, { status: 201 });
  } catch (e) {
    return handleError(e);
  }
}
```

---

## 11. Folder structure

```
qa-tracker/
├─ CLAUDE.md                     # rules for Claude Code (Section 1)
├─ README.md                     # setup + decisions + tests (Section 17)
├─ .env.example                  # no real values
├─ docs/
│  ├─ SPEC.md                    # this file
│  └─ TEST_CASES.md              # Section 13 with real outcomes filled in
├─ supabase/
│  ├─ schema.sql
│  └─ seed.sql
└─ src/
   ├─ app/
   │  ├─ layout.tsx              # header (View as), nav, ViewProvider
   │  ├─ page.tsx                # redirect by view
   │  ├─ dashboard/page.tsx
   │  ├─ websites/page.tsx
   │  ├─ websites/new/page.tsx
   │  ├─ websites/[id]/page.tsx
   │  ├─ websites/[id]/edit/page.tsx
   │  ├─ issues/page.tsx
   │  ├─ issues/new/page.tsx
   │  ├─ issues/[id]/page.tsx
   │  ├─ issues/[id]/edit/page.tsx
   │  ├─ retest/page.tsx
   │  ├─ board/page.tsx
   │  ├─ my-issues/page.tsx
   │  └─ api/
   │     ├─ developers/route.ts
   │     ├─ websites/route.ts
   │     ├─ websites/[id]/route.ts
   │     ├─ issues/route.ts
   │     ├─ issues/[id]/route.ts
   │     ├─ issues/[id]/status/route.ts
   │     ├─ issues/[id]/assign/route.ts
   │     └─ dashboard/route.ts
   ├─ components/
   │  ├─ ui/                     # Button, Field, Select, Textarea, Badge, Dialog, Skeleton,
   │  │                          # EmptyState, ErrorState, Toast
   │  ├─ layout/                 # Header, ViewSwitcher, SideNav, BottomNav
   │  ├─ websites/               # WebsiteForm, WebsiteList
   │  └─ issues/                 # IssueForm, IssueList, IssueFilters, IssueCard,
   │                             # StatusActions, AssignControl, IssueStepper, IssueTimeline,
   │                             # NoteDialog, KanbanBoard
   └─ lib/
      ├─ constants.ts            # enums, labels, TRANSITIONS, STEPPER_STEPS
      ├─ validation.ts           # Zod schemas + URL_REGEX
      ├─ supabase-server.ts      # server-only Supabase client
      ├─ api-errors.ts           # error mapping helpers
      ├─ api-client.ts           # fetch wrapper used by screens (throws ApiError)
      ├─ view-context.tsx        # Tester/Developer view state
      ├─ issue-helpers.ts        # stepper step, flags, health score, history sentences
      └─ types.ts
```

---

## 12. Build order

Each step ends with **Done when** checks. Do not start the next step until they pass. Commit after each step.

### Monday 14: plan + foundations
Brief: clarify requirements, user flow, basic wireframes, repo, data model, task list.

- **Me (not code):** confirm stack with lead; sketch wireframes for S1, S5, S6, S7 (paper or Figma is fine; Section 6 is the user flow); create task board from Section 12 steps.

**Step 0 Setup**
- `npx create-next-app@latest qa-tracker` (TypeScript, ESLint, Tailwind, App Router, `src/` dir, alias `@/*`).
- `npm i @supabase/supabase-js zod server-only`.
- Add `CLAUDE.md`, `docs/SPEC.md`, `.env.example`. Create a **private** GitHub repo, push.
- Done when: `npm run dev` shows the start page; repo is private; `.env.local` is not in git (`git status` doesn't show it).

**Step 1 Database**
- Create Supabase project → SQL Editor → run `schema.sql`, then `seed.sql`. Copy URL + secret key into `.env.local`.
- Done when: Table editor shows 5 developers, 3 websites, 12 issues, history rows; running `select * from dashboard_stats;` gives 12 / 10 / 5.

**Step 2 Shared lib**
- `constants.ts`, `validation.ts`, `supabase-server.ts`, `api-errors.ts`, `api-client.ts`, `types.ts`.
- Optional but recommended: Vitest tests for `validation.ts` and `TRANSITIONS` (cheap and good for the demo).
- Done when: `npm run build` passes (no type errors).

**Step 3 Developers + Websites API**
- Done when (curl or browser):
  - `GET /api/developers` → 5 developers.
  - `GET /api/websites` → 3 websites with counts.
  - `POST /api/websites` with `{"name":"","base_url":"ftp://x"}` → 400 with field errors for both.
  - POST the same valid URL twice → second is 409.

### Tuesday 15: screens with sample data
Brief: responsive website and issue screens; demo creation, editing and filtering with sample data. (We connect to the real DB already; it's simpler than fake data, and Wednesday focuses on persistence + errors.)

**Step 4 App shell + shared UI**
- Layout, Header with View as (+ developer select), SideNav (desktop) / BottomNav (mobile), ViewContext, the shared `ui/` components incl. EmptyState, ErrorState, Skeleton, Button with pending state.
- Done when: switching view changes nav; refresh keeps the chosen view; layout works at 375px with no horizontal scroll.

**Step 5 Websites screens (S2, S3, S4 without issue list)**
- Done when: list shows 3 seeded websites; add with invalid URL shows inline error; add valid one → appears in list; edit name → saved; double-clicking Save creates only one website.

**Step 6 Issues API (list, create, get, patch)**
- Done when: `GET /api/issues?status=open&severity=high` returns only open+high with correct `count`; `POST` with missing title → 400; `POST` with `"status":"closed"` → created as `open`; `GET /api/issues/[id]` includes history.

**Step 7 Issues list (S5) + website detail issue list (S4)**
- Done when: search "checkout" finds the seeded issue; website + status + severity filters combine; count is right; impossible combo shows the no-results state with Clear filters; refresh keeps filters (URL).

**Step 8 Issue form (S6)**
- Done when: create issue (website pre-selected from website page) → lands on detail as Open; required-field errors show inline; edit changes title and an `edited` history row appears.

**Tuesday demo:** create a website, create + edit an issue, filter the list.

### Wednesday 16: workflow, persistence, errors
Brief: connect database/API; demo saved records after refresh, error handling, short technical task.

**Step 9 Status + assign API**
- Done when: valid transition works and adds history; `open → ready_for_retest` → 422; reopen without note → 422; sending a stale `from` → 409; developer changing someone else's issue → 403; assign/unassign writes history.

**Step 10 Issue detail (S7)**: header, stepper, actions, details, timeline, note dialog.
- Done when: walk one issue Reported → Assigned → In progress → Retest → Closed → Reopen; stepper and timeline update each time; mobile shows icon-only stepper.

**Step 11 Dashboard (S1)**
- Done when: after fresh seed shows 12 / 10 / 5; closing a high issue changes Unresolved and High/Critical by −1 after refresh.

**Step 12 Error-handling pass**
- Check every screen's loading/empty/error states. Simulate errors: put a wrong `SUPABASE_URL` in `.env.local`, restart → screens show friendly error + Retry, no crash. Restore it.
- Done when: all states from Section 8.1 exist on every screen.

**Wednesday demo:** create → refresh → still there; show an error state; do the lead's technical task.

### Thursday 17: roles, board, real audit
Brief: audit two approved test sites; log ≥5 useful issues (label simulated); implement one change request; address review feedback.

**Step 13 Developer view (S10)**
- Done when: as Elira Dano, see own issues in the 4 groups with correct counters; Start work / Ready for retest work; another developer's issue is read-only.

**Step 14 Needs retest (S8) + Board (S9)**
- Done when: retest list shows only Ready for retest; pass/fail work (fail asks for note); board moves cards with buttons; Group by Category works; mobile board uses tabs.

**Audit (me):** use only the two sites approved by the lead. Log ≥5 issues in the app following Section 15. Mark simulated ones with `[Simulated]` at the start of the title.

**Change request:** implement whatever the lead asks; Section 16 shows where things live.

### Friday 18: QA, docs, handover
Brief: finish QA, documentation and handover; demo; short live technical change.

**Step 15 Responsive + accessibility pass**
- Check every screen at 1280px and 375px (Chrome DevTools device toolbar). Keyboard-only run of the main journey.

**Step 16 Tests + README**
- Run all test cases in Section 13, write real outcomes in `docs/TEST_CASES.md`. Write README (Section 17). Fill Known limitations.
- Ask a second person (or a fresh folder) to follow the README from zero.

**Step 17 Extras**: only if everything above is done (Section 14).

**Demo script (5 min):** Tester journey from Section 6.2 → Developer view → Board → Dashboard → explain frontend / API / data model (Section 3, 9, 10) → "one problem I solved" (atomic status change + history with a Postgres function and stale-status check).

---

## 13. Test cases

Record each in `docs/TEST_CASES.md` with **Actual result** and **Pass/Fail**. Run at desktop (1280px) and mobile (375px) where marked 📱.

| ID | Area | Steps | Expected result |
|---|---|---|---|
| TC-01 | Website create + validation 📱 | Websites → Add. Submit empty. Then enter name "Test Shop", URL `shop.test` and submit. Then URL `https://shop.test.example` and submit. | Empty: "Website name is required" + URL error, nothing saved. Without http: URL error. Valid: redirected to website detail; website in list. |
| TC-02 | Backend validation | `curl -X POST localhost:3000/api/issues -H "Content-Type: application/json" -d '{"title":"","category":"bug","severity":"urgent","page_url":"javascript:alert(1)"}'` | 400 `VALIDATION_ERROR` with field errors for website_id, title, category, severity, page_url, description. Nothing in DB. |
| TC-03 | Create issue defaults to Open | From a website page click Report issue, fill required fields, choose an assignee, save. Also POST via curl with `"status":"closed"`. | Issue shows status **Open**, stepper on "Assigned", timeline has "Created" + "Assigned to …". Curl-created issue is also Open. |
| TC-04 | Edit issue | Open an issue → Edit → change severity Medium → High → Save. | Detail shows High; timeline shows "Edited: severity"; list filter Severity=High includes it. |
| TC-05 | Combined filters + count + empty 📱 | Issues → search "search", Website = City Library Portal, Status = In progress. Then Severity = Low. | First: 1 result ("Catalogue search times out…"), "Showing 1 issue". After Low: no-results message naming the filters + Clear filters; clicking it shows all 12+. |
| TC-06 | Refresh persistence | Create website + issue, assign it, change status, apply a filter, then press F5 / restart `npm run dev`. | All data, status and history still there; filters still applied (from URL). |
| TC-07 | Full workflow incl. reopen | On one issue: Start work → Ready for retest (note) → Retest failed (note) → Ready for retest → Retest passed: Close → Reopen (note). | Each step allowed, stepper moves accordingly, timeline lists all 6 changes in order with notes and who did them. Closed sets closed date; reopen clears it. |
| TC-08 | Invalid transition + required note | curl `POST /api/issues/<open id>/status` with `{"from":"open","to":"ready_for_retest","actor":{"role":"tester"}}`. Then try Reopen in UI with empty note. | API: 422 `INVALID_TRANSITION`. UI: "Please add a note explaining why", status unchanged. |
| TC-09 | Dashboard totals | Fresh seed → Dashboard. Close one High issue. Create one Critical issue. Refresh. | Start 12 / 10 / 5. After close: 12 / 9 / 4. After new critical: 13 / 10 / 5. |
| TC-10 | Developer view | View as Developer → Elira Dano → My issues. Open Marco's issue. | Only Elira's issues, grouped with correct counters. Marco's issue: no status buttons, message "Only the assignee can update this." |
| TC-11 | Duplicate submit | On create issue form, double-click Save quickly (or throttle network to Slow 3G in DevTools and click twice). | Button disabled showing "Saving…"; exactly one issue created. |
| TC-12 | Error state | Stop internet or set wrong `SUPABASE_URL`, open Issues. | Friendly error banner with Retry, no crash, no raw error text. After fixing, Retry loads data. |
| TC-13 | Mobile layout 📱 | At 375px go through: Dashboard, Issues (open Filters), Issue detail, Board, New issue form. | No horizontal scrolling; bottom nav visible; stepper icon-only with "Step X of 5"; board shows one column with tabs; all buttons tappable. |
| TC-14 | Accessibility | Keyboard only: create an issue and change its status. Inspect labels. | Every field has a label; errors announced/linked; focus visible; note dialog traps focus and Esc closes it. |

Minimum required by the brief is 5; TC-01, 03, 05, 06, 07, 09 cover the Definition of Done flows.

---

## 14. Extras (only after core works)

> The brief allows **at most one** optional enhancement. **Status history** is the one chosen (lead asked for tracking). The items below are small computed displays or need lead approval. Ask the lead before adding them, in this order:

1. **Rule flags** (computed in `issue-helpers.ts`, no DB change):
   - **Overdue**: severity High/Critical, not Closed, created more than 2 days ago.
   - **Unassigned**: not Closed and no assignee.
   - Show as small text badges on list rows/cards/detail; dashboard already has the counts.
2. **Website health score** (computed from `website_summary`):
   `score = max(0, 100 − 25×open_critical − 10×open_high − 4×open_medium − 1×open_low)`.
   Show on websites list and detail as "Health 72/100" with a label: 80+ Good, 50–79 Needs work, <50 Poor.
3. **AI suggest (category + severity)** — **needs lead approval first** (brief: no private client data to unapproved tools):
   - Button "Suggest category & severity" on the issue form, enabled when title + description are filled.
   - `POST /api/ai/suggest` makes **one** server-side call to the approved AI provider (key in `.env.local`, never in the browser). Returns `{ category, severity, reason }`.
   - Validate the AI response with Zod against the enums; if invalid or the call fails → "Couldn't get a suggestion" and the form stays unchanged.
   - Suggestion only pre-fills the selects and shows the reason; the user must still review and save. Not an agent, no automatic saving.

---

## 15. Thursday audit: how to log good issues

**Severity guide** (also show as help text under the Severity select):

| Severity | Use when | Example |
|---|---|---|
| Critical | Main flow blocked, data loss, security problem, no workaround | Checkout fails for everyone |
| High | Important feature broken or badly degraded, hard workaround | Booking accepts past dates |
| Medium | Noticeable problem, workaround exists | Slow images, unclear error message |
| Low | Cosmetic or minor | Misaligned footer, missing meta description |

**A useful issue has:**
- **Title:** what + where, specific. ✅ "Checkout button overlaps footer at 375px" ❌ "Button broken".
- **Page URL:** the exact page, not just the homepage.
- **Steps:** numbered, starting from a URL, including device/width/browser.
- **Expected vs Actual:** one sentence each.
- **Evidence link:** screenshot/video link if you have one.
- Simulated (not actually observed) issues: start the title with `[Simulated]`.

---

## 16. Where do I change X?

Use this for the change request (Thu) and the live technical change (Fri).

| I want to… | Change |
|---|---|
| Add/rename a category or severity | `src/lib/constants.ts` + CHECK in `supabase/schema.sql` (run an `alter table … drop constraint … add constraint …` in SQL Editor) |
| Change allowed status moves or which need a note | `TRANSITIONS` in `src/lib/constants.ts` |
| Add a field to issues | SQL `alter table issues add column …` → `validation.ts` → `types.ts` → `IssueForm` → issue detail |
| Change a validation rule/message | `src/lib/validation.ts` (UI and API both use it) |
| Change dashboard numbers | `dashboard_stats` view (SQL) + `src/app/dashboard/page.tsx` |
| Change stepper steps | `STEPPER_STEPS` in `constants.ts` + `getCurrentStep` in `issue-helpers.ts` |
| Change badge colours / look | `src/components/ui/Badge.tsx`, Tailwind classes |
| Add a filter to the list | `IssueFilters.tsx` + query parsing in `src/app/api/issues/route.ts` |
| Add a column to the list | `IssueList.tsx` (table) and `IssueCard.tsx` (mobile) |

---

## 17. README template and Definition of Done

### 17.1 README.md sections
1. **What it is** (2 lines) + screenshot.
2. **Tech stack** and **main decisions** (copy Section 3 table, shortened).
3. **Setup** (a second person must succeed with only this):
   1. Install Node.js LTS.
   2. `git clone …` and `npm install`.
   3. Create a free Supabase project. SQL Editor → run `supabase/schema.sql`, then `supabase/seed.sql`.
   4. `cp .env.example .env.local`, fill `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Project Settings → API).
   5. `npm run dev` → http://localhost:3000.
   6. Reset sample data any time by re-running `seed.sql`.
4. **How to use**: View as Tester/Developer, main flows (Section 6).
5. **Data model** diagram + table list (Section 9.1).
6. **API endpoints** table (Section 10.2).
7. **Test cases** → link to `docs/TEST_CASES.md`.
8. **Known limitations** (Section 18).
9. **One problem I solved** (short paragraph).

### 17.2 Definition of Done checklist (from the brief)

**Repository**
- [ ] Private repo with source code and meaningful commits
- [ ] README with setup instructions
- [ ] `.env.example` with no secrets; `.env.local` not committed
- [ ] `supabase/schema.sql` + `supabase/seed.sql` (fictional developers, sample websites/issues)
- [ ] A second person ran it locally from the README

**Core requirements**
- [ ] Websites: list, add, edit; name + base URL; open website to see its issues
- [ ] Issues: create, view, edit with all fields (title, page URL, category, severity, description, steps, expected, actual, optional evidence link, optional assignee)
- [ ] Statuses Open / In progress / Ready for retest / Closed; change status; reopen closed; new = Open
- [ ] Issue list: title search + website + status + severity filters together; match count; meaningful no-results state
- [ ] Dashboard: total, unresolved (not Closed), high/critical unresolved, from DB
- [ ] Data persisted in DB; UI uses our API; seeded fictional developers for assignment
- [ ] Required fields and allowed values enforced in UI **and** API **and** DB
- [ ] Accessible labels, clear navigation, responsive desktop + mobile
- [ ] Loading, empty, validation and error states; no duplicate submissions

**Flows verified (desktop + 375px)**
- [ ] Create website → create issue → edit → assign → filter → change status → refresh → nothing lost
- [ ] Dashboard totals correct after changes
- [ ] ≥5 test cases documented with outcomes + known limitations

**Demo**
- [ ] Can explain frontend, API, data model and one problem solved
- [ ] Ready for a short live change (Section 16)

**Working agreement (daily)**
- [ ] Short update to lead: done / next / blocker
- [ ] Task board and commits up to date

---

## 18. Known limitations

(Update these on Friday with anything else you find.)

- No authentication. "View as" is a UI switch; anyone with the URL can use any view, and the API trusts the `actor` sent by the browser.
- Tester pages are reachable by URL in Developer view (only hidden from navigation).
- No file uploads; evidence is a link only.
- Lists return at most 200 issues (no pagination).
- "Edited" history is written after the update in a separate call (best effort); status and assignment history are atomic.
- Overdue rule uses a fixed 2-day threshold and the creation date, not business days.
- Times shown in the browser's local time zone.
