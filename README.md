# MS OG

Maintenance planning dashboard built with Next.js and PostgreSQL (Prisma ORM).

## Local development

1. Install dependencies with `npm ci`.
2. Copy `.env.example` to `.env` and set the environment variables below.
3. Start the app with `npm run dev`.

The database must be PostgreSQL 15 or later. `DATABASE_URL` is read only by server-side code; do not expose it as a `NEXT_PUBLIC_` variable.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection URI. Use Supabase's **Session pooler** URI for Vercel. |
| `HOME_PASSWORD_HASH` | Yes | Scrypt password hash used to protect dashboard access. Generate with `npm run password:hash`. |
| `SESSION_SECRET` | Recommended | Random signing secret for dashboard session cookies. If omitted, the password hash is used. |

Keep `.env` out of git. Never commit real database credentials or password hashes.

## Supabase setup

Create a Supabase project and use its PostgreSQL database. In **Project Settings → Database → Connection string**, select **Session pooler** and copy the URI into `DATABASE_URL`. Session pooler is recommended for Vercel because it supports IPv4 and reuses connections. Replace the URI's password placeholder with the database password and URL-encode special characters in the password.

Apply the project's schema migrations to the Supabase database before opening the deployed app. Migration history is in `migrations/`; use the repository's Prisma 8 migration tooling against the Supabase connection. Do not run schema changes automatically during each Vercel build.

## Vercel deployment

1. Push this repository to GitHub/GitLab/Bitbucket and import it into Vercel. Keep the Root Directory at the repository root; Vercel should detect Next.js and use `npm run build`.
2. In Vercel **Project Settings → Environment Variables**, add `DATABASE_URL`, `HOME_PASSWORD_HASH`, and `SESSION_SECRET` for Production (and Preview if needed). Use a separate Supabase project/database for Preview when possible.
3. Generate `HOME_PASSWORD_HASH` locally with `npm run password:hash`; generate `SESSION_SECRET` with `openssl rand -base64 32`. Add the resulting values only in Vercel's environment settings, not in source control.
4. Deploy, then verify the password-protected dashboard can read and write data.

If Supabase's direct connection is IPv6-only on your plan, do not use it from Vercel without IPv6 support; choose the Session pooler URI instead. The application uses Node.js server-side database access and does not require Supabase client keys or browser-side database access.
