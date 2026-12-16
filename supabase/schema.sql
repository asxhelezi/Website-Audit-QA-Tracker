-- QA Tracker schema
-- WARNING: re-running this file DROPS all tables and data.

drop view if exists dashboard_stats;
drop view if exists website_summary;
drop table if exists comment_attachments cascade;
drop table if exists issue_comments cascade;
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

-- Discussion: one chat thread per issue, so testers and developers can talk about the bug.
create table issue_comments (
  id          uuid primary key default gen_random_uuid(),
  issue_id    uuid not null references issues(id) on delete cascade,
  author      text not null check (length(trim(author)) > 0),
  author_role text not null check (author_role in ('tester','developer')),
  body        text check (body is null or (length(trim(body)) > 0 and length(body) <= 2000)),
  created_at  timestamptz not null default now()
);
create index issue_comments_issue_idx on issue_comments (issue_id, created_at);

-- One row per screenshot. The bytes themselves live in a private Storage bucket ("screenshots"),
-- referenced by storage_path; today's in-memory store keeps the bytes next to the row instead.
create table comment_attachments (
  id           uuid primary key default gen_random_uuid(),
  comment_id   uuid not null references issue_comments(id) on delete cascade,
  name         text not null check (length(trim(name)) between 1 and 255),
  content_type text not null check (content_type in ('image/png','image/jpeg','image/webp','image/gif')),
  size_bytes   int not null check (size_bytes > 0 and size_bytes <= 5242880), -- 5 MB
  storage_path text not null check (length(trim(storage_path)) > 0),
  created_at   timestamptz not null default now()
);
create index comment_attachments_comment_idx on comment_attachments (comment_id);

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
alter table issue_comments enable row level security;
alter table comment_attachments enable row level security;
-- (no policies on purpose: the public/anon key can read and write nothing)

revoke all on all tables    in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
grant  all on all tables    in schema public to service_role;
grant  execute on all functions in schema public to service_role;
