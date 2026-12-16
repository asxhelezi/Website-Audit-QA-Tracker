# Website Audit & QA Tracker

Internal web app to register websites, log technical/visual issues, assign them to (fictional) developers and track them through QA: **Open → In progress → Ready for retest → Closed** (with reopen). Two views: **Tester** and **Developer** ("View as" switch, no login).

## Tech stack

| Area | Choice |
|---|---|
| Frontend + API | Next.js 16 (App Router) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 (tokens in `src/app/globals.css`, badge colours in `src/components/ui/Badge.tsx`) |
| Validation | Zod (`src/lib/validation.ts`), shared by forms and API |
| Data | `src/lib/db/index.ts`: **seeded in-memory store for now** → Supabase later (`supabase/schema.sql`, `supabase/seed.sql`) |
| AI suggest (optional) | Anthropic API, server-side only; falls back to keyword rules when no key is set |

## Run it

1. Install Node.js 20+ (LTS).
2. Install and start:

```bash
npm install
```

```bash
npm run dev
```

3. Open https://website-audit-qa-tracker.netlify.app

The app starts with fictional sample data (5 developers, 3 websites, 12 issues). Changes survive page refreshes but reset when `npm run dev` restarts. That stays true until Supabase is connected.

Optional: copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY` for real AI suggestions (only with the lead's approval).

## Screens

| View | Screens |
|---|---|
| Tester | Dashboard · Websites (list / add / edit / detail) · Issues (search + filters, split list/detail on desktop) · Report/Edit issue (with "Suggest category & severity") · Needs retest · Board |
| Developer | My work (own issues by stage, counters, progress, quick actions) · Board (mine / all) · Issue detail (status buttons only on own issues) |

Every issue also has a **Discussion** tab above History: a chat thread (with screenshots) so testers and developers can talk about the bug without leaving the tracker. Developer view needs a name chosen in the header before posting.

Desktop uses a dark sidebar; at 375px there is a slim header and a bottom tab bar, lists become cards, the board shows one column at a time and the stepper is icon-only.

## Database (Supabase, next step)

`supabase/schema.sql` and `supabase/seed.sql` are ready (checked on Postgres 16: dashboard gives 12 / 10 / 5). To switch: create a Supabase project, run both files in the SQL Editor, fill `.env.local`, then re-implement the functions in `src/lib/db/index.ts` with `@supabase/supabase-js` (same names and return shapes). No screen or API route needs to change.

## API

See `docs/SPEC.md` section 10.2. All routes live in `src/app/api/**/route.ts`; errors use `{ error: { code, message, fieldErrors? } }`.

## Known limitations

- No authentication; "View as" is a UI switch and the API trusts the `actor` sent by the browser.
- In-memory data resets on server restart (until Supabase is connected).
- Tester pages are reachable by URL in Developer view (only hidden from navigation).
- Issue evidence is still a link only; the Discussion thread is the one place with real file uploads (screenshots, PNG/JPG/WebP/GIF, max 5 MB each, 4 per message). Lists return at most 200 issues.
- Discussion screenshots are kept in memory (bytes alongside the comment), same as the rest of the data, and reset on server restart; `supabase/schema.sql` already has `comment_attachments.storage_path` ready for a private Storage bucket ("screenshots") once Supabase is connected.
- Discussion refreshes by polling every 15s while the tab is visible, not over a live connection, so a reply from someone else can take up to 15s to appear.
