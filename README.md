# Phi Dara (พี่ดารา)

A calm web planner: Today, Tasks, Calendar, Self-care routines and Habits.

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres + email-code sign-in + RLS) · next-intl · Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local   # add your Supabase URL + publishable key
npm run dev                  # http://localhost:3000
```

Without Supabase keys every page is open, so the UI can be built first. Once the keys are set, signed-out visitors are sent to `/login`.

## Supabase setup

1. Create a project at supabase.com.
2. Run `supabase/migrations/0001_init.sql` in the SQL editor (or `supabase db push`).
3. Auth → URL Configuration: set Site URL to your Vercel URL and add `<site>/auth/callback` and `http://localhost:3000/auth/callback` to Redirect URLs. Sign-in uses the emailed link; if you later set up custom SMTP you can add `{{ .Token }}` to the template to send a 6-digit code instead.
4. Copy the project URL and publishable key into `.env.local` and into Vercel → Settings → Environment Variables.

## Deploy

Import this repo in Vercel, add the two env vars above, and every push to `main` deploys.

## Structure

```
messages/en.json          UI text (add th.json later for Thai)
src/i18n/request.ts       locale + messages loader
src/app/(app)/…           Today, Tasks, Calendar, Routines, Habits
src/app/login             email-code sign-in
src/components/TopNav.tsx two-level top menu + mobile bottom bar
src/lib/supabase/         browser + server clients
src/proxy.ts              session refresh + sign-in redirect
supabase/migrations/      database schema with Row Level Security
```

## Roadmap

| Phase | Scope |
| --- | --- |
| 0 | Setup: repo, fonts, top menu, i18n, Supabase schema, sign-in ← **this commit** |
| 1 | Tasks + Calendar |
| 2 | Self-care routines + Habits |
| 3 | Today (moon progress, week strip, summaries) |
| 4 | Polish + launch (dark mode, mobile, empty/loading/error states) |
| 5 | Money (draft) |
| 6 | Social media (draft) |
