# IIT Delhi Robotics Club — 2026 recruitment portal

Freshers register, pick a vertical, and submit six problem statements. Admins review every account and submission. The app is a Next.js (App Router) project aimed at Vercel. Accounts are **not** Supabase Auth: login is entry number plus password, checked by Postgres functions.

This project shares a Supabase database with another site. Every new table, function, and policy uses the `recruit_` prefix. The storage bucket is `recruit-submissions`. Do not alter `contact_submissions`, `site_videos`, `operator_profiles`, `amr_bots`, or any other existing table.

## Setup

```bash
npm install
cp .env.example .env.local
```

Fill `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key. Safe to ship in the browser. Never put the service role key here. |

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). `npm test` checks the kinematics cases, the filter solver, and that every drone level can be cleared. `npm run lint` and `npm run build` should both pass before a deploy.

## Apply the database migrations

Run these files **in order** in the Supabase SQL editor (or `supabase db query` against this project). They are safe to re-run: tables use `if not exists`, and functions are replaced.

1. `supabase/migrations/20261202190000_recruit_schema.sql`
2. `supabase/migrations/20261202190100_recruit_auth.sql`
3. `supabase/migrations/20261202190200_recruit_progress.sql`
4. `supabase/migrations/20261202190300_recruit_storage.sql`
5. `supabase/migrations/20261202190400_recruit_admin_seed.sql`
6. `supabase/migrations/20261207153000_recruit_register_extra_fields.sql`
7. `supabase/migrations/20270101160000_recruit_tags.sql` — trainee and interview-shortlist tags. Do not apply this to production until the owner approves.

`pgcrypto` is expected in the `extensions` schema, which is the Supabase default. The last file creates the admin account if it is missing. It does **not** reset the password on later runs.

Admin sign-in:

- Entry number: `admin`
- Password: `imgrot`

Change that password after the first real login by updating `password_hash` with `extensions.crypt` in SQL. Logging in as admin opens the dashboard, not the hero.

What the migrations do:

- `recruit_users`, `recruit_sessions`, `recruit_progress` with row level security and no policies, and with table privileges revoked from `anon` and `authenticated`.
- `SECURITY DEFINER` RPCs (`recruit_register`, `recruit_login`, `recruit_logout`, `recruit_me`, `recruit_save_progress`, `recruit_my_progress`, `recruit_admin_overview`) that check an opaque session token. Passwords are bcrypt hashes.
- A private bucket `recruit-submissions` (50 MB, any file type). The bucket is not public, so there is no public CDN listing. `anon` can insert and can download an object by its exact path so the admin dashboard can fetch files the RPC recorded.

## Where to edit content

| What | File |
| --- | --- |
| All problem wording, tutorial copy, video paths | `src/content/problem-statements.ts` |
| Blueprint tokens and the three vertical accents | `src/lib/themes.ts` and `DESIGN.md` |
| Drone rules, budgets, win counts | `public/workers/drone-engine.js` |
| Filter frequencies and pass thresholds | `src/lib/filter/levels.mjs` |
| Theme video concepts | `VIDEO_CONCEPTS.md` |

Mechanical problem statements are marked `PLACEHOLDER`. Replace those strings in the content file; no other code change is required.

To show a section video, put a file in `public/videos/` and set `videoSlots` in the content file, for example `coding: "/videos/coding.mp4"`. Leave the string empty to keep the labelled slot.

## Deploy on Vercel

1. Push the branch and import the repo in Vercel. Framework preset: Next.js. Root directory: the repo root.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` for Production (and Preview, if you want preview logins).
3. Apply the migrations to the Supabase project **before** inviting freshers. The anon key cannot create tables.
4. Deploy. Vercel builds with `next build`.

No service-role key is required at runtime. The browser talks to Supabase with the anon key and the RPCs.

## App map

- `/` — login or register (name, date of birth, mobile, personal Gmail, hostel, entry number, password, previous experience, clubs or societies, why they want to join, optional project idea, hours per week). Entry numbers are unique, case-insensitive.
- `/home` — three section buttons only.
- `/vertical/coding`, `/vertical/mechanical`, `/vertical/electronics` — section intro plus the easy and hard problems.
- `/ps/...` — the six problems.
- `/admin` — search, hostel filter, sort, per-problem progress, submission detail, file download, CSV export, Compile Results, Trainee tags, and an interview shortlist of the top N compiled results.

Coding easy grades `forward_kinematics` in the browser with Pyodide (2 visible arms, 50 hidden cases, tolerance `1e-3`). Angles are degrees from the +x axis, not joint-relative. Coding hard is a five-level drone farm, also in Pyodide. Electronics hard simulates the wired filter in the browser. Uploads go straight to the storage bucket; the RPC stores the path.
